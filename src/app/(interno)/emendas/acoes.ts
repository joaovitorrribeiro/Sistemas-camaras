"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { esquemaEmenda, esquemaExecucao, formParaObjeto } from "@/lib/validacao-emenda";
import { maiorSequencial, montarCodigo, num, sequencialDoCodigo } from "@/lib/emendas";
import { erroNumeroManual, proximoNumero } from "@/lib/protocolo";
import { podeCriarEmenda, podeEditarEmenda, podeMudarSituacao, gerenciaEmendas } from "@/lib/permissoes";
import { SITUACOES, type SituacaoChave } from "@/lib/rotulos";
import type { Prisma } from "@/generated/prisma/client";
import { guardarPdf } from "@/lib/arquivos";
import { erroExecucao } from "@/lib/execucao";
import type { Sessao } from "@/lib/sessao";

/** Lê o formulário e troca os campos IX e X pelo link do PDF, quando um PDF foi enviado. */
async function lerFormularioEmenda(form: FormData, sessao: Sessao) {
  const obj = formParaObjeto(form);
  for (const [campoArquivo, campoLink] of [
    ["planoTrabalhoArquivo", "planoTrabalhoUrl"],
    ["relatorioGestaoArquivo", "relatorioGestaoUrl"],
  ] as const) {
    const r = await guardarPdf(form.get(campoArquivo), sessao.camaraId, sessao.usuarioId);
    if (r && typeof r === "object") return { erroArquivo: { campo: campoLink, msg: r.erro } };
    if (typeof r === "string") obj[campoLink] = r;
  }
  return { obj };
}

/** Declaração de não vínculo (ADPF 854): marca quem declarou e quando; desmarcar apaga. */
async function declaracaoVinculo(
  form: FormData,
  sessao: Sessao,
  atual?: { declaracaoNaoVinculoEm: Date | null },
): Promise<{ declaracaoNaoVinculoEm?: Date | null; declaracaoNaoVinculoPor?: string | null }> {
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId }, select: { declaracaoNaoVinculo: true } });
  if (!camara.declaracaoNaoVinculo) return {};
  const marcada = form.get("declaracaoNaoVinculo") === "on";
  if (marcada && atual?.declaracaoNaoVinculoEm) return {};
  if (!marcada) return atual?.declaracaoNaoVinculoEm ? { declaracaoNaoVinculoEm: null, declaracaoNaoVinculoPor: null } : {};
  const usuario = await prisma.usuario.findUnique({ where: { id: sessao.usuarioId }, select: { nome: true } });
  return { declaracaoNaoVinculoEm: new Date(), declaracaoNaoVinculoPor: usuario?.nome ?? null };
}

export interface EstadoFormulario {
  erro?: string;
  erros?: Record<string, string>;
  ok?: string;
}

function errosDoZod(issues: { path: PropertyKey[]; message: string }[]) {
  const erros: Record<string, string> = {};
  for (const i of issues) erros[String(i.path[0])] ??= i.message;
  return erros;
}

/** Compara valores antigos e novos para o histórico. */
function diferencas(antes: Record<string, unknown>, depois: Record<string, unknown>) {
  const norm = (v: unknown) => {
    if (v == null) return null;
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (typeof v === "object" && "toNumber" in (v as object)) return (v as { toNumber(): number }).toNumber();
    return v;
  };
  const mudou: Record<string, { de: unknown; para: unknown }> = {};
  for (const campo of Object.keys(depois)) {
    const de = norm(antes[campo]);
    const para = norm(depois[campo]);
    if (de !== para) mudou[campo] = { de, para };
  }
  return mudou;
}

export async function criarEmenda(_: EstadoFormulario, form: FormData): Promise<EstadoFormulario> {
  const sessao = await exigirSessao();
  if (!podeCriarEmenda(sessao)) return { erro: "Seu perfil não pode cadastrar emendas." };

  const lido = await lerFormularioEmenda(form, sessao);
  if (lido.erroArquivo) return { erro: lido.erroArquivo.msg, erros: { [lido.erroArquivo.campo]: lido.erroArquivo.msg } };
  const r = esquemaEmenda.safeParse(lido.obj);
  if (!r.success) return { erro: "Confira os campos destacados.", erros: errosDoZod(r.error.issues) };
  const dados = r.data;

  // Gabinete só cadastra para o próprio vereador
  if (!gerenciaEmendas(sessao) && dados.vereadorId !== sessao.vereadorId) {
    return { erro: "Você só pode cadastrar emendas do seu gabinete." };
  }
  const vereador = await prisma.vereador.findFirst({ where: { id: dados.vereadorId, camaraId: sessao.camaraId } });
  if (!vereador) return { erro: "Vereador não encontrado nesta Câmara." };

  const declaracao = await declaracaoVinculo(form, sessao);
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId }, select: { numeracaoEmendas: true } });
  const manual = camara.numeracaoEmendas === "MANUAL";
  const doExercicio = { camaraId: sessao.camaraId, exercicio: dados.exercicio };

  let id = "";
  for (let tentativa = 0; tentativa < 3 && !id; tentativa++) {
    const codigos = (await prisma.emenda.findMany({ where: doExercicio, select: { codigo: true } })).map((e) => e.codigo);
    let numero: number;
    if (manual) {
      // Número digitado por quem cadastra (Câmara que começou a usar o sistema com a sequência andando)
      const emUso = codigos.map(sequencialDoCodigo).filter((n): n is number => n != null);
      const erro = erroNumeroManual(form.get("numeroEmenda"), emUso, { oQue: "da emenda", onde: `em ${dados.exercicio}` });
      if (erro) return { erro, erros: { numeroEmenda: erro } };
      numero = Number(form.get("numeroEmenda"));
    } else {
      const informado = await prisma.ultimoNumeroEmenda.findUnique({ where: { camaraId_exercicio: doExercicio } });
      numero = proximoNumero(maiorSequencial(codigos), informado?.ultimo) + tentativa;
    }
    try {
      const emenda = await prisma.emenda.create({
        data: {
          ...dados,
          ...declaracao,
          camaraId: sessao.camaraId,
          codigo: montarCodigo(dados.exercicio, numero),
          partidoNaEpoca: vereador.partido,
          historicos: {
            create: { usuarioId: sessao.usuarioId, acao: "CRIACAO", alteracoes: {} },
          },
        },
      });
      id = emenda.id;
    } catch (e) {
      // Código repetido por cadastro simultâneo: tenta o próximo número
      if ((e as { code?: string }).code !== "P2002") throw e;
      if (manual) return { erro: "Esse número acabou de ser usado. Escolha outro.", erros: { numeroEmenda: "Número em uso." } };
    }
  }
  if (!id) return { erro: "Não foi possível gerar o código da emenda. Tente de novo." };

  revalidatePath("/emendas");
  redirect(`/emendas/${id}`);
}

