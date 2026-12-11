import { lerValorReais } from "./validacao-emenda";
import { AREAS, SITUACOES, TIPOS_EMENDA, type AreaChave, type SituacaoChave, type TipoEmendaChave } from "./rotulos";
import type { Celula } from "./execucao";

/**
 * Importação de emendas de anos anteriores (série histórica de 3 anos do PNTP).
 * Uma linha por emenda; o autor é casado pelo nome com os vereadores da Câmara.
 */

export interface LinhaHistorico {
  linha: number;
  exercicio: number;
  autor: string;
  partido: string | null;
  objeto: string;
  valor: number;
  numeroLoa: string | null;
  tipo: TipoEmendaChave;
  area: AreaChave;
  situacao: SituacaoChave;
  beneficiario: string | null;
  empenhado: number | null;
  liquidado: number | null;
  pago: number | null;
  erro?: string;
}

export const COLUNAS_HISTORICO = [
  "exercicio", "autor", "partido", "numero_emenda", "objeto", "valor", "tipo", "area", "situacao", "beneficiario", "empenhado", "liquidado", "pago",
];

export const normalizar = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const chave = (s: string) => normalizar(s).replace(/ /g, "_");

function coluna(cab: string): string | null {
  const c = chave(cab).replace(/^valor_/, "");
  const mapa: Record<string, string> = {
    exercicio: "exercicio", ano: "exercicio", loa: "exercicio",
    autor: "autor", vereador: "autor", parlamentar: "autor",
    partido: "partido",
    numero_emenda: "numeroLoa", numero: "numeroLoa", n_emenda: "numeroLoa", numero_loa: "numeroLoa", emenda: "numeroLoa",
    objeto: "objeto", descricao: "objeto", finalidade: "objeto",
    valor: "valor", previsto: "valor", aprovado: "valor",
    tipo: "tipo", area: "area", situacao: "situacao",
    beneficiario: "beneficiario", recebedor: "beneficiario",
    empenhado: "empenhado", liquidado: "liquidado", pago: "pago",
  };
  return mapa[c] ?? null;
}

/** Acha a chave de uma lista fechada pelo rótulo ou pela própria chave ("Saúde", "saude", "SAUDE"). */
function daLista<T extends string>(lista: Record<T, string>, valor: string, padrao: T): T | null {
  if (!valor.trim()) return padrao;
  const v = normalizar(valor);
  for (const [k, rot] of Object.entries(lista) as [T, string][]) {
    if (normalizar(k) === v || normalizar(rot) === v || normalizar(rot).startsWith(v)) return k;
  }
  return null;
}

function numero(c: Celula): number | null | "invalido" {
  if (c == null || String(c).trim() === "" || String(c).trim() === "-") return null;
  if (typeof c === "number") return c;
  const n = lerValorReais(String(c));
  return Number.isFinite(n) ? n : "invalido";
}

export function interpretarHistorico(linhas: Celula[][], anoAtual: number): { linhas: LinhaHistorico[]; erro?: string } {
  const iCab = linhas.findIndex((l) => l.filter((c) => c != null && coluna(String(c))).length >= 3);
  if (iCab < 0) return { linhas: [], erro: `Não encontrei os cabeçalhos. Use o modelo: ${COLUNAS_HISTORICO.join(", ")}.` };
  const mapa = new Map<number, string>();
  linhas[iCab].forEach((c, i) => {
    const col = c == null ? null : coluna(String(c));
    if (col && ![...mapa.values()].includes(col)) mapa.set(i, col);
  });
  const faltam = ["exercicio", "autor", "objeto", "valor"].filter((c) => ![...mapa.values()].includes(c));
  if (faltam.length) return { linhas: [], erro: `Faltam as colunas: ${faltam.join(", ")}.` };

  const resultado: LinhaHistorico[] = [];
  linhas.slice(iCab + 1).forEach((l, i) => {
    if (l.every((c) => c == null || String(c).trim() === "")) return;
    const v: Record<string, Celula> = {};
    for (const [indice, col] of mapa) v[col] = l[indice];
    const txt = (k: string) => (v[k] == null ? "" : String(v[k]).trim());
    const item: LinhaHistorico = {
      linha: iCab + i + 2,
      exercicio: Number(txt("exercicio")),
      autor: txt("autor"),
      partido: txt("partido") || null,
      objeto: txt("objeto"),
      valor: 0,
      numeroLoa: txt("numeroLoa") || null,
      tipo: "INDIVIDUAL",
      area: "OUTRA",
      situacao: "CONCLUIDA",
      beneficiario: txt("beneficiario") || null,
      empenhado: null,
      liquidado: null,
      pago: null,
    };
    const erro = (m: string) => (item.erro ??= m);
    if (!Number.isInteger(item.exercicio) || item.exercicio < 2000 || item.exercicio > anoAtual + 1) erro(`Exercício "${txt("exercicio")}" inválido.`);
    if (!item.autor) erro("Linha sem autor.");
    if (item.objeto.length < 5) erro("Linha sem objeto.");
    const valor = numero(v.valor);
    if (valor === "invalido" || valor == null || valor <= 0) erro("Valor inválido.");
    else item.valor = valor;
    for (const k of ["empenhado", "liquidado", "pago"] as const) {
      const n = numero(v[k]);
      if (n === "invalido") erro(`Valor ${k} inválido.`);
      else item[k] = n;
    }
    const tipo = daLista(TIPOS_EMENDA, txt("tipo"), "INDIVIDUAL");
    if (!tipo) erro(`Tipo "${txt("tipo")}" não reconhecido.`);
    else item.tipo = tipo;
    const area = daLista(AREAS, txt("area"), "OUTRA");
    if (!area) erro(`Área "${txt("area")}" não reconhecida.`);
    else item.area = area;
    // Ano passado: se não disser, considera concluída
    const sit = daLista(SITUACOES, txt("situacao"), item.exercicio < anoAtual ? "CONCLUIDA" : "APROVADA");
    if (!sit) erro(`Situação "${txt("situacao")}" não reconhecida.`);
    else item.situacao = sit;
    const [emp, liq, pago] = [item.empenhado ?? 0, item.liquidado ?? 0, item.pago ?? 0];
    if (!item.erro && (emp > item.valor + 0.005 || liq > emp + 0.005 || pago > liq + 0.005)) {
      erro("Execução incoerente: pago ≤ liquidado ≤ empenhado ≤ valor.");
    }
    resultado.push(item);
  });
  return { linhas: resultado };
}

/** Casa o autor pelo nome (sem acento e sem diferença de maiúsculas). */
export function casarAutor(nome: string, vereadores: { id: string; nome: string }[]): string | null {
  const n = normalizar(nome);
  return vereadores.find((v) => normalizar(v.nome) === n)?.id ?? null;
}
