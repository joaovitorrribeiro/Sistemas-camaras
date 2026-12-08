import "server-only";
import { prisma } from "./db";

export const LIMITE_PDF_BYTES = 10 * 1024 * 1024;

/**
 * Guarda um PDF enviado e devolve o link interno (/arquivos/<id>).
 * Retorna null se nenhum arquivo foi enviado, ou { erro } se o arquivo não serve.
 */
export async function guardarPdf(
  arquivo: FormDataEntryValue | null,
  camaraId: string,
  usuarioId: string,
): Promise<string | null | { erro: string }> {
  if (!(arquivo instanceof File) || arquivo.size === 0) return null;
  if (arquivo.size > LIMITE_PDF_BYTES) return { erro: "O PDF passa de 10 MB." };
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const ehPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
  if (!ehPdf) return { erro: `"${arquivo.name}" não é um PDF.` };
  const salvo = await prisma.arquivo.create({
    data: {
      camaraId,
      nome: arquivo.name || "documento.pdf",
      tipoMime: "application/pdf",
      tamanho: arquivo.size,
      conteudo: bytes,
      enviadoPor: usuarioId,
    },
  });
  return `/arquivos/${salvo.id}`;
}
