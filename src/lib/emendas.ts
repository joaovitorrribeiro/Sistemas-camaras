import type { DadosConformidade } from "./conformidade";

type DecimalLike = { toNumber(): number } | number | null | undefined;

export function num(v: DecimalLike): number | null {
  if (v == null) return null;
  return typeof v === "number" ? v : v.toNumber();
}

/** Prepara uma emenda do banco (com vereador) para o verificador de conformidade. */
export function paraConformidade(e: {
  vereador: { nome: string };
  partidoNaEpoca: string;
  valor: DecimalLike;
  [campo: string]: unknown;
}): DadosConformidade {
  return { ...(e as DadosConformidade), vereadorNome: e.vereador.nome, valor: num(e.valor) };
}

/** Próximo código da emenda no exercício: EMD-2026-0001. */
export function montarCodigo(exercicio: number, sequencial: number) {
  return `EMD-${exercicio}-${String(sequencial).padStart(4, "0")}`;
}

/** Número da emenda dentro do código: EMD-2026-0007 → 7. */
export function sequencialDoCodigo(codigo: string): number | null {
  const m = /-(\d+)$/.exec(codigo);
  return m ? Number(m[1]) : null;
}

/** Maior número de emenda já usado entre os códigos de um exercício. */
export function maiorSequencial(codigos: string[]): number | null {
  const nums = codigos.map(sequencialDoCodigo).filter((n): n is number => n != null);
  return nums.length ? Math.max(...nums) : null;
}