export async function atualizarEmenda(
  emendaId: string,
  _: EstadoFormulario,
  form: FormData,
): Promise<EstadoFormulario> {
  const sessao = await exigirSessao();
  const atual = await prisma.emenda.findFirst({ where: { id: emendaId, camaraId: sessao.camaraId } });
  if (!atual) return { erro: "Emenda não encontrada." };
  if (!podeEditarEmenda(sessao, atual)) return { erro: "Você não pode editar esta emenda." };

  const lido = await lerFormularioEmenda(form, sessao);
  if (lido.erroArquivo) return { erro: lido.erroArquivo.msg, erros: { [lido.erroArquivo.campo]: lido.erroArquivo.msg } };
  const r = esquemaEmenda.safeParse(lido.obj);
  if (!r.success) return { erro: "Confira os campos destacados.", erros: errosDoZod(r.error.issues) };
  const dados = r.data;
  if (!gerenciaEmendas(sessao) && dados.vereadorId !== sessao.vereadorId) {
    return { erro: "Você só pode manter emendas do seu gabinete." };
  }
  const vereador = await prisma.vereador.findFirst({ where: { id: dados.vereadorId, camaraId: sessao.camaraId } });
  if (!vereador) return { erro: "Vereador não encontrado nesta Câmara." };

  const novo = {
    ...dados,
    ...(await declaracaoVinculo(form, sessao, atual)),
    partidoNaEpoca: dados.vereadorId === atual.vereadorId ? atual.partidoNaEpoca : vereador.partido,
  };
  const mudou = diferencas(atual, novo);
  if (Object.keys(mudou).length === 0) return { ok: "Nada mudou." };

  await prisma.emenda.update({
    where: { id: emendaId },
    data: {
      ...novo,
      historicos: {
        create: { usuarioId: sessao.usuarioId, acao: "EDICAO", alteracoes: mudou as Prisma.InputJsonValue },
      },
    },
  });
  revalidatePath(`/emendas/${emendaId}`);
  return { ok: "Emenda salva." };
}

export async function mudarSituacao(emendaId: string, form: FormData) {
  const sessao = await exigirSessao();
  if (!podeMudarSituacao(sessao)) return;
  const nova = String(form.get("situacao")) as SituacaoChave;
  if (!(nova in SITUACOES)) return;

  const atual = await prisma.emenda.findFirst({ where: { id: emendaId, camaraId: sessao.camaraId } });
  if (!atual || atual.situacao === nova) return;

  await prisma.emenda.update({
    where: { id: emendaId },
    data: {
      situacao: nova,
      historicos: {
        create: {
          usuarioId: sessao.usuarioId,
          acao: "SITUACAO",
          alteracoes: { situacao: { de: atual.situacao, para: nova } },
        },
      },
    },
  });
  revalidatePath(`/emendas/${emendaId}`);
}

export async function lancarExecucao(
  emendaId: string,
  _: EstadoFormulario,
  form: FormData,
): Promise<EstadoFormulario> {
  const sessao = await exigirSessao();
  if (!podeMudarSituacao(sessao)) return { erro: "Só a secretaria lança dados de execução." };
  const atual = await prisma.emenda.findFirst({ where: { id: emendaId, camaraId: sessao.camaraId } });
  if (!atual) return { erro: "Emenda não encontrada." };

  const empenhos = await prisma.empenhoEmenda.count({ where: { emendaId } });
  if (empenhos > 0) return { erro: "Esta emenda tem execução por empenho. Atualize pela planilha da Prefeitura (Importar execução)." };

  const r = esquemaExecucao.safeParse(formParaObjeto(form));
  if (!r.success) return { erro: "Confira os campos.", erros: errosDoZod(r.error.issues) };
  const d = r.data;
  const erro = erroExecucao(num(atual.valor) ?? 0, { empenhado: d.valorEmpenhado, liquidado: d.valorLiquidado, pago: d.valorPago });
  if (erro) return { erro };

  const mudou = diferencas(atual, d);
  await prisma.emenda.update({
    where: { id: emendaId },
    data: {
      ...d,
      execucaoAtualizadaEm: new Date(),
      // Primeiro lançamento de execução tira a emenda de "aprovada"
      situacao: atual.situacao === "APROVADA" && (d.valorEmpenhado ?? 0) > 0 ? "EM_EXECUCAO" : atual.situacao,
      historicos: {
        create: { usuarioId: sessao.usuarioId, acao: "EXECUCAO", alteracoes: mudou as Prisma.InputJsonValue },
      },
    },
  });
  revalidatePath(`/emendas/${emendaId}`);
  return { ok: "Execução atualizada." };
}
