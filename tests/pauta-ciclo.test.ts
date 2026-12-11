import { describe, expect, it } from "vitest";
import { citaProposicao, lerResultado, partesDaIdentificacao, situacaoDepois, sugerirResultado } from "@/lib/pauta-ciclo";

describe("Ciclo da pauta", () => {
  it("separa tipo, número e ano", () => {
    expect(partesDaIdentificacao("Projeto de Lei nº 12/2026")).toEqual({ tipo: "projeto de lei", numero: 12, ano: 2026 });
    expect(partesDaIdentificacao("Indicação nº 7/2026")).toEqual({ tipo: "indicacao", numero: 7, ano: 2026 });
  });

  it("reconhece a proposição citada na ata, por extenso ou sigla", () => {
    expect(citaProposicao("Projeto de Lei nº 12/2026 (Semana das Enchentes), 1º turno", "Projeto de Lei nº 12/2026")).toBe(true);
    expect(citaProposicao("PL 12/2026", "Projeto de Lei nº 12/2026")).toBe(true);
    expect(citaProposicao("Projeto de Lei número 12 de 2026", "Projeto de Lei nº 12/2026")).toBe(true);
    expect(citaProposicao("Projeto de Lei nº 112/2026", "Projeto de Lei nº 12/2026")).toBe(false);
    expect(citaProposicao("Requerimento nº 12/2026", "Projeto de Lei nº 12/2026")).toBe(false);
    expect(citaProposicao("Projeto de Lei Complementar nº 12/2026", "Projeto de Lei nº 12/2026")).toBe(false);
  });

  it("lê o resultado escrito na ata", () => {
    expect(lerResultado("Aprovado por unanimidade")).toBe("APROVADA");
    expect(lerResultado("Rejeitado")).toBe("REJEITADA");
    expect(lerResultado("Não aprovado")).toBe("REJEITADA");
    expect(lerResultado("Adiado a pedido da Comissão")).toBe("ADIADA");
    expect(lerResultado("Retirado de pauta")).toBe("ADIADA");
    expect(lerResultado("Aprovado", "Projeto de Lei nº 12/2026, 1º turno")).toBe("ADIADA");
    expect(lerResultado("Aprovado em 2º turno", "PL 12/2026")).toBe("APROVADA");
    expect(lerResultado("Lido")).toBeNull();
  });

  it("sugere pelo registro da votação ou pela pauta da próxima reunião", () => {
    const ata = {
      votacoes: [
        { materia: "Requerimento nº 30/2026", resultado: "Aprovado", votos: "Unanimidade" },
        { materia: "Projeto de Lei nº 12/2026, 1º turno", resultado: "Aprovado", votos: "9 a 1" },
      ],
      pautaProxima: ["Projeto de Lei nº 15/2026, adiado a pedido da Comissão de Justiça"],
    };
    expect(sugerirResultado("Requerimento nº 30/2026", ata).resultado).toBe("APROVADA");
    const pl12 = sugerirResultado("Projeto de Lei nº 12/2026", ata);
    expect(pl12.resultado).toBe("ADIADA");
    expect(pl12.evidencia).toContain("2º turno");
    expect(sugerirResultado("Projeto de Lei nº 15/2026", ata).resultado).toBe("ADIADA");
    expect(sugerirResultado("Moção nº 3/2026", ata)).toEqual({ resultado: null, evidencia: "A ata não registra votação desta proposição." });
  });

  it("adiada volta para protocolada", () => {
    expect(situacaoDepois("ADIADA")).toBe("PROTOCOLADA");
    expect(situacaoDepois("APROVADA")).toBe("APROVADA");
  });
});
