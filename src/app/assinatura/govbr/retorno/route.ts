import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { lerSignatario } from "@/lib/assinatura/cms";
import { assinarHashGovbr, ErroGovbr, trocarCodigo } from "@/lib/assinatura/govbr";
import { assinarPdf, extrairUltimaAssinatura, type AssinarHash } from "@/lib/assinatura/pdf";
import { assinarHashSimulado } from "@/lib/assinatura/simulador";
import { configGovbr, gerarPdfDaProposicao, nomeArquivoPdf, registrarAssinatura } from "@/lib/assinatura/servico";
import { TIPOS_PROPOSICAO } from "@/lib/rotulos";

const VALIDADE_MS = 15 * 60 * 1000;

// Volta do Gov.br (OAuth): troca o code pelo token, assina o PDF e guarda na proposição.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code");
  const sessao = await lerSessao();
  if (!sessao) redirect("/login");

  const sol = state ? await prisma.solicitacaoAssinatura.findUnique({ where: { state } }) : null;
  if (!sol || sol.usuarioId !== sessao.usuarioId) redirect("/proposicoes");
  const voltar = (resultado: "ok" | "erro", motivo?: string): never =>
    redirect(`/proposicoes/${sol.proposicaoId}?assinatura=${resultado}${motivo ? `&motivo=${encodeURIComponent(motivo)}` : ""}`);

  // Cada pedido vale uma vez e por pouco tempo
  const marcada = await prisma.solicitacaoAssinatura.updateMany({ where: { id: sol.id, usadaEm: null }, data: { usadaEm: new Date() } });
  if (marcada.count !== 1) voltar("erro", "Este pedido de assinatura já foi usado. Clique em Assinar de novo.");
  if (Date.now() - sol.criadaEm.getTime() > VALIDADE_MS) voltar("erro", "O pedido de assinatura expirou. Clique em Assinar de novo.");
  if (url.searchParams.get("error") || !code) voltar("erro", "A assinatura foi cancelada no Gov.br.");

  const p = await prisma.proposicao.findUnique({ where: { id: sol.proposicaoId }, include: { autor: true, camara: true } });
  if (!p) redirect("/proposicoes");

  let assinarHash: AssinarHash;
  if (sol.modo === "SIMULACAO") {
    assinarHash = async (h) => assinarHashSimulado(h, sessao.nome);
  } else {
    const cfg = configGovbr(p.camara);
    if ("erro" in cfg) return voltar("erro", cfg.erro);
    assinarHash = async (h) => assinarHashGovbr(cfg.config, await trocarCodigo(cfg.config, code!, sol.redirectUri), h);
  }

  let pdfAssinado: Buffer;
  try {
    const pdf = await gerarPdfDaProposicao(p, p.camara);
    pdfAssinado = await assinarPdf(pdf, assinarHash, {
      nome: sessao.nome,
      motivo: `Assinatura de ${TIPOS_PROPOSICAO[p.tipo]}${p.numero ? ` nº ${p.numero}/${p.ano}` : ""}`,
      local: `${p.camara.municipio} - ${p.camara.uf}`,
    });
  } catch (e) {
    console.error("Falha na assinatura Gov.br", e);
    return voltar("erro", e instanceof ErroGovbr ? e.message : "Não foi possível concluir a assinatura. Tente de novo ou use a opção manual.");
  }

  const pkcs7 = extrairUltimaAssinatura(pdfAssinado);
  await registrarAssinatura({
    camaraId: p.camaraId,
    usuarioId: sessao.usuarioId,
    proposicao: p,
    metodo: sol.modo === "SIMULACAO" ? "SIMULACAO" : "GOVBR",
    pdf: pdfAssinado,
    signatario: pkcs7 ? lerSignatario(pkcs7) : null,
    nomeArquivo: nomeArquivoPdf(p, "-assinado"),
  });
  return voltar("ok");
}
