// Geração do PDF da proposição e assinatura embutida no PDF (padrão PAdES/ISO 32000).
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import signpdf from "@signpdf/signpdf";
import { pdflibAddPlaceholder } from "@signpdf/placeholder-pdf-lib";
import { Signer, SUBFILTER_ADOBE_PKCS7_DETACHED } from "@signpdf/utils";
import { cortarDer } from "./cms";

export interface DadosPdfProposicao {
  camara: { nome: string; municipio: string; uf: string };
  identificacao: string; // ex.: "Indicação nº 12/2026"
  autor: string; // ex.: "Maria Silva (PT)"
  ementa: string;
  texto: string;
  situacao: string; // ex.: "Rascunho"
  geradoEm: Date;
}

const A4 = { largura: 595.28, altura: 841.89 };
const MARGEM = 64;

// As fontes padrão do PDF usam a tabela WinAnsi: acentos do português passam, emojis e símbolos raros não.
function limparTexto(fonte: PDFFont, texto: string): string {
  const trocas: Record<string, string> = { "\t": "    ", " ": " ", "‑": "-", "−": "-", "‐": "-" };
  let saida = "";
  for (const ch of texto.replace(/\r\n?/g, "\n")) {
    const c = trocas[ch] ?? ch;
    if (c === "\n") { saida += c; continue; }
    try {
      fonte.encodeText(c);
      saida += c;
    } catch {
      // caractere sem desenho na fonte (ex.: emoji): fica de fora
    }
  }
  return saida;
}

function quebrarLinhas(fonte: PDFFont, tamanho: number, texto: string, largura: number): string[] {
  const linhas: string[] = [];
  for (const paragrafo of texto.split("\n")) {
    if (paragrafo.trim() === "") { linhas.push(""); continue; }
    let atual = "";
    for (const palavra of paragrafo.split(/ +/)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (fonte.widthOfTextAtSize(tentativa, tamanho) <= largura) { atual = tentativa; continue; }
      if (atual) linhas.push(atual);
      // Palavra maior que a linha (ex.: link longo): corta em pedaços
      let resto = palavra;
      while (fonte.widthOfTextAtSize(resto, tamanho) > largura) {
        let n = resto.length - 1;
        while (n > 1 && fonte.widthOfTextAtSize(resto.slice(0, n), tamanho) > largura) n--;
        linhas.push(resto.slice(0, n));
        resto = resto.slice(n);
      }
      atual = resto;
    }
    linhas.push(atual);
  }
  return linhas;
}

export async function gerarPdfProposicao(d: DadosPdfProposicao): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(d.identificacao);
  pdf.setAuthor(d.autor);
  pdf.setCreator("Câmara Transparente");
  pdf.setProducer("Câmara Transparente");
  pdf.setCreationDate(d.geradoEm);
  pdf.setModificationDate(d.geradoEm);
  const normal = await pdf.embedFont(StandardFonts.TimesRoman);
  const negrito = await pdf.embedFont(StandardFonts.TimesRomanBold);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const larguraUtil = A4.largura - 2 * MARGEM;

  let pagina: PDFPage = pdf.addPage([A4.largura, A4.altura]);
  let y = A4.altura - MARGEM;
  const novaPagina = () => {
    pagina = pdf.addPage([A4.largura, A4.altura]);
    y = A4.altura - MARGEM;
  };
  const escrever = (texto: string, fonte: PDFFont, tamanho: number, opcoes: { centro?: boolean; recuo?: number; entrelinha?: number } = {}) => {
    const recuo = opcoes.recuo ?? 0;
    const altura = tamanho * (opcoes.entrelinha ?? 1.45);
    for (const linha of quebrarLinhas(fonte, tamanho, limparTexto(fonte, texto), larguraUtil - recuo)) {
      if (y - altura < MARGEM + 30) novaPagina();
      y -= altura;
      const x = opcoes.centro ? (A4.largura - fonte.widthOfTextAtSize(linha, tamanho)) / 2 : MARGEM + recuo;
      if (linha) pagina.drawText(linha, { x, y, size: tamanho, font: fonte, color: rgb(0.08, 0.08, 0.1) });
    }
  };

  escrever(d.camara.nome.toUpperCase(), negrito, 13, { centro: true });
  escrever(`${d.camara.municipio} - ${d.camara.uf}`, normal, 11, { centro: true });
  y -= 10;
  pagina.drawLine({ start: { x: MARGEM, y }, end: { x: A4.largura - MARGEM, y }, thickness: 0.7, color: rgb(0.6, 0.6, 0.65) });
  y -= 18;
  escrever(d.identificacao.toUpperCase(), negrito, 13, { centro: true });
  escrever(`Autor: ${d.autor}`, normal, 11, { centro: true });
  y -= 12;
  if (d.ementa.trim()) {
    escrever(d.ementa.trim(), negrito, 11.5, { recuo: larguraUtil * 0.4, entrelinha: 1.35 });
    y -= 14;
  }
  escrever(d.texto.trim(), normal, 12);

  // Rodapé com página e data de geração em todas as páginas
  const paginas = pdf.getPages();
  const quando = d.geradoEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
  paginas.forEach((p, i) => {
    const rodape = limparTexto(sans, `${d.identificacao} · ${d.situacao} · gerado em ${quando} · página ${i + 1} de ${paginas.length}`);
    p.drawText(rodape, { x: MARGEM, y: MARGEM - 24, size: 8, font: sans, color: rgb(0.45, 0.45, 0.5) });
  });

  return pdf.save({ useObjectStreams: false });
}

