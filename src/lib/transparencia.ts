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
