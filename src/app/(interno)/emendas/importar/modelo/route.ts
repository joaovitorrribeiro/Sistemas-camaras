import { prisma } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { gerarCsv, numeroCsv } from "@/lib/csv";
import { num } from "@/lib/emendas";

// Modelo de planilha para a Prefeitura preencher, já com as emendas aprovadas do exercício
export async function GET(request: Request) {
  const sessao = await lerSessao();
  if (!sessao) return new Response("Faça login", { status: 401 });
  const exercicio = Number(new URL(request.url).searchParams.get("exercicio")) || new Date().getFullYear();
  const emendas = await prisma.emenda.findMany({
    where: { camaraId: sessao.camaraId, exercicio, situacao: { in: ["APROVADA", "EM_EXECUCAO", "CONCLUIDA", "IMPEDIDA"] } },
    include: { vereador: true },
    orderBy: { codigo: "asc" },
  });
  const csv = gerarCsv(
    ["codigo", "numero_loa", "autor", "objeto", "valor_aprovado", "empenhado", "liquidado", "pago"],
    emendas.map((e) => [
      e.codigo, e.numeroLoa, e.vereador.nome, e.objeto, numeroCsv(num(e.valor)),
      numeroCsv(num(e.valorEmpenhado)), numeroCsv(num(e.valorLiquidado)), numeroCsv(num(e.valorPago)),
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="execucao-emendas-${exercicio}.csv"`,
    },
  });
}
