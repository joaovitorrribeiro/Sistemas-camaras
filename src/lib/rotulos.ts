// Rótulos em português para as listas fechadas do banco.

export const AREAS = {
  SAUDE: "Saúde",
  EDUCACAO: "Educação",
  ASSISTENCIA_SOCIAL: "Assistência social",
  INFRAESTRUTURA: "Infraestrutura e obras",
  ESPORTE_LAZER: "Esporte e lazer",
  CULTURA: "Cultura",
  AGRICULTURA: "Agricultura",
  MEIO_AMBIENTE: "Meio ambiente",
  SEGURANCA: "Segurança",
  OUTRA: "Outra",
} as const;
export type AreaChave = keyof typeof AREAS;

export const GNDS = {
  GND3_OUTRAS_DESPESAS_CORRENTES: "3 - Outras despesas correntes",
  GND4_INVESTIMENTOS: "4 - Investimentos",
  GND5_INVERSOES_FINANCEIRAS: "5 - Inversões financeiras",
} as const;
export type GndChave = keyof typeof GNDS;

export const ANUENCIAS_SUS = {
  NAO_SE_APLICA: "Não se aplica",
  PENDENTE: "Pendente",
  CONCEDIDA: "Concedida",
} as const;
export type AnuenciaSusChave = keyof typeof ANUENCIAS_SUS;

export const SITUACOES = {
  RASCUNHO: "Rascunho",
  PROPOSTA: "Proposta",
  APROVADA: "Aprovada",
  EM_EXECUCAO: "Em execução",
  CONCLUIDA: "Concluída",
  IMPEDIDA: "Impedimento técnico",
  REJEITADA: "Rejeitada",
} as const;
export type SituacaoChave = keyof typeof SITUACOES;

/** Situações que aparecem no painel público (a emenda vai ao ar quando é aprovada na LOA). */
export const SITUACOES_PUBLICAS: SituacaoChave[] = ["APROVADA", "EM_EXECUCAO", "CONCLUIDA", "IMPEDIDA"];

export const PERFIS = {
  ADMIN: "Administrador",
  SECRETARIA: "Secretaria legislativa",
  JURIDICO: "Jurídico",
  VEREADOR: "Vereador",
  ASSESSOR: "Assessor",
} as const;
export type PerfilChave = keyof typeof PERFIS;

export function formatarReais(valor: number | null | undefined): string {
  if (valor == null) return "—";
  return valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatarData(data: Date | null | undefined): string {
  if (!data) return "—";
  return data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export function formatarDataHora(data: Date | null | undefined): string {
  if (!data) return "—";
  return data.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });
}

export const TIPOS_PROPOSICAO = {
  INDICACAO: "Indicação",
  REQUERIMENTO: "Requerimento",
  MOCAO: "Moção",
  PROJETO_LEI: "Projeto de Lei",
  PROJETO_RESOLUCAO: "Projeto de Resolução",
  PROJETO_DECRETO_LEGISLATIVO: "Projeto de Decreto Legislativo",
} as const;
/** Tipos que o sistema já traz, com modelo padrão. */
export type TipoPadraoChave = keyof typeof TIPOS_PROPOSICAO;
/** "OUTRO" é um tipo criado pela própria Câmara; o nome vem do modelo (ex.: "Ofício", "Parecer jurídico"). */
export type TipoProposicaoChave = TipoPadraoChave | "OUTRO";

/** Nome do tipo para mostrar: o do sistema, ou o nome dado pela Câmara. */
export function nomeDoTipo(tipo: TipoProposicaoChave, nomeTipo?: string | null): string {
  if (tipo === "OUTRO") return nomeTipo?.trim() || "Outro documento";
  return TIPOS_PROPOSICAO[tipo];
}

/** Valor do campo "Tipo" nos formulários: "INDICACAO" ou "OUTRO:Ofício". */
export function valorDoTipo(tipo: TipoProposicaoChave, nomeTipo?: string | null): string {
  return tipo === "OUTRO" ? `OUTRO:${nomeTipo ?? ""}` : tipo;
}

export function lerValorDoTipo(valor: string): { tipo: TipoProposicaoChave; nomeTipo: string } | null {
  if (valor.startsWith("OUTRO:")) {
    const nomeTipo = valor.slice(6).trim();
    return nomeTipo ? { tipo: "OUTRO", nomeTipo } : null;
  }
  return valor in TIPOS_PROPOSICAO ? { tipo: valor as TipoPadraoChave, nomeTipo: "" } : null;
}

export const SITUACOES_PROPOSICAO = {
  RASCUNHO: "Rascunho",
  PROTOCOLADA: "Protocolada",
  EM_PAUTA: "Em pauta",
  APROVADA: "Aprovada",
  REJEITADA: "Rejeitada",
  ARQUIVADA: "Arquivada",
} as const;
export type SituacaoProposicaoChave = keyof typeof SITUACOES_PROPOSICAO;

