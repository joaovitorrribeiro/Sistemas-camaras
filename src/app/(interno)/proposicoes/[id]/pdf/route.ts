import { prisma } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { gerarPdfDaProposicao, nomeArquivoPdf, podeVer } from "@/lib/assinatura/servico";

// PDF da proposição, como está agora: para conferir ou para assinar no site do Gov.br (plano B)
export async function GET(_: Request, ctx: RouteContext<"/proposicoes/[id]/pdf">) {
  const sessao = await lerSessao();
  if (!sessao) return new Response("Faça login.", { status: 401 });
  const { id } = await ctx.params;
  const p = await prisma.proposicao.findFirst({ where: { id, camaraId: sessao.camaraId }, include: { autor: true, camara: true } });
  if (!p || !podeVer(sessao, p)) return new Response("Proposição não encontrada", { status: 404 });
  const pdf = await gerarPdfDaProposicao(p, p.camara);
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${nomeArquivoPdf(p)}"`,
      "Cache-Control": "no-store",
    },
  });
}
