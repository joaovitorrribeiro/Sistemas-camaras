"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeConfigurarBase } from "@/lib/permissoes";
import { PERFIS, TIPOS_DOCUMENTO_REFERENCIA, TIPOS_PROPOSICAO, type TipoDocumentoReferenciaChave, type TipoProposicaoChave } from "@/lib/rotulos";

const LIMITE_DOCUMENTO = 2_000_000; // caracteres

async function exigirConfigurador() {
  const sessao = await exigirSessao();
  if (!podeConfigurarBase(sessao)) throw new Error("Sem permissão");
  return sessao;
}

export async function adicionarDocumento(form: FormData) {
  const sessao = await exigirConfigurador();
  const tipo = String(form.get("tipo")) as TipoDocumentoReferenciaChave;
  const titulo = String(form.get("titulo") ?? "").trim();
  let conteudo = String(form.get("conteudo") ?? "");
  const arquivo = form.get("arquivo");
  if (arquivo instanceof File && arquivo.size > 0) conteudo = await arquivo.text();
  conteudo = conteudo.trim();
  if (!(tipo in TIPOS_DOCUMENTO_REFERENCIA) || !titulo || !conteudo || conteudo.length > LIMITE_DOCUMENTO) return;
  await prisma.documentoReferencia.create({ data: { camaraId: sessao.camaraId, tipo, titulo, conteudo } });
  revalidatePath("/configuracoes");
}

export async function alternarDocumento(id: string) {
  const sessao = await exigirConfigurador();
  const d = await prisma.documentoReferencia.findFirst({ where: { id, camaraId: sessao.camaraId } });
  if (!d) return;
  await prisma.documentoReferencia.update({ where: { id }, data: { ativo: !d.ativo } });
  revalidatePath("/configuracoes");
}

export async function excluirDocumento(id: string) {
  const sessao = await exigirConfigurador();
  await prisma.documentoReferencia.deleteMany({ where: { id, camaraId: sessao.camaraId } });
  revalidatePath("/configuracoes");
}

export async function salvarModelo(tipo: TipoProposicaoChave, form: FormData) {
  const sessao = await exigirConfigurador();
  if (!(tipo in TIPOS_PROPOSICAO)) return;
  const estrutura = String(form.get("estrutura") ?? "").trim();
  const instrucoes = String(form.get("instrucoes") ?? "").trim() || null;
  if (!estrutura) return;
  await prisma.modeloDocumento.upsert({
    where: { camaraId_tipo_nome: { camaraId: sessao.camaraId, tipo, nome: "" } },
    create: { camaraId: sessao.camaraId, tipo, estrutura, instrucoes },
    update: { estrutura, instrucoes },
  });
  revalidatePath("/configuracoes");
}

export async function salvarLimites(form: FormData) {
  const sessao = await exigirConfigurador();
  const inteiro = (v: FormDataEntryValue | null) => {
    const n = Number(v);
    return Number.isInteger(n) && n >= 0 ? n : null;
  };
  const cotas: Record<string, number> = {};
  for (const perfil of Object.keys(PERFIS)) {
    const n = inteiro(form.get(`cota_${perfil}`));
    if (n != null) cotas[perfil] = n;
  }
  await prisma.camara.update({
    where: { id: sessao.camaraId },
    data: { cotasPorPerfil: cotas, tetoMensalAcoesIa: inteiro(form.get("teto")) },
  });
  revalidatePath("/configuracoes");
}

export async function salvarProtocolo(form: FormData) {
  const sessao = await exigirConfigurador();
  const modo = form.get("modo") === "MANUAL" ? "MANUAL" : "AUTOMATICA";
  const ano = Number(form.get("ano"));
  if (!Number.isInteger(ano)) return;
  await prisma.camara.update({ where: { id: sessao.camaraId }, data: { numeracaoProtocolo: modo } });
  for (const tipo of Object.keys(TIPOS_PROPOSICAO) as TipoProposicaoChave[]) {
    const bruto = String(form.get(`ultimo_${tipo}`) ?? "").trim();
    const chave = { camaraId_tipo_ano: { camaraId: sessao.camaraId, tipo, ano } };
    if (bruto === "") {
      await prisma.ultimoNumeroProtocolo.deleteMany({ where: { camaraId: sessao.camaraId, tipo, ano } });
      continue;
    }
    const ultimo = Number(bruto);
    if (!Number.isInteger(ultimo) || ultimo < 0) continue;
    await prisma.ultimoNumeroProtocolo.upsert({
      where: chave,
      create: { camaraId: sessao.camaraId, tipo, ano, ultimo },
      update: { ultimo },
    });
  }
  revalidatePath("/configuracoes");
}

export async function salvarOpcoesEmendas(form: FormData) {
  const sessao = await exigirConfigurador();
  await prisma.camara.update({
    where: { id: sessao.camaraId },
    data: { mostrarExecucaoPublica: form.get("mostrarExecucao") === "on" },
  });
  revalidatePath("/configuracoes");
}
