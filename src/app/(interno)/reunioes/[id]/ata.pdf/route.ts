import { prisma } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { podeVerReunioes } from "@/lib/permissoes";
import { gerarPdfProposicao } from "@/lib/assinatura/pdf";
import { TIPOS_REUNIAO } from "@/lib/reunioes/comum";

// PDF da ata (para revisar, assinar no Gov.br e publicar)
export async function GET(_: Request, ctx: RouteContext<"/reunioes/[id]/ata.pdf">) {
  const { id } = await ctx.params;
  const sessao = await lerSessao();
  if (!sessao || !podeVerReunioes(sessao)) return new Response("Não encontrado", { status: 404 });
  const r = await prisma.reuniao.findFirst({ where: { id, camaraId: sessao.camaraId }, include: { camara: true } });
  if (!r?.ata) return new Response("Ata ainda não gerada", { status: 404 });
  const dia = r.data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const pdf = await gerarPdfProposicao({
    camara: r.camara,
    identificacao: `Ata · ${r.titulo}`,
    autor: `${TIPOS_REUNIAO[r.tipo]} de ${dia}`,
    ementa: "",
    texto: r.ata,
    situacao: r.ataDemonstracao ? "Ata de demonstração" : "Minuta da ata",
    geradoEm: new Date(),
  });
  const nome = `ata-${r.data.toISOString().slice(0, 10)}.pdf`;
  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nome}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