export const TIPOS_DOCUMENTO_REFERENCIA = {
  REGIMENTO_INTERNO: "Regimento Interno",
  LEI_ORGANICA: "Lei Orgânica",
  LEI_MUNICIPAL: "Lei municipal",
  RESOLUCAO: "Resolução",
  OUTRO: "Outro",
} as const;
export type TipoDocumentoReferenciaChave = keyof typeof TIPOS_DOCUMENTO_REFERENCIA;

/** Número de exibição: "Indicação nº 12/2026". */
export function identificacaoProposicao(p: { tipo: TipoProposicaoChave; nomeTipo?: string | null; numero: number | null; ano: number }) {
  const nome = nomeDoTipo(p.tipo, p.nomeTipo);
  return p.numero ? `${nome} nº ${p.numero}/${p.ano}` : `${nome} (rascunho)`;
}

// ----- Emendas: campos do PNTP 2026 e da IN TCE-MG 05/2025 -----

export const TIPOS_EMENDA = {
  INDIVIDUAL: "Individual",
  BANCADA: "De bancada",
  COMISSAO: "De comissão",
  COLETIVA: "Coletiva",
} as const;
export type TipoEmendaChave = keyof typeof TIPOS_EMENDA;

export const ORIGENS_EMENDA = {
  MUNICIPAL: "Municipal",
  ESTADUAL: "Estadual",
  FEDERAL: "Federal",
} as const;
export type OrigemEmendaChave = keyof typeof ORIGENS_EMENDA;

export const FORMAS_REPASSE = {
  APLICACAO_DIRETA: "Aplicação direta",
  TRANSFERENCIA_ESPECIAL: "Transferência especial",
  FUNDO_A_FUNDO: "Fundo a fundo",
  CONVENIO: "Convênio",
  TERMO_FOMENTO: "Termo de fomento",
  TERMO_COLABORACAO: "Termo de colaboração",
  OUTRA: "Outra",
} as const;
export type FormaRepasseChave = keyof typeof FORMAS_REPASSE;

export const NATUREZAS_JURIDICAS = {
  ADMINISTRACAO_PUBLICA: "Administração pública",
  OSC: "Organização da sociedade civil",
  CONSORCIO_PUBLICO: "Consórcio público",
  PJ_PRIVADA: "Pessoa jurídica de direito privado",
  OUTRA: "Outra",
} as const;
export type NaturezaJuridicaChave = keyof typeof NATUREZAS_JURIDICAS;

export const ATOS_APROVACAO = {
  LOA: "Lei Orçamentária Anual (LOA)",
  CREDITO_ADICIONAL: "Crédito adicional",
} as const;
export type AtoAprovacaoChave = keyof typeof ATOS_APROVACAO;

/** Funções de governo (Portaria MOG nº 42/1999). */
export const FUNCOES_GOVERNO = {
  "01": "Legislativa",
  "02": "Judiciária",
  "03": "Essencial à Justiça",
  "04": "Administração",
  "05": "Defesa Nacional",
  "06": "Segurança Pública",
  "07": "Relações Exteriores",
  "08": "Assistência Social",
  "09": "Previdência Social",
  "10": "Saúde",
  "11": "Trabalho",
  "12": "Educação",
  "13": "Cultura",
  "14": "Direitos da Cidadania",
  "15": "Urbanismo",
  "16": "Habitação",
  "17": "Saneamento",
  "18": "Gestão Ambiental",
  "19": "Ciência e Tecnologia",
  "20": "Agricultura",
  "21": "Organização Agrária",
  "22": "Indústria",
  "23": "Comércio e Serviços",
  "24": "Comunicações",
  "25": "Energia",
  "26": "Transporte",
  "27": "Desporto e Lazer",
  "28": "Encargos Especiais",
} as const;
export type FuncaoGovernoChave = keyof typeof FUNCOES_GOVERNO;

/** Função de governo sugerida para cada área interna (usada quando a função não foi escolhida). */
export const FUNCAO_DA_AREA: Record<AreaChave, FuncaoGovernoChave | null> = {
  SAUDE: "10",
  EDUCACAO: "12",
  ASSISTENCIA_SOCIAL: "08",
  INFRAESTRUTURA: "15",
  ESPORTE_LAZER: "27",
  CULTURA: "13",
  AGRICULTURA: "20",
  MEIO_AMBIENTE: "18",
  SEGURANCA: "06",
  OUTRA: null,
};

/** Função de governo da emenda: a escolhida, ou a sugerida pela área. Ex.: "10 - Saúde". */
export function funcaoDaEmenda(e: { funcaoGoverno?: string | null; area: AreaChave }): string {
  const cod = (e.funcaoGoverno && e.funcaoGoverno in FUNCOES_GOVERNO ? e.funcaoGoverno : FUNCAO_DA_AREA[e.area]) as FuncaoGovernoChave | null;
  return cod ? `${cod} - ${FUNCOES_GOVERNO[cod]}` : "Não informada";
}
