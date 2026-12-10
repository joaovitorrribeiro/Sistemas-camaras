"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeMontarPauta } from "@/lib/permissoes";
import { identificacaoProposicao } from "@/lib/rotulos";
import { executarIa } from "@/lib/ia/executar";
import { mensagemPauta } from "@/lib/ia/prompts";

const ORDEM_TIPOS = ["INDICACAO", "REQUERIMENTO", "MOCAO", "PROJETO_LEI", "PROJETO_RESOLUCAO", "PROJETO_DECRETO_LEGISLATIVO", "OUTRO"];

async function carregar(ids: string[]) {
  const sessao = await exigirSessao();
  const proposicoes = await prisma.proposicao.findMany({
    where: { id: { in: ids }, camaraId: sessao.camaraId, situacao: { in: ["PROTOCOLADA", "EM_PAUTA"] } },
    include: { autor: true },
  });
  proposicoes.sort((a, b) => ORDEM_TIPOS.indexOf(a.tipo) - ORDEM_TIPOS.indexOf(b.tipo) || (a.numero ?? 0) - (b.numero ?? 0));
  return { sessao, proposicoes };
}

export async function gerarPauta(dados: { ids: string[]; sessao: string; data: string; observacoes: string }) {
  const { sessao, proposicoes } = await carregar(dados.ids);
  if (!podeMontarPauta(sessao)) return { ok: false, erro: "Só a secretaria monta a pauta." };
  if (proposicoes.length === 0) return { ok: false, erro: "Escolha ao menos uma proposição protocolada." };
  if (!dados.sessao.trim() || !dados.data) return { ok: false, erro: "Informe a sessão e a data." };

  const dataFormatada = new Date(`${dados.data}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "UTC", dateStyle: "long" });
  const mensagem = mensagemPauta({
    sessao: dados.sessao,
    data: dataFormatada,
    observacoes: dados.observacoes,
    proposicoes: proposicoes.map((p) => ({ identificacao: identificacaoProposicao(p), autor: p.autor.nome, ementa: p.ementa, tipo: p.tipo, nomeTipo: p.nomeTipo })),
  });
  const r = await executarIa({ sessao, acao: "PAUTA", mensagem, entradaUsuario: mensagem });
  return r.ok ? { ok: true, texto: r.texto } : { ok: false, erro: r.erro };
}

export async function confirmarPauta(ids: string[]) {
  const { sessao, proposicoes } = await carregar(ids);
  if (!podeMontarPauta(sessao)) return;
  await prisma.proposicao.updateMany({
    where: { id: { in: proposicoes.map((p) => p.id) } },
    data: { situacao: "EM_PAUTA" },
  });
  revalidatePath("/pauta");
}