/** Assinante que recebe o hash SHA-256 dos trechos do PDF e devolve o pacote PKCS#7 (ex.: API do Gov.br). */
export type AssinarHash = (hashSha256: Buffer) => Promise<Buffer>;

class AssinanteDeHash extends Signer {
  constructor(private assinarHash: AssinarHash) {
    super();
  }
  async sign(trechos: Buffer): Promise<Buffer> {
    const { createHash } = await import("node:crypto");
    return this.assinarHash(createHash("sha256").update(trechos).digest());
  }
}

// Espaço reservado para o pacote de assinatura (o do Gov.br tem certificado + cadeia, alguns KB)
const ESPACO_ASSINATURA = 16384;

/**
 * Embute uma assinatura digital no PDF: reserva o espaço, calcula o hash dos trechos (ByteRange),
 * pede a assinatura ao assinante e grava o resultado dentro do arquivo.
 */
export async function assinarPdf(
  pdfOriginal: Uint8Array,
  assinarHash: AssinarHash,
  info: { nome: string; motivo: string; local: string; quando?: Date },
): Promise<Buffer> {
  const doc = await PDFDocument.load(pdfOriginal);
  pdflibAddPlaceholder({
    pdfDoc: doc,
    reason: info.motivo,
    contactInfo: "",
    name: info.nome,
    location: info.local,
    signingTime: info.quando,
    signatureLength: ESPACO_ASSINATURA,
    subFilter: SUBFILTER_ADOBE_PKCS7_DETACHED, // o pacote do Gov.br é PKCS#7 destacado
    appName: "Câmara Transparente",
  });
  const comEspaco = Buffer.from(await doc.save({ useObjectStreams: false }));
  return signpdf.sign(comEspaco, new AssinanteDeHash(assinarHash));
}

/** Indica se o PDF tem ao menos um campo de assinatura digital preenchido. */
export function pdfTemAssinatura(pdf: Uint8Array): boolean {
  const texto = Buffer.from(pdf).toString("latin1");
  return /\/ByteRange\s*\[/.test(texto) && /\/Type\s*\/Sig\b/.test(texto);
}

/**
 * Extrai o pacote PKCS#7 da última assinatura do PDF (para mostrar quem assinou).
 * Retorna null se não encontrar.
 */
export function extrairUltimaAssinatura(pdf: Uint8Array): Buffer | null {
  const texto = Buffer.from(pdf).toString("latin1");
  const re = /\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*\]/g;
  let ultima: RegExpExecArray | null = null;
  for (let m = re.exec(texto); m; m = re.exec(texto)) ultima = m;
  if (!ultima) return null;
  const inicio = Number(ultima[1]) + Number(ultima[2]);
  const fim = Number(ultima[3]);
  const hex = texto.slice(inicio, fim).replace(/[<>\s]/g, "");
  if (!hex || hex.length % 2 || !/^[0-9a-fA-F]+$/.test(hex)) return null;
  return cortarDer(Buffer.from(hex, "hex")); // o espaço que sobrou fica com zeros no fim
}
