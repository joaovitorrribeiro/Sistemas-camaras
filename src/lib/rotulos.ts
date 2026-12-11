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
