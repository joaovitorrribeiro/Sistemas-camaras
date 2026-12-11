import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { gerenciaProposicoes, veTodasProposicoes } from "@/lib/permissoes";
import { SITUACOES_PROPOSICAO, nomeDoTipo, type TipoProposicaoChave } from "@/lib/rotulos";
import type { Sessao } from "@/lib/sessao";
import type { Camara, MetodoAssinatura, Proposicao, Vereador } from "@/generated/prisma/client";
import { gerarPdfProposicao } from "./pdf";
import { ENDERECOS_PADRAO, type ConfigGovbr } from "./govbr";
import { decifrar } from "./segredo";
import type { Signatario } from "./cms";

type ProposicaoComAutor = Proposicao & { autor: Vereador };

/** Quem assina: o gabinete autor (vereador/assessor) e a secretaria/administração. */
export function podeAssinar(s: Pick<Sessao, "perfil" | "vereadorId" | "acessos">, p: { autorId: string; situacao: string }) {
  if (p.situacao === "ARQUIVADA") return false;
  return gerenciaProposicoes(s) || (!!s.vereadorId && s.vereadorId === p.autorId);
}

/** Gabinete vê só as proposições do seu vereador. */
export function podeVer(s: Pick<Sessao, "perfil" | "vereadorId" | "acessos">, p: { autorId: string }) {
  return veTodasProposicoes(s) || s.vereadorId === p.autorId;
}

export function hashConteudo(p: { ementa: string; texto: string }) {
  return createHash("sha256").update(`${p.ementa.trim()}\n${p.texto}`).digest("hex");
}

export function nomeArquivoPdf(p: { tipo: TipoProposicaoChave; nomeTipo?: string | null; numero: number | null; ano: number }, sufixo = "") {
  const tipo = nomeDoTipo(p.tipo, p.nomeTipo).normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "-").toLowerCase();
  return `${tipo}-${p.numero ?? "rascunho"}-${p.ano}${sufixo}.pdf`;
}

export async function gerarPdfDaProposicao(p: ProposicaoComAutor, camara: Pick<Camara, "nome" | "municipio" | "uf">) {
  const identificacao = p.numero
    ? `${nomeDoTipo(p.tipo, p.nomeTipo)} nº ${p.numero}/${p.ano}`
    : `${nomeDoTipo(p.tipo, p.nomeTipo)} (sem número, ${p.ano})`;
  return gerarPdfProposicao({
    camara,
    identificacao,
    autor: `${p.autor.nome} (${p.autor.partido})`,
    ementa: p.ementa,
    texto: p.texto,
    situacao: SITUACOES_PROPOSICAO[p.situacao],
    geradoEm: new Date(),
  });
}

/** Configuração do Gov.br da Câmara, ou o motivo de não estar pronta. */
export function configGovbr(c: Camara): { config: ConfigGovbr } | { erro: string } {
  if (c.govbrModo !== "HOMOLOGACAO" && c.govbrModo !== "PRODUCAO") return { erro: "A assinatura integrada com o Gov.br não está ativa nesta Câmara." };
  const clientSecret = c.govbrClientSecret ? decifrar(c.govbrClientSecret) : null;
  if (!c.govbrClientId || !clientSecret) return { erro: "Faltam as credenciais do Gov.br (client_id e segredo) em Configurações." };
  const padrao = ENDERECOS_PADRAO[c.govbrModo];
  return {
    config: {
      ambiente: c.govbrModo,
      clientId: c.govbrClientId,
      clientSecret,
      urlOauth: c.govbrUrlOauth || padrao.oauth,
      urlApi: c.govbrUrlApi || padrao.api,
    },
  };
}

/** Endereço público do sistema (APP_URL no .env, ou o endereço pelo qual o usuário acessou). */
export async function enderecoDoSistema(): Promise<string> {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/+$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto")?.split(",")[0] ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function enderecoDeRetorno(c: Pick<Camara, "govbrRedirectUri">) {
  return c.govbrRedirectUri || `${await enderecoDoSistema()}/assinatura/govbr/retorno`;
}

/** Guarda o PDF assinado (não público) e registra a assinatura na proposição. */
export async function registrarAssinatura(d: {
  camaraId: string;
  usuarioId: string;
  proposicao: Proposicao;
  metodo: MetodoAssinatura;
  pdf: Uint8Array;
  signatario: Signatario | null;
  nomeArquivo: string;
}) {
  return prisma.$transaction(async (tx) => {
    const arquivo = await tx.arquivo.create({
      data: {
        camaraId: d.camaraId,
        nome: d.nomeArquivo,
        tipoMime: "application/pdf",
        tamanho: d.pdf.byteLength,
        conteudo: new Uint8Array(d.pdf),
        enviadoPor: d.usuarioId,
        publico: false,
      },
    });
    return tx.assinaturaProposicao.create({
      data: {
        camaraId: d.camaraId,
        proposicaoId: d.proposicao.id,
        usuarioId: d.usuarioId,
        metodo: d.metodo,
        arquivoId: arquivo.id,
        signatarioNome: d.signatario?.nome ?? null,
        signatarioCpf: d.signatario?.cpf ?? null,
        hashConteudo: hashConteudo(d.proposicao),
      },
    });
  });
}

/**
 * Assinatura mais recente feita sobre o texto como está salvo agora (mesma ementa e texto).
 * Assinaturas de simulação só contam enquanto a Câmara estiver no modo simulação.
 */
export async function assinaturaDoTextoAtual(p: Proposicao, aceitarSimulacao: boolean) {
  return prisma.assinaturaProposicao.findFirst({
    where: { proposicaoId: p.id, hashConteudo: hashConteudo(p), ...(aceitarSimulacao ? {} : { metodo: { not: "SIMULACAO" } }) },
    orderBy: { criadaEm: "desc" },
  });
}

/** Link do PDF assinado para mostrar nas listas: o oficial (do protocolo) ou o mais recente. */
export function pdfAssinadoDe(p: { assinaturaOficial: { arquivoId: string } | null; assinaturas: { arquivoId: string }[] }) {
  const arquivoId = p.assinaturaOficial?.arquivoId ?? p.assinaturas[0]?.arquivoId;
  return arquivoId ? { url: `/arquivos/${arquivoId}`, oficial: !!p.assinaturaOficial } : null;
}

/** O que buscar junto com a proposição para usar pdfAssinadoDe. */
export const incluirPdfAssinado = {
  assinaturaOficial: { select: { arquivoId: true } },
  assinaturas: { select: { arquivoId: true }, orderBy: { criadaEm: "desc" as const }, take: 1 },
};
