import { gerarCsv, numeroCsv } from "@/lib/csv";
import { tabelasParaExportar } from "../exportar";

// Dados abertos em CSV: todos os campos da consulta detalhada (IN TCE-MG 05/2025 + PNTP 2026), com os filtros da tela.
// Com a execução por empenho, os empenhos vêm depois das emendas, num segundo bloco com cabeçalho próprio.
export async function GET(request: Request, ctx: RouteContext<"/transparencia/[slug]/emendas.csv">) {
  const { slug } = await ctx.params;
  const t = await tabelasParaExportar(request, slug);
  if (!t) return new Response("Câmara não encontrada", { status: 404 });

  const celula = (v: string | number | null) => (typeof v === "number" ? numeroCsv(v) : v);
  let csv = gerarCsv(t.cabecalho, t.linhas.map((l) => l.map(celula)));
  if (t.comEmpenhos && t.empenhos.length > 0) {
    csv += "\r\n" + gerarCsv(t.colunasEmpenho, t.empenhos.map((l) => l.map(celula))).replace(/^﻿/, "");
  }
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="emendas-${slug}-${t.dados.exercicio ?? "todas"}.csv"`,
    },
  });
}
