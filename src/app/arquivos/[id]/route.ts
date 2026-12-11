import { prisma } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { veTodasProposicoes } from "@/lib/permissoes";

// Arquivos de transparência (plano de trabalho, relatório de gestão) são públicos.
// PDFs assinados de proposições (publico = false) só abrem para quem está logado na mesma Câmara.
export async function GET(_: Request, ctx: RouteContext<"/arquivos/[id]">) {
  const { id } = await ctx.params;
  const arquivo = await prisma.arquivo.findUnique({ where: { id } });
  if (!arquivo) return new Response("Arquivo não encontrado", { status: 404 });
  if (!arquivo.publico) {
    const sessao = await lerSessao();
    if (!sessao || sessao.camaraId !== arquivo.camaraId) return new Response("Arquivo não encontrado", { status: 404 });
    if (!veTodasProposicoes(sessao)) {
      // Gabinete só abre os documentos do próprio vereador
      const a = await prisma.assinaturaProposicao.findFirst({ where: { arquivoId: id }, include: { proposicao: { select: { autorId: true } } } });
      if (a && a.proposicao.autorId !== sessao.vereadorId) return new Response("Arquivo não encontrado", { status: 404 });
    }
  }
  return new Response(new Uint8Array(arquivo.conteudo), {
    headers: {
      "Content-Type": arquivo.tipoMime,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(arquivo.nome)}`,
      "Cache-Control": arquivo.publico ? "public, max-age=31536000, immutable" : "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
