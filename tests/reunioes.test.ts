import { describe, expect, it } from "vitest";
import {
  ESQUEMA_ATA,
  ataDemonstracao,
  codigoDoMeet,
  custoRoboUsd,
  custoTranscricaoUsd,
  formatarDuracao,
  lerResultadoAta,
  linkDeReuniaoValido,
  mensagemAta,
  montarTranscricao,
  tipoMimeAceito,
  transcricaoSimulada,
} from "@/lib/reunioes/comum";
import { podeGerenciarReunioes, podeVerReunioes } from "@/lib/permissoes";

const VEREADORES = ["Ana Paula Ferreira", "Carlos Henrique Souza", "Daniela Rocha", "Eduardo Lima", "Fernanda Alves"];

describe("Reuniões: utilidades", () => {
  it("formata a duração", () => {
    expect(formatarDuracao(0)).toBe("00:00");
    expect(formatarDuracao(65)).toBe("01:05");
    expect(formatarDuracao(2 * 3600 + 5 * 60 + 9)).toBe("2:05:09");
  });

  it("calcula o custo da transcrição e do robô", () => {
    expect(custoTranscricaoUsd(2 * 3600, 0.006)).toBeCloseTo(0.72);
    expect(custoRoboUsd(90 * 60, 0.65)).toBeCloseTo(0.975);
  });

  it("lê o código do Meet do link ou do código puro", () => {
    expect(codigoDoMeet("https://meet.google.com/abc-defg-hij?authuser=0")).toBe("abc-defg-hij");
    expect(codigoDoMeet(" ABC-DEFG-HIJ ")).toBe("abc-defg-hij");
    expect(codigoDoMeet("https://zoom.us/j/123")).toBeNull();
  });

  it("aceita só links de plataformas de reunião", () => {
    expect(linkDeReuniaoValido("https://meet.google.com/abc-defg-hij")).toBe(true);
    expect(linkDeReuniaoValido("https://us02web.zoom.us/j/123")).toBe(true);
    expect(linkDeReuniaoValido("http://meet.google.com/abc-defg-hij")).toBe(false);
    expect(linkDeReuniaoValido("https://exemplo.com/meet.google.com")).toBe(false);
  });

  it("reconhece áudio e vídeo pelo tipo ou pela extensão", () => {
    expect(tipoMimeAceito("audio/webm")).toBe(true);
    expect(tipoMimeAceito("", "gravacao.m4a")).toBe(true);
    expect(tipoMimeAceito("application/pdf", "ata.pdf")).toBe(false);
  });

  it("junta as partes com o tempo contado desde o início da reunião", () => {
    const t = montarTranscricao([
      { deslocamento: 0, segmentos: [{ inicio: 5, texto: " Boa noite. " }] },
      { deslocamento: 600, segmentos: [{ inicio: 30, texto: "Em votação.", falante: "Ana" }, { inicio: 40, texto: "  " }] },
    ]);
    expect(t).toBe("[00:05] Boa noite.\n[10:30] Ana: Em votação.");
  });

  it("a transcrição simulada usa os vereadores da Câmara", () => {
    const s = transcricaoSimulada({ vereadores: VEREADORES, duracaoSegundos: 1300 });
    expect(s.length).toBeGreaterThan(5);
    expect(s.map((x) => x.texto).join(" ")).toContain("Fernanda Alves");
    expect(s[1].inicio).toBe(100);
  });
});

