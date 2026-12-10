import { prisma } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { podeVerReunioes } from "@/lib/permissoes";

// Ouvir uma parte do áudio da reunião (só quem é da Câmara e pode ver as atas)
export async function GET(_: Request, ctx: RouteContext<"/reunioes/[id]/audio/[parte]">) {
  const { id, parte } = await ctx.params;
  const sessao = await lerSessao();
  if (!sessao || !podeVerReunioes(sessao)) return new Response("Não encontrado", { status: 404 });
  const p = await prisma.reuniaoParte.findFirst({
    where: { reuniaoId: id, ordem: Number(parte) || 0, reuniao: { camaraId: sessao.camaraId } },
  });
  if (!p) return new Response("Não encontrado", { status: 404 });
  return new Response(new Uint8Array(p.conteudo), {
    headers: {
      "Content-Type": p.tipoMime,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(p.nome)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
