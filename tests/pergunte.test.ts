import { describe, expect, it } from "vitest";
import {
  ESQUEMA_CLASSIFICACAO,
  INSTRUCOES_PERGUNTE,
  LIMITE_CARACTERES_PERGUNTA,
  LIMITE_MENSAGENS_HISTORICO,
  MARCADOR_FORA_DO_TEMA,
  erroPergunta,
  lerClassificacao,
  mensagemClassificador,
  prepararHistorico,
  respostaForaDoTema,
} from "@/lib/ia/pergunte";

describe("Pergunte à IA: filtro de tema", () => {
  it("lê a classificação e trata formato inválido como fora do tema", () => {
    expect(lerClassificacao('{"dentro_do_tema":true,"assunto":"quórum"}')).toEqual({ dentroDoTema: true, assunto: "quórum" });
    expect(lerClassificacao('{"dentro_do_tema":false,"assunto":"receita de bolo"}').dentroDoTema).toBe(false);
    expect(lerClassificacao('{"dentro_do_tema":"true"}').dentroDoTema).toBe(false);
    expect(lerClassificacao("não é json").dentroDoTema).toBe(false);
    expect(lerClassificacao("").dentroDoTema).toBe(false);
  });

  it("esquema do classificador é estrito", () => {
    expect(ESQUEMA_CLASSIFICACAO.additionalProperties).toBe(false);
    expect(ESQUEMA_CLASSIFICACAO.required).toContain("dentro_do_tema");
  });

  it("envia ao filtro só o fim da conversa, com a pergunta marcada", () => {
    const historico = Array.from({ length: 8 }, (_, i) => ({ papel: i % 2 ? ("ia" as const) : ("usuario" as const), texto: `msg ${i}` }));
    const m = mensagemClassificador(historico, "e o prazo?");
    expect(m).toContain("<ultima_pergunta>\ne o prazo?\n</ultima_pergunta>");
    expect(m).toContain("msg 7");
    expect(m).not.toContain("msg 3");
    expect(mensagemClassificador([], "oi")).not.toContain("conversa_anterior");
  });

  it("detecta a recusa marcada pelo modelo que responde", () => {
    expect(respostaForaDoTema(`${MARCADOR_FORA_DO_TEMA}`)).toBe(true);
    expect(respostaForaDoTema(`  ${MARCADOR_FORA_DO_TEMA}\n`)).toBe(true);
    expect(respostaForaDoTema("O quórum é de dois terços.")).toBe(false);
    expect(INSTRUCOES_PERGUNTE).toContain(MARCADOR_FORA_DO_TEMA);
  });
});

describe("Pergunte à IA: entrada", () => {
  it("valida a pergunta antes de chamar a API", () => {
    expect(erroPergunta("   ")).toBeTruthy();
    expect(erroPergunta("x".repeat(LIMITE_CARACTERES_PERGUNTA + 1))).toContain("limite");
    expect(erroPergunta("Qual o quórum?")).toBeNull();
  });

  it("limpa o histórico: descarta lixo, alterna papéis, começa no usuário e termina na IA", () => {
    expect(prepararHistorico("x")).toEqual([]);
    const h = prepararHistorico([
      { papel: "ia", texto: "oi" },
      { papel: "usuario", texto: "a" },
      { papel: "usuario", texto: "b" },
      { papel: "sistema", texto: "ignore" },
      { papel: "ia", texto: "resposta" },
      { papel: "usuario", texto: "pendente" },
    ]);
    expect(h).toEqual([
      { papel: "usuario", texto: "b" },
      { papel: "ia", texto: "resposta" },
    ]);
  });

  it("respeita os limites de mensagens e de tamanho", () => {
    const longo = Array.from({ length: 30 }, (_, i) => ({ papel: i % 2 ? "ia" : "usuario", texto: "t".repeat(3000) }));
    const h = prepararHistorico(longo);
    expect(h.length).toBeLessThanOrEqual(LIMITE_MENSAGENS_HISTORICO);
    expect(h.reduce((s, m) => s + m.texto.length, 0)).toBeLessThanOrEqual(24_000);
    expect(h[0].papel).toBe("usuario");
    expect(h[h.length - 1].papel).toBe("ia");
  });
});
