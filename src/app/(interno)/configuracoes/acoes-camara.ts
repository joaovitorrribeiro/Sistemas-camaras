"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeConfigurarBase } from "@/lib/permissoes";
import { erroNomeModeloProprio } from "@/lib/modelos";
import { cifrar } from "@/lib/assinatura/segredo";

async function exigirConfigurador() {
  const sessao = await exigirSessao();
  if (!podeConfigurarBase(sessao)) throw new Error("Sem permissão");
  return sessao;
}

// ----- Numeração das emendas -----

export async function salvarNumeracaoEmendas(form: FormData) {
  const sessao = await exigirConfigurador();
  const modo = form.get("modo") === "MANUAL" ? "MANUAL" : "AUTOMATICA";
  await prisma.camara.update({ where: { id: sessao.camaraId }, data: { numeracaoEmendas: modo } });
  for (const exercicio of form.getAll("exercicios").map(Number)) {
    if (!Number.isInteger(exercicio)) continue;
    const bruto = String(form.get(`ultimo_${exercicio}`) ?? "").trim();
    if (bruto === "") {
      await prisma.ultimoNumeroEmenda.deleteMany({ where: { camaraId: sessao.camaraId, exercicio } });
      continue;
    }
    const ultimo = Number(bruto);
    if (!Number.isInteger(ultimo) || ultimo < 0) continue;
    await prisma.ultimoNumeroEmenda.upsert({
      where: { camaraId_exercicio: { camaraId: sessao.camaraId, exercicio } },
      create: { camaraId: sessao.camaraId, exercicio, ultimo },
      update: { ultimo },
    });
  }
  revalidatePath("/configuracoes");
}

// ----- Modelos próprios da Câmara ("Outros") -----

export interface EstadoModelo {
  erro?: string;
  ok?: string;
}

export async function criarModeloProprio(_: EstadoModelo, form: FormData): Promise<EstadoModelo> {
  const sessao = await exigirConfigurador();
  const nome = String(form.get("nome") ?? "").replace(/\s+/g, " ").trim();
  const estrutura = String(form.get("estrutura") ?? "").trim();
  const instrucoes = String(form.get("instrucoes") ?? "").trim() || null;
  const existentes = await prisma.modeloDocumento.findMany({
    where: { camaraId: sessao.camaraId, tipo: "OUTRO" },
    select: { nome: true },
  });
  const erro = erroNomeModeloProprio(nome, existentes.map((m) => m.nome));
  if (erro) return { erro };
  if (!estrutura) return { erro: "Escreva a estrutura do modelo." };
  await prisma.modeloDocumento.create({
    data: { camaraId: sessao.camaraId, tipo: "OUTRO", nome, estrutura, instrucoes },
  });
  revalidatePath("/configuracoes");
  return { ok: `Modelo "${nome}" criado. Ele já aparece em Nova proposição.` };
}

async function modeloProprio(id: string, camaraId: string) {
  return prisma.modeloDocumento.findFirst({ where: { id, camaraId, tipo: "OUTRO" } });
}

export async function salvarModeloProprio(id: string, form: FormData) {
  const sessao = await exigirConfigurador();
  const m = await modeloProprio(id, sessao.camaraId);
  const estrutura = String(form.get("estrutura") ?? "").trim();
  if (!m || !estrutura) return;
  const instrucoes = String(form.get("instrucoes") ?? "").trim() || null;
  await prisma.modeloDocumento.update({ where: { id }, data: { estrutura, instrucoes } });
  revalidatePath("/configuracoes");
}

export async function alternarModeloProprio(id: string) {
  const sessao = await exigirConfigurador();
  const m = await modeloProprio(id, sessao.camaraId);
  if (!m) return;
  await prisma.modeloDocumento.update({ where: { id }, data: { ativo: !m.ativo } });
  revalidatePath("/configuracoes");
}

/** Só exclui se nenhum documento foi feito com ele; senão, o caminho é desativar. */
export async function excluirModeloProprio(id: string) {
  const sessao = await exigirConfigurador();
  const m = await modeloProprio(id, sessao.camaraId);
  if (!m) return;
  const usados = await prisma.proposicao.count({ where: { camaraId: sessao.camaraId, tipo: "OUTRO", nomeTipo: m.nome } });
  if (usados > 0) return;
  await prisma.modeloDocumento.delete({ where: { id } });
  revalidatePath("/configuracoes");
}

// ----- Gravação de reuniões e atas -----

function textoOpcional(form: FormData, campo: string, max = 500) {
  const v = String(form.get(campo) ?? "").trim().slice(0, max);
  return v || null;
}

function numeroOpcional(form: FormData, campo: string) {
  const v = String(form.get(campo) ?? "").trim().replace(",", ".");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

/** Segredo digitado: em branco mantém o guardado; a caixa "apagar" remove. */
function segredo(form: FormData, campo: string, atual: string | null) {
  if (form.get(`apagar_${campo}`) === "on") return null;
  const novo = String(form.get(campo) ?? "").trim();
  return novo ? cifrar(novo) : atual;
}

function modoIntegracao(v: FormDataEntryValue | null) {
  return v === "ATIVA" || v === "SIMULACAO" ? v : "DESATIVADA";
}

export async function salvarReunioes(form: FormData) {
  const sessao = await exigirConfigurador();
  const c = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });
  const meetClientId = textoOpcional(form, "meetClientId");
  const desconectarMeet = form.get("desconectarMeet") === "on" || meetClientId !== c.meetClientId;
  await prisma.camara.update({
    where: { id: sessao.camaraId },
    data: {
      reuniaoAbaNavegador: form.get("abaNavegador") === "on",
      pautaPelaAta: form.get("pautaPelaAta") === "on",
      transcricaoModo: form.get("transcricaoModo") === "API" ? "API" : "SIMULACAO",
      transcricaoChave: segredo(form, "transcricaoChave", c.transcricaoChave),
      transcricaoUrl: textoOpcional(form, "transcricaoUrl"),
      transcricaoModelo: textoOpcional(form, "transcricaoModelo", 100),
      transcricaoCustoMinutoUsd: numeroOpcional(form, "transcricaoCusto"),
      meetModo: modoIntegracao(form.get("meetModo")),
      meetClientId,
      meetClientSecret: segredo(form, "meetClientSecret", c.meetClientSecret),
      // Trocar a credencial ou pedir para desconectar apaga a autorização da conta Google
      ...(desconectarMeet ? { meetRefreshToken: null, meetContaEmail: null } : {}),
      roboModo: modoIntegracao(form.get("roboModo")),
      roboRegiao: textoOpcional(form, "roboRegiao", 40),
      roboChave: segredo(form, "roboChave", c.roboChave),
      roboNome: textoOpcional(form, "roboNome", 60),
      roboCustoHoraUsd: numeroOpcional(form, "roboCusto"),
      modeloAta: textoOpcional(form, "modeloAta", 20_000),
      instrucoesAta: textoOpcional(form, "instrucoesAta", 5_000),
    },
  });
  revalidatePath("/configuracoes");
  revalidatePath("/reunioes");
}
