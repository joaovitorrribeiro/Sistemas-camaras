"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { gerenciaTudo, podeCriarProposicao, podeEditarProposicao } from "@/lib/permissoes";
import { TIPOS_PROPOSICAO, type TipoProposicaoChave } from "@/lib/rotulos";
import { MODELOS_PADRAO } from "@/lib/ia/modelos-padrao";
import { executarIa } from "@/lib/ia/executar";
import { mensagemProposicao, separarCorrecao, type AcaoIa } from "@/lib/ia/prompts";
import { assinaturaDoTextoAtual } from "@/lib/assinatura/servico";
import { aplicarNumeroNoTexto, erroNumeroManual, proximoNumero } from "@/lib/protocolo";

async function modeloDaCamara(camaraId: string, tipo: TipoProposicaoChave) {
  const proprio = await prisma.modeloDocumento.findUnique({ where: { camaraId_tipo: { camaraId, tipo } } });
  return proprio ?? MODELOS_PADRAO[tipo];
}

export async function criarProposicao(form: FormData) {
  const sessao = await exigirSessao();
  if (!podeCriarProposicao(sessao)) redirect("/proposicoes");
  const tipo = String(form.get("tipo")) as TipoProposicaoChave;
  const autorId = String(form.get("autorId") ?? "");
  if (!(tipo in TIPOS_PROPOSICAO)) redirect("/proposicoes/nova");
  if (!gerenciaTudo(sessao) && autorId !== sessao.vereadorId) redirect("/proposicoes/nova");
  const autor = await prisma.vereador.findFirst({ where: { id: autorId, camaraId: sessao.camaraId } });
  if (!autor) redirect("/proposicoes/nova");

  const modelo = await modeloDaCamara(sessao.camaraId, tipo);
  const ano = new Date().getFullYear();
  const p = await prisma.proposicao.create({
    data: {
      camaraId: sessao.camaraId,
      tipo,
      ano,
      autorId,
      criadaPorId: sessao.usuarioId,
      // Começa do modelo oficial, já com nome do autor e ano
      texto: modelo.estrutura.replaceAll("[ANO]", String(ano)).replaceAll("[NOME DO VEREADOR]", autor.nome),
    },
  });
  redirect(`/proposicoes/${p.id}`);
}

async function carregarParaEdicao(id: string) {
  const sessao = await exigirSessao();
  const p = await prisma.proposicao.findFirst({ where: { id, camaraId: sessao.camaraId }, include: { autor: true } });
  return { sessao, p };
}

export async function salvarProposicao(id: string, dados: { ementa: string; texto: string }) {
  const { sessao, p } = await carregarParaEdicao(id);
  if (!p || !podeEditarProposicao(sessao, p)) return { erro: "Você não pode editar esta proposição." };
  await prisma.proposicao.update({
    where: { id },
    data: { ementa: dados.ementa.trim(), texto: dados.texto },
  });
  revalidatePath(`/proposicoes/${id}`);
  return { ok: true };
}

export async function protocolarProposicao(id: string, numeroManual?: number) {
  const { sessao, p } = await carregarParaEdicao(id);
  if (!p || p.situacao !== "RASCUNHO" || !podeEditarProposicao(sessao, p)) return { erro: "Não é possível protocolar." };
  if (!p.ementa.trim() || p.texto.trim().length < 50) return { erro: "Preencha a ementa e o texto antes de protocolar." };
  if (/\[PREENCHER:/i.test(p.texto)) return { erro: "Ainda há campos [PREENCHER] no texto." };

  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });
  // PDF assinado com o texto salvo: vira o documento oficial da proposição
  const assinatura = await assinaturaDoTextoAtual(p, camara.govbrModo === "SIMULACAO");
  if (camara.exigirAssinaturaProtocolo && !assinatura) {
    return { erro: "Esta Câmara exige o documento assinado para protocolar. Assine a versão salva do texto no bloco Assinatura, abaixo." };
  }
  const doTipo = { camaraId: sessao.camaraId, tipo: p.tipo, ano: p.ano };

  // O índice único (Câmara, tipo, ano, número) impede número repetido mesmo com protocolos simultâneos
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    let numero: number;
    if (camara.numeracaoProtocolo === "MANUAL") {
      const emUso = await prisma.proposicao.findMany({ where: { ...doTipo, numero: { not: null } }, select: { numero: true } });
      const erro = erroNumeroManual(numeroManual, emUso.map((x) => x.numero!));
      if (erro) return { erro };
      numero = Number(numeroManual);
    } else {
      const [maior, informado] = await Promise.all([
        prisma.proposicao.aggregate({ where: doTipo, _max: { numero: true } }),
        prisma.ultimoNumeroProtocolo.findUnique({ where: { camaraId_tipo_ano: doTipo } }),
      ]);
      numero = proximoNumero(maior._max.numero, informado?.ultimo);
    }
    try {
      await prisma.proposicao.update({
        where: { id },
        data: {
          numero,
          situacao: "PROTOCOLADA",
          protocoladaEm: new Date(),
          texto: aplicarNumeroNoTexto(p.texto, numero),
          assinaturaOficialId: assinatura?.id ?? null,
        },
      });
      revalidatePath(`/proposicoes/${id}`);
      return { ok: true, numero };
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e;
      if (camara.numeracaoProtocolo === "MANUAL") return { erro: "Esse número acabou de ser usado. Escolha outro." };
    }
  }
  return { erro: "Não foi possível gerar o número. Tente de novo." };
}

export interface RespostaIa {
  ok: boolean;
  erro?: string;
  texto?: string;
  alteracoes?: string;
  usadas?: number;
  cota?: number;
}

/** Botões de IA do editor. O texto atual vem do editor (pode não estar salvo ainda). */
export async function acaoIaProposicao(
  id: string,
  acao: Exclude<AcaoIa, "PAUTA">,
  dados: { texto: string; ideia?: string },
): Promise<RespostaIa> {
  const { sessao, p } = await carregarParaEdicao(id);
  if (!p) return { ok: false, erro: "Proposição não encontrada." };
  const gabineteAlheio = (sessao.perfil === "VEREADOR" || sessao.perfil === "ASSESSOR") && p.autorId !== sessao.vereadorId;
  if (gabineteAlheio) return { ok: false, erro: "Sem acesso a esta proposição." };
  if (acao === "REDIGIR" && !dados.ideia?.trim()) return { ok: false, erro: "Descreva a ideia em poucas linhas." };

  const modelo = await modeloDaCamara(sessao.camaraId, p.tipo);
  const mensagem = mensagemProposicao({
    acao,
    tipo: p.tipo,
    modelo,
    autor: p.autor.nome,
    texto: dados.texto,
    ideia: dados.ideia,
  });
  const r = await executarIa({
    sessao,
    acao,
    mensagem,
    entradaUsuario: [dados.ideia, dados.texto].filter(Boolean).join("\n\n"),
    proposicaoId: p.id,
  });
  if (!r.ok) return { ok: false, erro: r.erro };

  const base = { ok: true, usadas: r.cota.usadasUsuario, cota: r.cota.cotaUsuario };
  if (acao === "CORRIGIR") return { ...base, ...separarCorrecao(r.texto) };
  return { ...base, texto: r.texto };
}