describe("Reuniões: ata", () => {
  it("o esquema exige todos os campos e não aceita campos extras", () => {
    expect(ESQUEMA_ATA.required).toEqual(["ata", "presencas", "votacoes", "encaminhamentos", "pautaProxima", "pendencias"]);
    expect(ESQUEMA_ATA.additionalProperties).toBe(false);
  });

  it("lê a resposta da IA e descarta itens inválidos", () => {
    const r = lerResultadoAta(
      JSON.stringify({
        ata: " ATA DA REUNIÃO ",
        presencas: [{ nome: "Ana", situacao: "presente" }, { nome: "", situacao: "ausente" }, { nome: "Igor", situacao: "x" }],
        votacoes: [{ materia: "PL 12/2026", resultado: "Aprovado", votos: "9 a 1" }],
        encaminhamentos: "não é lista",
        pautaProxima: ["PL 15/2026", ""],
        pendencias: [{ descricao: "Enviar ofício", responsavel: "Secretaria", prazo: "sexta" }],
      }),
    );
    expect(r?.ata).toBe("ATA DA REUNIÃO");
    expect(r?.presencas).toEqual([{ nome: "Ana", situacao: "presente" }, { nome: "Igor", situacao: "presente" }]);
    expect(r?.encaminhamentos).toEqual([]);
    expect(r?.pautaProxima).toEqual(["PL 15/2026"]);
    expect(r?.pendencias[0].concluida).toBe(false);
  });

  it("sem texto de ata ou JSON quebrado, devolve null", () => {
    expect(lerResultadoAta("{")).toBeNull();
    expect(lerResultadoAta(JSON.stringify({ ata: "" }))).toBeNull();
  });

  it("a mensagem leva modelo, vereadores, regras e transcrição", () => {
    const m = mensagemAta({
      titulo: "32ª Reunião",
      tipo: "ORDINARIA",
      data: new Date("2026-12-07T22:00:00Z"),
      vereadores: VEREADORES,
      modelo: "MODELO X",
      instrucoes: "Falas curtas",
      transcricao: "[00:01] Boa noite",
    });
    expect(m).toContain("<modelo_de_ata>\nMODELO X");
    expect(m).toContain("<regras_de_redacao>\nFalas curtas");
    expect(m).toContain("Daniela Rocha");
    expect(m).toContain("19:00");
  });

  it("a ata de demonstração traz todas as listas", () => {
    const a = ataDemonstracao({ camara: { nome: "Câmara Municipal de Vale Verde", municipio: "Vale Verde" }, titulo: "Reunião ordinária", data: new Date(), vereadores: VEREADORES });
    expect(a.presencas).toHaveLength(5);
    expect(a.presencas.filter((p) => p.situacao !== "presente")).toHaveLength(1);
    expect(a.votacoes.length).toBeGreaterThan(0);
    expect(a.pautaProxima.length).toBeGreaterThan(0);
    expect(a.pendencias.length).toBeGreaterThan(0);
  });
});

describe("Reuniões: permissões", () => {
  it("secretaria e admin gerenciam; jurídico e gabinete só consultam (padrão)", () => {
    expect(podeGerenciarReunioes({ perfil: "SECRETARIA", vereadorId: null })).toBe(true);
    expect(podeGerenciarReunioes({ perfil: "JURIDICO", vereadorId: null })).toBe(false);
    expect(podeVerReunioes({ perfil: "JURIDICO", vereadorId: null })).toBe(true);
    expect(podeVerReunioes({ perfil: "VEREADOR", vereadorId: "v1" })).toBe(true);
    expect(podeGerenciarReunioes({ perfil: "VEREADOR", vereadorId: "v1" })).toBe(false);
  });
});

describe("Reuniões: ata de demonstração com pauta", () => {
  it("vota as proposições da pauta e o ciclo reconhece os resultados", async () => {
    const { sugerirResultado } = await import("@/lib/pauta-ciclo");
    const pauta = [
      { identificacao: "Indicação nº 3/2026", ementa: "Iluminação" },
      { identificacao: "Projeto de Lei nº 4/2026", ementa: "Feira" },
      { identificacao: "Requerimento nº 5/2026", ementa: "Ofício" },
    ];
    const a = ataDemonstracao({ camara: { nome: "Câmara", municipio: "X" }, titulo: "R", data: new Date(), vereadores: VEREADORES, pauta });
    expect(a.ata).toContain("Projeto de Lei nº 4/2026");
    expect(pauta.map((p) => sugerirResultado(p.identificacao, a).resultado)).toEqual(["APROVADA", "REJEITADA", "ADIADA"]);
  });
});
