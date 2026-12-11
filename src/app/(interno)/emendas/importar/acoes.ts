"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeMudarSituacao } from "@/lib/permissoes";
import { num } from "@/lib/emendas";
import { casarComEmendas, interpretarPlanilha, totaisPorEmenda, type DadosEmpenho, type EmendaParaCasar, type LinhaPrevia } from "@/lib/execucao";
import { lerPlanilha } from "@/lib/ler-planilha";
import type { Prisma } from "@/generated/prisma/client";

async function emendasDoExercicio(camaraId: string, exercicio: number): Promise<EmendaParaCasar[]> {
  const emendas = await prisma.emenda.findMany({
    where: { camaraId, exercicio, situacao: { in: ["APROVADA", "EM_EXECUCAO", "CONCLUIDA", "IMPEDIDA"] } },
  });
  return emendas.map((e) => ({
    id: e.id,
    codigo: e.codigo,
    numeroLoa: e.numeroLoa,
    objeto: e.objeto,
    valor: num(e.valor) ?? 0,
    atual: { empenhado: num(e.valorEmpenhado), liquidado: num(e.valorLiquidado), pago: num(e.valorPago) },
  }));
}

export interface ResultadoPrevia {
  erro?: string;
  linhas?: LinhaPrevia[];
}

/** Passo 1: lê a planilha e mostra o que vai mudar, sem gravar nada. */
export async function previaImportacao(form: FormData): Promise<ResultadoPrevia> {
  const sessao = await exigirSessao();
  if (!podeMudarSituacao(sessao)) return { erro: "Só a secretaria importa a execução." };
  const arquivo = form.get("arquivo");
  const exercicio = Number(form.get("exercicio"));
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha a planilha." };
  if (arquivo.size > 5 * 1024 * 1024) return { erro: "A planilha passa de 5 MB." };

  let linhas;
  try {
    linhas = await lerPlanilha(arquivo);
  } catch (e) {
    return { erro: e instanceof Error && e.message.startsWith("Envie") ? e.message : "Não consegui ler a planilha. Confira se é .xlsx ou .csv." };
  }
  const lida = interpretarPlanilha(linhas);
  if (lida.erro) return { erro: lida.erro };
  if (lida.linhas.some((l) => l.empenho)) {
    const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId }, select: { execucaoPorEmpenho: true } });
    if (!camara.execucaoPorEmpenho) {
      return { erro: "A planilha tem a coluna do número do empenho, mas a execução por empenho está desligada na Base da Câmara." };
    }
  }
  if (lida.linhas.length === 0) return { erro: "A planilha não tem linhas com dados." };
  return { linhas: casarComEmendas(lida.linhas, await emendasDoExercicio(sessao.camaraId, exercicio)) };
}

/** Passo 2: grava as linhas válidas. Revalida tudo no servidor. */
export async function confirmarImportacao(dados: {
  exercicio: number;
  fonte: string;
  linhas: { emendaId: string; empenhado: number | null; liquidado: number | null; pago: number | null; empenho?: DadosEmpenho }[];
}): Promise<{ erro?: string; atualizadas?: number }> {
  const sessao = await exigirSessao();
  if (!podeMudarSituacao(sessao)) return { erro: "Só a secretaria importa a execução." };
  const fonte = dados.fonte.trim();
  if (fonte.length < 3) return { erro: "Informe a fonte (ex.: planilha da Prefeitura de 05/11)." };

  const emendas = await emendasDoExercicio(sessao.camaraId, dados.exercicio);
  if (dados.linhas.some((l) => l.empenho)) return gravarPorEmpenho(sessao, emendas, fonte, dados.linhas);
  const previa = casarComEmendas(
    dados.linhas.map((l, i) => ({
      linha: i + 1,
      codigo: emendas.find((e) => e.id === l.emendaId)?.codigo ?? "?",
      numeroLoa: null,
      valores: { empenhado: l.empenhado, liquidado: l.liquidado, pago: l.pago },
    })),
    emendas,
  );
  const validas = previa.filter((l) => !l.erro && l.emendaId);
  const agora = new Date();

  await prisma.$transaction(
    validas.map((l) => {
      const e = emendas.find((x) => x.id === l.emendaId)!;
      const alteracoes: Record<string, { de: number | null; para: number | null }> = {};
      for (const [campo, chave] of [["valorEmpenhado", "empenhado"], ["valorLiquidado", "liquidado"], ["valorPago", "pago"]] as const) {
        if (e.atual[chave] !== l.valores[chave]) alteracoes[campo] = { de: e.atual[chave], para: l.valores[chave] };
      }
      return prisma.emenda.update({
        where: { id: e.id },
        data: {
          valorEmpenhado: l.valores.empenhado,
          valorLiquidado: l.valores.liquidado,
          valorPago: l.valores.pago,
          execucaoAtualizadaEm: agora,
          execucaoFonte: fonte,
          historicos: {
            create: { usuarioId: sessao.usuarioId, acao: "EXECUCAO", alteracoes: { ...alteracoes, importacao: { de: null, para: fonte } } as Prisma.InputJsonValue },
          },
        },
      });
    }),
  );
  // Emenda aprovada que recebeu empenho passa para "em execução"
  await prisma.emenda.updateMany({
    where: { id: { in: validas.map((l) => l.emendaId!) }, situacao: "APROVADA", valorEmpenhado: { gt: 0 } },
    data: { situacao: "EM_EXECUCAO" },
  });
  revalidatePath("/emendas");
  return { atualizadas: validas.length };
}

