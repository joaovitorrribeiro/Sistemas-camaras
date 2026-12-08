import { describe, expect, it } from "vitest";
import { aplicarNumeroNoTexto, erroNumeroManual, proximoNumero } from "@/lib/protocolo";
import { casarComEmendas, erroExecucao, interpretarPlanilha, lerCsv } from "@/lib/execucao";
import { lerValorReais } from "@/lib/validacao-emenda";

describe("protocolo", () => {
  it("continua do maior entre o sistema e o último número informado", () => {
    expect(proximoNumero(null, null)).toBe(1);
    expect(proximoNumero(3, null)).toBe(4);
    expect(proximoNumero(3, 57)).toBe(58);
    expect(proximoNumero(60, 57)).toBe(61);
  });
  it("valida o número manual", () => {
    expect(erroNumeroManual("12", [1, 2])).toBeNull();
    expect(erroNumeroManual("0", [])).toMatch(/maior que zero/);
    expect(erroNumeroManual("abc", [])).toMatch(/maior que zero/);
    expect(erroNumeroManual(2, [1, 2])).toMatch(/já está em uso/);
  });
  it("põe o número no texto do modelo", () => {
    expect(aplicarNumeroNoTexto("INDICAÇÃO Nº ____/2026\nTexto", 15)).toBe("INDICAÇÃO Nº 15/2026\nTexto");
  });
});

describe("valores em reais", () => {
  it("entende milhar com ponto", () => {
    expect(lerValorReais("50.000")).toBe(50000);
    expect(lerValorReais("R$ 1.250,50")).toBe(1250.5);
    expect(lerValorReais("300")).toBe(300);
  });
});

describe("execução das emendas", () => {
  it("aplica as regras de empenhado/liquidado/pago", () => {
    expect(erroExecucao(100, { empenhado: 100, liquidado: 80, pago: 50 })).toBeNull();
    expect(erroExecucao(100, { empenhado: 120, liquidado: null, pago: null })).toMatch(/maior que o da emenda/);
    expect(erroExecucao(100, { empenhado: 50, liquidado: 60, pago: null })).toMatch(/não pode passar/);
    expect(erroExecucao(100, { empenhado: -1, liquidado: null, pago: null })).toMatch(/inválido/);
  });

  const emendas = [
    { id: "a", codigo: "EM-2026-001", numeroLoa: "101", objeto: "Pavimentação", valor: 100000, atual: { empenhado: 50000, liquidado: null, pago: null } },
    { id: "b", codigo: "EM-2026-002", numeroLoa: "102", objeto: "Ambulância", valor: 200000, atual: { empenhado: null, liquidado: null, pago: null } },
  ];

  it("lê CSV da Prefeitura e casa pelo código ou pela LOA", () => {
    const csv = "Código da emenda;Nº LOA;Empenhado;Liquidado;Pago\nEM-2026-001;;100.000,00;80.000;\n;102;150000;;\nEM-2026-999;;10;;\nEM-2026-001;;1;;\n";
    const { linhas, erro } = interpretarPlanilha(lerCsv(csv));
    expect(erro).toBeUndefined();
    expect(linhas).toHaveLength(4);
    const previa = casarComEmendas(linhas, emendas);
    expect(previa[0]).toMatchObject({ emendaId: "a", valores: { empenhado: 100000, liquidado: 80000, pago: null } });
    expect(previa[0].erro).toBeUndefined();
    expect(previa[1]).toMatchObject({ emendaId: "b", valores: { empenhado: 150000 } });
    expect(previa[2].erro).toMatch(/não encontrada/);
    expect(previa[3].erro).toMatch(/repetida/);
  });

  it("mantém o valor atual quando a célula vem vazia", () => {
    const { linhas } = interpretarPlanilha([["codigo", "liquidado"], ["EM-2026-001", 20000]]);
    const [p] = casarComEmendas(linhas, emendas);
    expect(p.valores).toEqual({ empenhado: 50000, liquidado: 20000, pago: null });
  });

  it("avisa quando não acha os cabeçalhos", () => {
    expect(interpretarPlanilha([["a", "b"], ["1", "2"]]).erro).toMatch(/cabeçalhos/);
    expect(interpretarPlanilha([["codigo", "objeto"]]).erro).toMatch(/valores/);
  });

  it("lê CSV com vírgula e aspas", () => {
    expect(lerCsv('codigo,pago\n"EM-1","1.000,00"\n')).toEqual([["codigo", "pago"], ["EM-1", "1.000,00"]]);
  });
});
