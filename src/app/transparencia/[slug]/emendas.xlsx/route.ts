import ExcelJS from "exceljs";
import { tabelasParaExportar } from "../exportar";

// Planilha Excel com duas abas: as emendas (todos os campos) e a execução por empenho.
export async function GET(request: Request, ctx: RouteContext<"/transparencia/[slug]/emendas.xlsx">) {
  const { slug } = await ctx.params;
  const t = await tabelasParaExportar(request, slug);
  if (!t) return new Response("Câmara não encontrada", { status: 404 });

  const livro = new ExcelJS.Workbook();
  livro.creator = t.dados.camara.nome;
  const aba = livro.addWorksheet("Emendas");
  aba.addRow(t.cabecalho).font = { bold: true };
  for (const l of t.linhas) aba.addRow(l);
  aba.columns.forEach((c) => (c.width = 18));
  aba.views = [{ state: "frozen", ySplit: 1 }];

  if (t.comEmpenhos) {
    const emp = livro.addWorksheet("Execução por empenho");
    emp.addRow(t.colunasEmpenho).font = { bold: true };
    for (const l of t.empenhos) emp.addRow(l);
    emp.columns.forEach((c) => (c.width = 18));
  }

  const buffer = await livro.xlsx.writeBuffer();
  return new Response(buffer as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="emendas-${slug}-${t.dados.exercicio ?? "todas"}.xlsx"`,
    },
  });
}
