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
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId }, select: { execucaoPorEmpenho: true } });
  if (camara.execucaoPorEmpenho) {
    // Uma linha por empenho: já vem com os empenhos importados antes (ou uma linha em branco por emenda)
    const empenhos = await prisma.empenhoEmenda.findMany({
      where: { emendaId: { in: emendas.map((e) => e.id) } },
      orderBy: [{ data: "asc" }, { numero: "asc" }],
    });
    const linhas: (string | number | null)[][] = [];
    for (const e of emendas) {
      const dela = empenhos.filter((x) => x.emendaId === e.id);
      const fixo = [e.codigo, e.numeroLoa, e.vereador.nome, e.objeto, numeroCsv(num(e.valor))];
      if (dela.length === 0) linhas.push([...fixo, "", "", "", "", "", "", "", ""]);
      for (const x of dela) {
        linhas.push([
          ...fixo, x.numero, x.data ? x.data.toISOString().slice(0, 10).split("-").reverse().join("/") : "", x.credorNome, x.credorDocumento,
          x.descricao, numeroCsv(num(x.valorEmpenhado)), numeroCsv(num(x.valorLiquidado)), numeroCsv(num(x.valorPago)),
        ]);
      }
    }
    const csvEmpenho = gerarCsv(
      ["codigo", "numero_loa", "autor", "objeto", "valor_aprovado", "numero_empenho", "data_empenho", "credor", "cpf_cnpj", "descricao", "empenhado", "liquidado", "pago"],
      linhas,
    );
    return new Response(csvEmpenho, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="execucao-empenhos-${exercicio}.csv"`,
      },
    });
  }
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
