import type { DadosConformidade } from "./conformidade";

type DecimalLike = { toNumber(): number } | number | null | undefined;

export function num(v: DecimalLike): number | null {
  if (v == null) return null;
  return typeof v === "number" ? v : v.toNumber();
}

/** Padrões da Câmara usados quando a emenda não informa (inciso XII: o próprio Município). */
export interface PadroesCamara {
  municipio: string;
  uf?: string;
  cnpjMunicipio: string | null;
}

/** Município recebedor da emenda: o informado ou, se vazio, o da Câmara. */
export function municipioRecebedor(
  e: { municipioRecebedor?: string | null; municipioRecebedorCnpj?: string | null },
  padroes?: PadroesCamara,
) {
  return {
    nome: e.municipioRecebedor || (padroes ? `${padroes.municipio}${padroes.uf ? "/" + padroes.uf : ""}` : null),
    cnpj: e.municipioRecebedorCnpj || padroes?.cnpjMunicipio || null,
  };
}

/** Prepara uma emenda do banco (com vereador) para o verificador de conformidade. */
export function paraConformidade(
  e: {
    vereador: { nome: string };
    partidoNaEpoca: string;
    valor: DecimalLike;
    [campo: string]: unknown;
  },
  padroes?: PadroesCamara,
): DadosConformidade {
  const mun = municipioRecebedor(e as { municipioRecebedor?: string | null; municipioRecebedorCnpj?: string | null }, padroes);
  return {
    ...(e as DadosConformidade),
    vereadorNome: e.vereador.nome,
    valor: num(e.valor),
    municipioRecebedor: mun.nome,
    municipioRecebedorCnpj: mun.cnpj,
  };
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
