import type { TipoProposicaoChave } from "../rotulos";

/**
 * Modelos iniciais usados quando a Câmara ainda não cadastrou os seus.
 * Na implantação, eles são trocados pelos modelos oficiais do cliente.
 */
export const MODELOS_PADRAO: Record<TipoProposicaoChave, { estrutura: string; instrucoes: string }> = {
  INDICACAO: {
    estrutura: `INDICAÇÃO Nº ___/[ANO]

Senhor Presidente,

O Vereador que esta subscreve, na forma regimental, INDICA ao Excelentíssimo Senhor Prefeito Municipal que determine ao setor competente [PROVIDÊNCIA SOLICITADA], em [LOCAL].

JUSTIFICATIVA

[Motivos da indicação: situação atual, quem é afetado e o benefício esperado.]

Sala das Sessões, [DATA].

[NOME DO VEREADOR]
Vereador(a)`,
    instrucoes: "Indicação sugere medida ao Executivo; não cria obrigação. Linguagem respeitosa e objetiva.",
  },
  REQUERIMENTO: {
    estrutura: `REQUERIMENTO Nº ___/[ANO]

Senhor Presidente,

O Vereador que esta subscreve, na forma regimental, REQUER, após ouvido o Plenário, que seja oficiado ao [DESTINATÁRIO] solicitando [INFORMAÇÕES OU PROVIDÊNCIAS], no prazo legal.

JUSTIFICATIVA

[Fundamentação do pedido.]

Sala das Sessões, [DATA].

[NOME DO VEREADOR]
Vereador(a)`,
    instrucoes: "Pedidos de informação ao Executivo devem ser específicos e numerados quando houver mais de um item.",
  },
  MOCAO: {
    estrutura: `MOÇÃO DE [APLAUSO / CONGRATULAÇÕES / PESAR / REPÚDIO] Nº ___/[ANO]

Senhor Presidente,

O Vereador que esta subscreve, na forma regimental, requer que seja consignada nos anais desta Casa MOÇÃO DE [TIPO] a [HOMENAGEADO], pelos seguintes motivos:

[Motivos.]

Requer, ainda, que seja dada ciência desta moção a [DESTINATÁRIO].

Sala das Sessões, [DATA].

[NOME DO VEREADOR]
Vereador(a)`,
    instrucoes: "Tom solene. Moção de pesar com respeito à família; de repúdio sem ofensas pessoais.",
  },
  PROJETO_LEI: {
    estrutura: `PROJETO DE LEI Nº ___/[ANO]

[EMENTA: síntese do objeto, em uma frase.]

A CÂMARA MUNICIPAL DE [MUNICÍPIO] aprova:

Art. 1º [Objeto da lei.]

Art. 2º [Disposições.]

Art. [N]º Esta Lei entra em vigor na data de sua publicação.

Sala das Sessões, [DATA].

[NOME DO VEREADOR]
Vereador(a)

JUSTIFICATIVA

[Motivos, interesse público e, quando houver, impacto orçamentário.]`,
    instrucoes:
      "Seguir a LC 95/1998: artigos numerados (ordinal até o 9º), parágrafos, incisos em romanos, alíneas em letras. Vigência no último artigo. Atenção a vício de iniciativa: matérias de iniciativa privativa do Prefeito.",
  },
  PROJETO_RESOLUCAO: {
    estrutura: `PROJETO DE RESOLUÇÃO Nº ___/[ANO]

[EMENTA]

A CÂMARA MUNICIPAL DE [MUNICÍPIO] aprova e eu, Presidente, promulgo a seguinte Resolução:

Art. 1º [Objeto.]

Art. [N]º Esta Resolução entra em vigor na data de sua publicação.

Sala das Sessões, [DATA].`,
    instrucoes: "Resolução trata de matéria interna da Câmara (economia interna, Regimento).",
  },
  PROJETO_DECRETO_LEGISLATIVO: {
    estrutura: `PROJETO DE DECRETO LEGISLATIVO Nº ___/[ANO]

[EMENTA]

A CÂMARA MUNICIPAL DE [MUNICÍPIO] aprova e eu, Presidente, promulgo o seguinte Decreto Legislativo:

Art. 1º [Objeto.]

Art. [N]º Este Decreto Legislativo entra em vigor na data de sua publicação.

Sala das Sessões, [DATA].`,
    instrucoes: "Decreto legislativo trata de matéria de competência exclusiva da Câmara com efeitos externos (ex.: título de cidadania, julgamento de contas).",
  },
};
