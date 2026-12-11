import { describe, expect, it } from "vitest";
import { verificarConformidade, resumirConformidade, type DadosConformidade } from "@/lib/conformidade";

const completa: DadosConformidade = {
  vereadorNome: "Ana",
  partidoNaEpoca: "PSD",
  numeroLoa: "101",
  objeto: "Aquisição de equipamentos odontológicos para a UBS Centro",
  valor: 50000,
  orgaoExecutor: "Secretaria de Saúde",
  localidade: "Centro",
  cronograma: "Mar a nov",
  instrumentos: "Execução direta",
  planoTrabalhoUrl: "https://x/plano.pdf",
  beneficiarioNome: "Fundo Municipal de Saúde",
  beneficiarioCnpj: "11222333000181",
  dataRecurso: new Date("2026-03-10T12:00:00Z"),
  gestorResponsavel: "Secretária",
  gnd: "GND4_INVESTIMENTOS",
  banco: "BB",
  agencia: "1234",
  conta: "999-1",
  area: "SAUDE",
  anuenciaSus: "CONCEDIDA",
  acaoOrcamentaria: "2.045 - Manutenção da Atenção Básica",
  processoAdministrativo: "123/2026",
  naturezaJuridica: "ADMINISTRACAO_PUBLICA",
  municipioRecebedor: "Vale Verde/MG",
  municipioRecebedorCnpj: "11222333000181",
};

describe("verificador de conformidade IN TCE-MG 05/2025", () => {
  it("sempre avalia 17 itens", () => {
    expect(verificarConformidade({})).toHaveLength(17);
  });

  it("emenda completa atende 17 de 17 antes do prazo do relatório de gestão", () => {
    const r = resumirConformidade(verificarConformidade(completa, new Date("2026-12-01")));
    expect(r.atendidos).toBe(17);
    expect(r.pendentes).toHaveLength(0);
  });

  it("relatório de gestão vira pendência depois de 30/06 do ano seguinte", () => {
    const itens = verificarConformidade(completa, new Date("2027-07-01"));
    expect(itens.find((i) => i.inciso === "X")?.status).toBe("pendente");
    const antes = verificarConformidade(completa, new Date("2027-06-30T12:00:00Z"));
    expect(antes.find((i) => i.inciso === "X")?.status).toBe("nao_aplicavel");
  });

  it("anuência do SUS só é exigida em emendas de saúde", () => {
    const educacao = verificarConformidade({ ...completa, area: "EDUCACAO", anuenciaSus: "NAO_SE_APLICA" });
    expect(educacao.find((i) => i.inciso === "XVII")?.status).toBe("nao_aplicavel");
    const saudeSem = verificarConformidade({ ...completa, anuenciaSus: "PENDENTE" });
    expect(saudeSem.find((i) => i.inciso === "XVII")?.status).toBe("pendente");
  });

  it("aponta CNPJ inválido", () => {
    const item = verificarConformidade({ ...completa, beneficiarioCnpj: "11222333000182" }).find((i) => i.inciso === "XI");
    expect(item?.status).toBe("pendente");
    expect(item?.detalhe).toBe("CNPJ inválido");
  });

  it("conta pendências de uma emenda recém-cadastrada", () => {
    const r = resumirConformidade(
      verificarConformidade({ vereadorNome: "Ana", partidoNaEpoca: "PSD", objeto: "Reforma da escola municipal do Centro", valor: 1000, area: "EDUCACAO" }),
    );
    // I, IV, X (não exigível) e XVII (não se aplica) contam como atendidos; III agora pede a ação orçamentária
    expect(r.atendidos).toBe(4);
    expect(r.pendentes.map((p) => p.inciso)).toContain("II");
  });
});
