/** Gera CSV com separador ";" (padrão do Excel em pt-BR) e BOM para acentos. */
export function gerarCsv(cabecalho: string[], linhas: (string | number | null | undefined)[][]): string {
  const escapar = (v: string | number | null | undefined) => {
    if (v == null) return "";
    const s = String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const corpo = [cabecalho, ...linhas].map((l) => l.map(escapar).join(";")).join("\r\n");
  return "﻿" + corpo + "\r\n";
}

/** Número com vírgula decimal, sem separador de milhar (bom para planilhas). */
export function numeroCsv(v: number | null | undefined): string {
  return v == null ? "" : v.toFixed(2).replace(".", ",");
}
