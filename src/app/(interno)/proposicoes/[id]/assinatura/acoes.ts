"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { LIMITE_PDF_BYTES } from "@/lib/arquivos";
import { lerSignatario } from "@/lib/assinatura/cms";
import { urlAutorizacao } from "@/lib/assinatura/govbr";
import { extrairUltimaAssinatura, pdfTemAssinatura } from "@/lib/assinatura/pdf";
import { configGovbr, enderecoDeRetorno, nomeArquivoPdf, podeAssinar, registrarAssinatura } from "@/lib/assinatura/servico";

async function carregar(id: string) {
  const sessao = await exigirSessao();
  const p = await prisma.proposicao.findFirst({ where: { id, camaraId: sessao.camaraId }, include: { camara: true } });
  if (!p || !podeAssinar(sessao, p)) return { sessao, p: null };
  return { sessao, p };
}

/** Opção integrada: guarda o pedido e leva o usuário ao login do Gov.br (ou ao simulador). */
export async function iniciarAssinaturaGovbr(id: string) {
  const { sessao, p } = await carregar(id);
  if (!p) redirect(`/proposicoes/${id}`);
  const camara = p.camara;
  const voltarComErro = (motivo: string) => redirect(`/proposicoes/${id}?assinatura=erro&motivo=${encodeURIComponent(motivo)}`);
  if (!p.ementa.trim() || !p.texto.trim()) voltarComErro("Preencha e salve a ementa e o texto antes de assinar.");

  const base = { camaraId: camara.id, proposicaoId: p.id, usuarioId: sessao.usuarioId, state: randomBytes(24).toString("base64url"), nonce: randomBytes(16).toString("base64url") };
  if (camara.govbrModo === "SIMULACAO") {
    await prisma.solicitacaoAssinatura.create({ data: { ...base, redirectUri: "", modo: "SIMULACAO" } });
    redirect(`/assinatura/simulador?state=${base.state}`);
  }
  const cfg = configGovbr(camara);
  if ("erro" in cfg) return voltarComErro(cfg.erro);
  const redirectUri = await enderecoDeRetorno(camara);
  await prisma.solicitacaoAssinatura.create({ data: { ...base, redirectUri, modo: camara.govbrModo } });
  redirect(urlAutorizacao(cfg.config, { redirectUri, state: base.state, nonce: base.nonce }));
}

export interface EstadoEnvio {
  erro?: string;
  ok?: boolean;
}

/** Plano B: o usuário assinou o PDF no site do Gov.br e envia o arquivo assinado. */
export async function enviarPdfAssinado(id: string, _anterior: EstadoEnvio, form: FormData): Promise<EstadoEnvio> {
  const { sessao, p } = await carregar(id);
  if (!p) return { erro: "Você não pode assinar esta proposição." };
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha o PDF assinado." };
  if (arquivo.size > LIMITE_PDF_BYTES) return { erro: "O PDF passa de 10 MB." };
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  if (Buffer.from(bytes.subarray(0, 5)).toString("latin1") !== "%PDF-") return { erro: `"${arquivo.name}" não é um PDF.` };
  if (!pdfTemAssinatura(bytes)) {
    return { erro: "Não encontramos assinatura digital neste PDF. Assine no site do Gov.br e envie o arquivo que ele devolve (costuma terminar em _assinado.pdf)." };
  }
  const pkcs7 = extrairUltimaAssinatura(bytes);
  await registrarAssinatura({
    camaraId: sessao.camaraId,
    usuarioId: sessao.usuarioId,
    proposicao: p,
    metodo: "MANUAL",
    pdf: bytes,
    signatario: pkcs7 ? lerSignatario(pkcs7) : null,
    nomeArquivo: nomeArquivoPdf(p, "-assinado"),
  });
  revalidatePath(`/proposicoes/${id}`);
  return { ok: true };
}
