import { AREAS, type AreaChave } from "./rotulos";

export interface EmendaPublica {
  codigo: string;
  vereador: string;
  partido: string;
  area: AreaChave;
  regiao: string | null;
  valor: number;
  empenhado: number;
  liquidado: number;
  pago: number;
}

export interface Agrupamento {
  nome: string;
  aprovado: number;
  pago: number;
  quantidade: number;
}

export interface ResumoTransparencia {
  quantidade: number;
  aprovado: number;
  empenhado: number;
  liquidado: number;
  pago: number;
  percentualPago: number;
  porVereador: Agrupamento[];
  porArea: Agrupamento[];
  porRegiao: Agrupamento[];
}

function agrupar(emendas: EmendaPublica[], chave: (e: EmendaPublica) => string): Agrupamento[] {
  const mapa = new Map<string, Agrupamento>();
  for (const e of emendas) {
    const nome = chave(e);
    const g = mapa.get(nome) ?? { nome, aprovado: 0, pago: 0, quantidade: 0 };
    g.aprovado += e.valor;
    g.pago += e.pago;
    g.quantidade += 1;
    mapa.set(nome, g);
  }
  return [...mapa.values()].sort((a, b) => b.aprovado - a.aprovado);
}

export function resumirTransparencia(emendas: EmendaPublica[]): ResumoTransparencia {
  const soma = (f: (e: EmendaPublica) => number) => emendas.reduce((s, e) => s + f(e), 0);
  const aprovado = soma((e) => e.valor);
  const pago = soma((e) => e.pago);
  return {
    quantidade: emendas.length,
    aprovado,
    empenhado: soma((e) => e.empenhado),
    liquidado: soma((e) => e.liquidado),
    pago,
    percentualPago: aprovado > 0 ? Math.round((pago / aprovado) * 100) : 0,
    porVereador: agrupar(emendas, (e) => `${e.vereador} (${e.partido})`),
    porArea: agrupar(emendas, (e) => AREAS[e.area]),
    porRegiao: agrupar(emendas, (e) => e.regiao?.trim() || "Não informada"),
  };
}

// ----- Painel público no padrão do PNTP 2026 -----

/**
 * Exercícios listados no painel: os que têm emendas e, com a série histórica ligada, sempre o ano atual
 * e os `anosHistorico` anteriores (PNTP: 3 anos), para que um ano sem emendas mostre a declaração.
 */
export function exerciciosDoPainel(comEmendas: number[], anoAtual: number, anosHistorico: number): number[] {
  const anos = new Set(comEmendas);
  if (anosHistorico > 0) for (let a = anoAtual - anosHistorico; a <= anoAtual; a++) anos.add(a);
  return [...anos].sort((a, b) => b - a);
}

/** Exercício aberto por padrão: o pedido (se listado), senão o mais recente com emendas, senão o mais recente. */
export function exercicioEscolhido(pedido: string | undefined, listados: number[], comEmendas: number[]): number | undefined {
  const n = Number(pedido);
  if (pedido && listados.includes(n)) return n;
  return comEmendas.length ? Math.max(...comEmendas) : listados[0];
}

export interface FiltrosPainel {
  autor?: string; // id do vereador
  tipo?: string;
  objeto?: string;
}

/** Lê os filtros da URL (só valores de texto, aparados). */
export function lerFiltros(sp: Record<string, string | string[] | undefined>): FiltrosPainel {
  const t = (k: string) => {
    const v = sp[k];
    return typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : undefined;
  };
  return { autor: t("autor"), tipo: t("tipo"), objeto: t("objeto") };
}

/** Query string dos filtros, para os links de download e de detalhe. */
export function queryDosFiltros(exercicio: number | undefined, f: FiltrosPainel): string {
  const p = new URLSearchParams();
  if (exercicio) p.set("exercicio", String(exercicio));
  if (f.autor) p.set("autor", f.autor);
  if (f.tipo) p.set("tipo", f.tipo);
  if (f.objeto) p.set("objeto", f.objeto);
  return p.toString();
}

/** Declarações explícitas de "não houve" (PNTP 17.2 e 17.3). */
export function declaracaoSemEmendas(camara: string, exercicio: number) {
  return `A ${camara} declara que não houve emendas parlamentares impositivas aprovadas para o exercício de ${exercicio}.`;
}

export function declaracaoSemExecucao(camara: string, exercicio: number) {
  return `A ${camara} declara que, no exercício de ${exercicio}, não houve execução orçamentária e financeira de emendas parlamentares (nenhum valor empenhado até a última atualização).`;
}
