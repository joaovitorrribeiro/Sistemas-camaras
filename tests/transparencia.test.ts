import { describe, expect, it } from "vitest";
import { resumirTransparencia } from "@/lib/transparencia";
import { gerarCsv, numeroCsv } from "@/lib/csv";
import { lerValorReais } from "@/lib/validacao-emenda";

describe("resumo do painel público", () => {
  it("soma e agrupa por vereador, área e região", () => {
    const r = resumirTransparencia([
      { codigo: "A", vereador: "Ana", partido: "PSD", area: "SAUDE", regiao: "Centro", valor: 100, empenhado: 100, liquidado: 50, pago: 50 },
      { codigo: "B", vereador: "Ana", partido: "PSD", area: "EDUCACAO", regiao: null, valor: 300, empenhado: 0, liquidado: 0, pago: 0 },
      { codigo: "C", vereador: "Bia", partido: "PT", area: "SAUDE", regiao: "Centro", valor: 200, empenhado: 200, liquidado: 200, pago: 200 },
    ]);
    expect(r.aprovado).toBe(600);
    expect(r.pago).toBe(250);
    expect(r.percentualPago).toBe(42);
    expect(r.porVereador[0]).toEqual({ nome: "Ana (PSD)", aprovado: 400, pago: 50, quantidade: 2 });
    expect(r.porArea.find((a) => a.nome === "Saúde")?.aprovado).toBe(300);
    expect(r.porRegiao.map((g) => g.nome)).toContain("Não informada");
  });
});

describe("utilitários", () => {
  it("gera CSV com ; e escapa aspas", () => {
    const csv = gerarCsv(["a", "b"], [["x;y", 'diz "oi"']]);
    expect(csv).toBe('﻿a;b\r\n"x;y";"diz ""oi"""\r\n');
    expect(numeroCsv(1234.5)).toBe("1234,50");
  });
  it("lê valores em reais", () => {
    expect(lerValorReais("50.000,00")).toBe(50000);
    expect(lerValorReais("R$ 1.234,56")).toBe(1234.56);
    expect(lerValorReais("1500.75")).toBe(1500.75);
  });
});