/** Planilha por empenho: troca os empenhos das emendas da planilha e recalcula os totais. */
async function gravarPorEmpenho(
  sessao: { camaraId: string; usuarioId: string },
  emendas: EmendaParaCasar[],
  fonte: string,
  linhas: { emendaId: string; empenhado: number | null; liquidado: number | null; pago: number | null; empenho?: DadosEmpenho }[],
): Promise<{ erro?: string; atualizadas?: number }> {
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId }, select: { execucaoPorEmpenho: true } });
  if (!camara.execucaoPorEmpenho) return { erro: "A execução por empenho está desligada na Base da Câmara." };
  const previa = casarComEmendas(
    linhas.map((l, i) => ({
      linha: i + 1,
      codigo: emendas.find((e) => e.id === l.emendaId)?.codigo ?? "?",
      numeroLoa: null,
      valores: { empenhado: l.empenhado, liquidado: l.liquidado, pago: l.pago },
      empenho: l.empenho ?? { numero: "", data: null, credorNome: "", credorDocumento: null, descricao: null },
    })),
    emendas,
  );
  const validas = previa.filter((l) => !l.erro && l.emendaId && l.empenho);
  // Uma emenda com qualquer linha com problema fica de fora inteira, para a soma não sair errada
  const comErro = new Set(previa.filter((l) => l.erro && l.emendaId).map((l) => l.emendaId!));
  const totais = totaisPorEmenda(validas.filter((l) => !comErro.has(l.emendaId!)));
  if (totais.size === 0) return { erro: "Nenhuma emenda pronta para gravar." };
  const agora = new Date();

  await prisma.$transaction(async (tx) => {
    for (const [emendaId, t] of totais) {
      const e = emendas.find((x) => x.id === emendaId)!;
      await tx.empenhoEmenda.deleteMany({ where: { emendaId } });
      await tx.empenhoEmenda.createMany({
        data: validas
          .filter((l) => l.emendaId === emendaId)
          .map((l) => ({
            emendaId,
            numero: l.empenho!.numero,
            data: l.empenho!.data ? new Date(`${l.empenho!.data}T12:00:00Z`) : null,
            credorNome: l.empenho!.credorNome,
            credorDocumento: l.empenho!.credorDocumento,
            descricao: l.empenho!.descricao,
            valorEmpenhado: l.valores.empenhado ?? 0,
            valorLiquidado: l.valores.liquidado,
            valorPago: l.valores.pago,
            fonte,
            atualizadoEm: agora,
          })),
      });
      const alteracoes: Record<string, { de: number | null; para: number | null | string }> = {};
      for (const [campo, chave] of [["valorEmpenhado", "empenhado"], ["valorLiquidado", "liquidado"], ["valorPago", "pago"]] as const) {
        if (e.atual[chave] !== t[chave]) alteracoes[campo] = { de: e.atual[chave], para: t[chave] };
      }
      await tx.emenda.update({
        where: { id: emendaId },
        data: {
          valorEmpenhado: t.empenhado,
          valorLiquidado: t.liquidado,
          valorPago: t.pago,
          execucaoAtualizadaEm: agora,
          execucaoFonte: fonte,
          historicos: {
            create: {
              usuarioId: sessao.usuarioId,
              acao: "EXECUCAO",
              alteracoes: { ...alteracoes, empenhos: { de: null, para: validas.filter((l) => l.emendaId === emendaId).length }, importacao: { de: null, para: fonte } } as Prisma.InputJsonValue,
            },
          },
        },
      });
    }
    await tx.emenda.updateMany({
      where: { id: { in: [...totais.keys()] }, situacao: "APROVADA", valorEmpenhado: { gt: 0 } },
      data: { situacao: "EM_EXECUCAO" },
    });
  });
  revalidatePath("/emendas");
  return { atualizadas: totais.size };
}
