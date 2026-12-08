import { prisma } from "@/lib/db";

// Arquivos de transparência (plano de trabalho, relatório de gestão): públicos por natureza.
export async function GET(_: Request, ctx: RouteContext<"/arquivos/[id]">) {
  const { id } = await ctx.params;
  const arquivo = await prisma.arquivo.findUnique({ where: { id } });
  if (!arquivo) return new Response("Arquivo não encontrado", { status: 404 });
  return new Response(new Uint8Array(arquivo.conteudo), {
    headers: {
      "Content-Type": arquivo.tipoMime,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(arquivo.nome)}`,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
