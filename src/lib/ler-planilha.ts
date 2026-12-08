import "server-only";
import ExcelJS from "exceljs";
import { lerCsv, type Celula } from "./execucao";

/** Lê a primeira aba de um .xlsx, ou um .csv, como linhas de células. */
export async function lerPlanilha(arquivo: File): Promise<Celula[][]> {
  const nome = arquivo.name.toLowerCase();
  if (nome.endsWith(".csv") || nome.endsWith(".txt")) return lerCsv(await arquivo.text());
  if (!nome.endsWith(".xlsx")) throw new Error("Envie a planilha em .xlsx (Excel) ou .csv.");

  const livro = new ExcelJS.Workbook();
  await livro.xlsx.load(await arquivo.arrayBuffer());
  const aba = livro.worksheets[0];
  if (!aba) return [];
  const linhas: Celula[][] = [];
  aba.eachRow({ includeEmpty: true }, (row, n) => {
    const celulas: Celula[] = [];
    row.eachCell({ includeEmpty: true }, (cell, col) => {
      const v = cell.value;
      let valor: Celula;
      if (v == null) valor = null;
      else if (typeof v === "number" || typeof v === "string") valor = v;
      else if (typeof v === "object" && "result" in v) valor = (v.result as Celula) ?? null; // fórmula
      else if (typeof v === "object" && "richText" in v) valor = v.richText.map((t) => t.text).join("");
      else valor = String(cell.text ?? "");
      celulas[col - 1] = valor;
    });
    linhas[n - 1] = celulas;
  });
  return Array.from(linhas, (l) => l ?? []);
}
