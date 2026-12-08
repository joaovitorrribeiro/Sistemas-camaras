import { describe, expect, it } from "vitest";
import { avaliarCota, cotaDoPerfil, inicioDoMes, COTAS_PADRAO } from "@/lib/ia/cotas";
import { custoEstimadoUsd } from "@/lib/ia/precos";
import { blocoBaseDaCamara, mensagemPauta, mensagemProposicao, separarCorrecao, SEPARADOR_ALTERACOES } from "@/lib/ia/prompts";
import { MODELOS_PADRAO } from "@/lib/ia/modelos-padrao";

describe("cotas de uso da IA", () => {
  it("usa a cota padrão do perfil ou a personalizada da Câmara", () => {
    expect(cotaDoPerfil("VEREADOR")).toBe(COTAS_PADRAO.VEREADOR);
    expect(cotaDoPerfil("VEREADOR", { VEREADOR: 80 })).toBe(80);
    expect(cotaDoPerfil("ASSESSOR", { VEREADOR: 80 })).toBe(COTAS_PADRAO.ASSESSOR);
  });

  it("bloqueia ao atingir a cota do usuário ou o teto da Câmara", () => {
    expect(avaliarCota({ usadasUsuario: 10, cotaUsuario: 150, usadasCamara: 100, tetoCamara: 1000 }).permitido).toBe(true);
    expect(avaliarCota({ usadasUsuario: 150, cotaUsuario: 150, usadasCamara: 100, tetoCamara: 1000 }).permitido).toBe(false);
    const teto = avaliarCota({ usadasUsuario: 0, cotaUsuario: 150, usadasCamara: 1000, tetoCamara: 1000 });
    expect(teto.permitido).toBe(false);
    expect(teto.motivo).toContain("Câmara");
  });

  it("avisa em 70% e 90% do teto", () => {
    const base = { usadasUsuario: 0, cotaUsuario: 10 };
    expect(avaliarCota({ ...base, usadasCamara: 690, tetoCamara: 1000 }).alertaCamara).toBeNull();
    expect(avaliarCota({ ...base, usadasCamara: 700, tetoCamara: 1000 }).alertaCamara).toBe(70);
    expect(avaliarCota({ ...base, usadasCamara: 950, tetoCamara: 1000 }).alertaCamara).toBe(90);
  });

  it("mês começa à meia-noite de Brasília", () => {
    expect(inicioDoMes(new Date("2026-12-01T02:00:00Z")).toISOString()).toBe("2026-11-01T03:00:00.000Z");
    expect(inicioDoMes(new Date("2026-12-08T15:00:00Z")).toISOString()).toBe("2026-12-01T03:00:00.000Z");
  });
});

describe("custo estimado", () => {
  it("calcula pelo preço por milhão de tokens", () => {
    // 10 mil de entrada + 1.500 de saída no Sonnet 5.5 = 0,02 + 0,015
    expect(custoEstimadoUsd("claude-sonnet-5-5", { entrada: 10_000, saida: 1_500, cacheLeitura: 0, cacheEscrita: 0 })).toBeCloseTo(0.035);
    expect(custoEstimadoUsd("claude-haiku-5-5", { entrada: 1_000_000, saida: 0, cacheLeitura: 0, cacheEscrita: 0 })).toBeCloseTo(0.1);
  });
});

describe("prompts", () => {
  const modelo = MODELOS_PADRAO.INDICACAO;

  it("base da Câmara traz os documentos e avisa quando não há nenhum", () => {
    const camara = { nome: "Câmara Municipal de Teste", municipio: "Teste", uf: "MG" };
    expect(blocoBaseDaCamara(camara, [])).toContain("ainda não cadastrou");
    const comDoc = blocoBaseDaCamara(camara, [{ tipo: "REGIMENTO_INTERNO", titulo: 'Regimento "novo"', conteudo: "Art. 1º ..." }]);
    expect(comDoc).toContain('<documento tipo="Regimento Interno" titulo="Regimento \'novo\'">');
    expect(comDoc).toContain("Art. 1º ...");
  });

  it("redigir leva o modelo oficial e a ideia", () => {
    const m = mensagemProposicao({ acao: "REDIGIR", tipo: "INDICACAO", modelo, autor: "Ana", texto: "", ideia: "trocar lâmpadas" });
    expect(m).toContain("<modelo_oficial");
    expect(m).toContain("trocar lâmpadas");
    expect(m).not.toContain("<texto_atual>");
  });

  it("corrigir pede o separador e é separado de volta", () => {
    const m = mensagemProposicao({ acao: "CORRIGIR", tipo: "INDICACAO", modelo, autor: "Ana", texto: "texto com erro" });
    expect(m).toContain(SEPARADOR_ALTERACOES);
    const r = separarCorrecao(`Texto certo.\n${SEPARADOR_ALTERACOES}\n- Corrigida a concordância.`);
    expect(r).toEqual({ texto: "Texto certo.", alteracoes: "- Corrigida a concordância." });
    expect(separarCorrecao("Só texto")).toEqual({ texto: "Só texto", alteracoes: "" });
  });

  it("pauta lista as proposições numeradas", () => {
    const m = mensagemPauta({
      sessao: "Reunião Ordinária",
      data: "10 de dezembro de 2026",
      proposicoes: [{ identificacao: "Indicação nº 1/2026", autor: "Ana", ementa: "Indica algo.", tipo: "INDICACAO" }],
    });
    expect(m).toContain("1. Indicação nº 1/2026 | Autor: Ana");
  });
});
