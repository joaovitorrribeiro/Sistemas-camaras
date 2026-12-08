/**
 * Preço por milhão de tokens em US$ (tabela da Anthropic de 11/2026; confira em
 * platform.claude.com antes de usar para faturar). Serve para estimar custo e cota.
 */
const PRECOS: Record<string, { entrada: number; saida: number; cacheLeitura: number; cacheEscrita: number }> = {
  "claude-sonnet-5-5": { entrada: 2, saida: 10, cacheLeitura: 0.1, cacheEscrita: 2.5 },
  "claude-haiku-5-5": { entrada: 0.1, saida: 0.5, cacheLeitura: 0.01, cacheEscrita: 0.125 },
  "claude-opus-5-5": { entrada: 4, saida: 20, cacheLeitura: 0.2, cacheEscrita: 5 },
};

export interface UsoTokens {
  entrada: number;
  saida: number;
  cacheLeitura: number;
  cacheEscrita: number;
}

export function custoEstimadoUsd(modelo: string, uso: UsoTokens): number {
  const p = PRECOS[modelo] ?? PRECOS["claude-sonnet-5-5"];
  return (
    (uso.entrada * p.entrada + uso.saida * p.saida + uso.cacheLeitura * p.cacheLeitura + uso.cacheEscrita * p.cacheEscrita) /
    1_000_000
  );
}
