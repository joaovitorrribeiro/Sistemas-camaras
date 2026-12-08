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

export async function protocolarProposicao(id: string) {
  const { sessao, p } = await carregarParaEdicao(id);
  if (!p || p.situacao !== "RASCUNHO" || !podeEditarProposicao(sessao, p)) return { erro: "Não é possível protocolar." };
  if (!p.ementa.trim() || p.texto.trim().length < 50) return { erro: "Preencha a ementa e o texto antes de protocolar." };
  if (/\[PREENCHER:/i.test(p.texto)) return { erro: "Ainda há campos [PREENCHER] no texto." };

  // Numeração sequencial por tipo e ano; o índice único evita número repetido
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const ultimo = await prisma.proposicao.aggregate({
      where: { camaraId: sessao.camaraId, tipo: p.tipo, ano: p.ano },
      _max: { numero: true },
    });
    const numero = (ultimo._max.numero ?? 0) + 1;
    try {
      await prisma.proposicao.update({
        where: { id },
        data: {
          numero,
          situacao: "PROTOCOLADA",
          protocoladaEm: new Date(),
          texto: p.texto.replace(/Nº\s*_{2,}\/\s*(\d{4})/, `Nº ${numero}/$1`),
        },
      });
      revalidatePath(`/proposicoes/${id}`);
      return { ok: true };
    } catch (e) {
      if ((e as { code?: string }).code !== "P2002") throw e;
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
