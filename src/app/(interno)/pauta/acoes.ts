"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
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
  // Sem IA configurada: monta uma pauta simples, na ordem do tipo, para a secretaria ajustar
  if (!process.env.ANTHROPIC_API_KEY && process.env.IA_DEMO !== "1") {
    const linhas = proposicoes.map((p, i) => `${i + 1}. ${identificacaoProposicao(p)}, de autoria do(a) Vereador(a) ${p.autor.nome}: ${p.ementa || "[PREENCHER: ementa]"}`);
    const texto = `PAUTA DA ${dados.sessao.toUpperCase()}\n${dataFormatada}\n\nORDEM DO DIA\n\n${linhas.join("\n")}${dados.observacoes.trim() ? `\n\nObservações: ${dados.observacoes.trim()}` : ""}\n\n[Pauta montada sem IA: a chave da IA não está configurada. Revise antes de guardar.]`;
    return { ok: true, texto };
  }
  const r = await executarIa({ sessao, acao: "PAUTA", mensagem, entradaUsuario: mensagem });
  return r.ok ? { ok: true, texto: r.texto } : { ok: false, erro: r.erro };
}

/**
 * Guarda a pauta (texto e proposições, na ordem) e marca as proposições como "em pauta".
 * Depois da reunião, a pauta é ligada a ela e os resultados são conferidos pela secretaria.
 */
export async function confirmarPauta(dados: { ids: string[]; sessao: string; data: string; texto: string }): Promise<{ ok: true; id: string } | { ok: false; erro: string }> {
  const { sessao, proposicoes } = await carregar(dados.ids);
  if (!podeMontarPauta(sessao)) return { ok: false, erro: "Só a secretaria monta a pauta." };
  const livres = proposicoes.filter((p) => p.situacao === "PROTOCOLADA");
  if (livres.length === 0) return { ok: false, erro: "Nenhuma das proposições escolhidas está aguardando pauta." };
  if (!dados.texto.trim()) return { ok: false, erro: "A pauta está vazia." };
  const data = /^\d{4}-\d{2}-\d{2}$/.test(dados.data) ? new Date(`${dados.data}T12:00:00-03:00`) : new Date();
  const pauta = await prisma.$transaction(async (tx) => {
    const criada = await tx.pauta.create({
      data: {
        camaraId: sessao.camaraId,
        sessao: dados.sessao.trim().slice(0, 200) || "Reunião",
        data,
        texto: dados.texto,
        criadaPorId: sessao.usuarioId,
        itens: { create: livres.map((p, i) => ({ proposicaoId: p.id, ordem: i + 1 })) },
      },
    });
    await tx.proposicao.updateMany({ where: { id: { in: livres.map((p) => p.id) }, situacao: "PROTOCOLADA" }, data: { situacao: "EM_PAUTA" } });
    return criada;
  });
  revalidatePath("/pauta");
  revalidatePath("/proposicoes");
  return { ok: true, id: pauta.id };
}

async function pautaDaCamara(id: string) {
  const sessao = await exigirSessao();
  if (!podeMontarPauta(sessao)) throw new Error("Sem permissão");
  const pauta = await prisma.pauta.findFirst({ where: { id, camaraId: sessao.camaraId }, include: { itens: { include: { proposicao: true } } } });
  if (!pauta) throw new Error("Pauta não encontrada");
  return { sessao, pauta };
}

export async function salvarTextoPauta(id: string, form: FormData) {
  await pautaDaCamara(id);
  const texto = String(form.get("texto") ?? "");
  if (!texto.trim()) return;
  await prisma.pauta.update({ where: { id }, data: { texto, sessao: String(form.get("sessao") ?? "").trim().slice(0, 200) || undefined } });
  revalidatePath(`/pauta/${id}`);
}

/** Desfaz uma pauta ainda sem resultado: as proposições voltam para a fila. */
export async function desfazerPauta(id: string) {
  const { pauta } = await pautaDaCamara(id);
  if (pauta.itens.some((i) => i.resultado)) return;
  await prisma.$transaction([
    prisma.proposicao.updateMany({ where: { id: { in: pauta.itens.map((i) => i.proposicaoId) }, situacao: "EM_PAUTA" }, data: { situacao: "PROTOCOLADA" } }),
    prisma.pauta.delete({ where: { id } }),
  ]);
  revalidatePath("/pauta");
  revalidatePath("/proposicoes");
  redirect("/pauta");
}
