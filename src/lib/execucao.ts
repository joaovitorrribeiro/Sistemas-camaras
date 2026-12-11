import { lerValorReais } from "./validacao-emenda";

export interface ValoresExecucao {
  empenhado: number | null;
  liquidado: number | null;
  pago: number | null;
}

/** Regras da execução: nada negativo, nada acima do valor da emenda, pago ≤ liquidado ≤ empenhado. */
export function erroExecucao(valorEmenda: number, v: ValoresExecucao): string | null {
  const lista = [v.empenhado, v.liquidado, v.pago];
  if (lista.some((x) => x != null && (!Number.isFinite(x) || x < 0))) return "Valor inválido.";
  if (lista.some((x) => x != null && x > valorEmenda + 0.005)) return "Valor maior que o da emenda.";
  const emp = v.empenhado ?? 0;
  const liq = v.liquidado ?? 0;
  const pago = v.pago ?? 0;
  if (pago > liq + 0.005 || liq > emp + 0.005) return "O pago não pode passar do liquidado, nem o liquidado do empenhado.";
  return null;
}

// ---------- Planilha da Prefeitura ----------

export type Celula = string | number | null | undefined;

/** Dados de um empenho (planilha "por empenho": uma linha por empenho, PNTP 17.3). */
export interface DadosEmpenho {
  numero: string;
  data: string | null; // AAAA-MM-DD
  credorNome: string;
  credorDocumento: string | null; // só dígitos
  descricao: string | null;
}

export interface LinhaPlanilha {
  linha: number; // número da linha na planilha (para a pessoa achar)
  codigo: string | null;
  numeroLoa: string | null;
  valores: ValoresExecucao;
  empenho?: DadosEmpenho;
  erro?: string;
}

type ColunaEmpenho = "numeroEmpenho" | "dataEmpenho" | "credorNome" | "credorDocumento" | "descricao";

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");

/** Reconhece as colunas por nomes comuns, com ou sem acento. */
function identificarColuna(cabecalho: string): keyof LinhaPlanilha["valores"] | "codigo" | "numeroLoa" | ColunaEmpenho | null {
  const c = semAcento(cabecalho).replace(/^valor_/, "");
  if (/^(n|no|num|numero|nota)?_?(de_|do_|da_)?empenho$/.test(c) || c === "ne") return "numeroEmpenho";
  if (/^data(_d[oa])?_empenho$/.test(c) || c === "data") return "dataEmpenho";
  if (/^(cpf|cnpj|cpf_cnpj|cnpj_cpf|documento)(_d[oa]_?(credor|favorecido))?$/.test(c)) return "credorDocumento";
  if (/^(credor|favorecido|fornecedor)$/.test(c) || /^nome_d[oa]_(credor|favorecido)$/.test(c)) return "credorNome";
  if (/^(descricao|historico|descricao_da_despesa|objeto_do_gasto)$/.test(c)) return "descricao";
  if (/(^|_)loa($|_)/.test(c)) return "numeroLoa";
  if (/^(cod|codigo)($|_)/.test(c) || /^(n|no|numero|num)?_?(da_)?emenda$/.test(c)) return "codigo";
  if (c.startsWith("empenhad")) return "empenhado";
  if (c.startsWith("liquidad")) return "liquidado";
  if (c.startsWith("pago") || c === "valor_pago") return "pago";
  return null;
}

function lerNumero(c: Celula): number | null | "invalido" {
  if (c == null) return null;
  if (typeof c === "number") return c;
  const s = String(c).trim();
  if (!s || s === "-") return null;
  const n = lerValorReais(s);
  return Number.isFinite(n) ? n : "invalido";
}

/** Data da planilha: número de série do Excel, "dd/mm/aaaa" ou "aaaa-mm-dd". */
function lerData(c: Celula): string | null {
  if (c == null || String(c).trim() === "") return null;
  if (typeof c === "number") {
    const d = new Date(Date.UTC(1899, 11, 30) + Math.round(c) * 86_400_000);
    return d.toISOString().slice(0, 10);
  }
  const s = String(c).trim();
  let m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(s);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

/** Interpreta as linhas lidas da planilha (a primeira linha com cabeçalhos reconhecidos vira o cabeçalho). */
export function interpretarPlanilha(linhas: Celula[][]): { linhas: LinhaPlanilha[]; erro?: string } {
  const iCab = linhas.findIndex((l) => l.some((c) => c != null && identificarColuna(String(c)) != null));
  if (iCab < 0) return { linhas: [], erro: "Não encontrei os cabeçalhos. Use o modelo: codigo, numero_loa, empenhado, liquidado, pago." };

  const mapa = new Map<number, ReturnType<typeof identificarColuna>>();
  linhas[iCab].forEach((c, i) => {
    const col = c == null ? null : identificarColuna(String(c));
    if (col && ![...mapa.values()].includes(col)) mapa.set(i, col);
  });
  const cols = [...mapa.values()];
  if (!cols.includes("codigo") && !cols.includes("numeroLoa")) {
    return { linhas: [], erro: "A planilha precisa de uma coluna com o código da emenda ou o número na LOA." };
  }
  if (!cols.some((c) => c === "empenhado" || c === "liquidado" || c === "pago")) {
    return { linhas: [], erro: "A planilha precisa de ao menos uma coluna de valores: empenhado, liquidado ou pago." };
  }

  // Com a coluna do número do empenho, a planilha vira "uma linha por empenho"
  const porEmpenho = cols.includes("numeroEmpenho");
  const resultado: LinhaPlanilha[] = [];
  linhas.slice(iCab + 1).forEach((l, i) => {
    if (l.every((c) => c == null || String(c).trim() === "")) return;
    const item: LinhaPlanilha = { linha: iCab + i + 2, codigo: null, numeroLoa: null, valores: { empenhado: null, liquidado: null, pago: null } };
    const emp: Partial<Record<ColunaEmpenho, string | null>> = {};
    for (const [indice, col] of mapa) {
      const c = l[indice];
      if (col === "codigo" || col === "numeroLoa") {
        const t = c == null ? "" : String(c).trim();
        item[col] = t || null;
      } else if (col === "numeroEmpenho" || col === "dataEmpenho" || col === "credorNome" || col === "credorDocumento" || col === "descricao") {
        emp[col] = col === "dataEmpenho" ? lerData(c) : c == null ? null : String(c).trim() || null;
      } else if (col) {
        const n = lerNumero(c);
        if (n === "invalido") item.erro = `Valor "${c}" não é um número.`;
        else item.valores[col] = n;
      }
    }
    if (!item.codigo && !item.numeroLoa) item.erro ??= "Linha sem código da emenda e sem número na LOA.";
    // Linha do modelo sem empenho e sem valores: emenda ainda não executada, só ignora
    const semValores = item.valores.empenhado == null && item.valores.liquidado == null && item.valores.pago == null;
    if (porEmpenho && !emp.numeroEmpenho && semValores && !item.erro) return;
    if (porEmpenho) {
      item.empenho = {
        numero: emp.numeroEmpenho ?? "",
        data: emp.dataEmpenho ?? null,
        credorNome: emp.credorNome ?? "",
        credorDocumento: emp.credorDocumento ? emp.credorDocumento.replace(/\D/g, "") || null : null,
        descricao: emp.descricao ?? null,
      };
      if (!item.empenho.numero) item.erro ??= "Linha sem o número do empenho.";
      else if (!item.empenho.credorNome) item.erro ??= "Linha sem o credor (quem recebeu).";
      else if (item.valores.empenhado == null) item.erro ??= "Linha sem o valor empenhado.";
      else if (item.empenho.credorDocumento && ![11, 14].includes(item.empenho.credorDocumento.length)) item.erro ??= "CPF/CNPJ do credor inválido.";
    }
    resultado.push(item);
  });
  return { linhas: resultado };
}

export interface EmendaParaCasar {
  id: string;
  codigo: string;
  numeroLoa: string | null;
  objeto: string;
  valor: number;
  atual: ValoresExecucao;
}

export interface LinhaPrevia extends LinhaPlanilha {
  emendaId?: string;
  emendaCodigo?: string;
  objeto?: string;
  atual?: ValoresExecucao;
}

/** Acha a emenda de cada linha (pelo código; senão pelo número na LOA) e valida os valores. */
export function casarComEmendas(linhas: LinhaPlanilha[], emendas: EmendaParaCasar[]): LinhaPrevia[] {
  if (linhas.some((l) => l.empenho)) return casarPorEmpenho(linhas, emendas);
  const porCodigo = new Map(emendas.map((e) => [e.codigo.toUpperCase(), e]));
  const porLoa = new Map(emendas.filter((e) => e.numeroLoa).map((e) => [semAcento(e.numeroLoa!), e]));
  const vistas = new Set<string>();
  return linhas.map((l) => {
    if (l.erro) return l;
    const e = (l.codigo && porCodigo.get(l.codigo.toUpperCase())) || (l.numeroLoa && porLoa.get(semAcento(l.numeroLoa))) || null;
    if (!e) return { ...l, erro: `Emenda não encontrada (${l.codigo ?? "LOA " + l.numeroLoa}).` };
    const base = { ...l, emendaId: e.id, emendaCodigo: e.codigo, objeto: e.objeto, atual: e.atual };
    if (vistas.has(e.id)) return { ...base, erro: "Emenda repetida na planilha." };
    vistas.add(e.id);
    // Coluna ausente ou vazia mantém o valor que já estava
    const novos: ValoresExecucao = {
      empenhado: l.valores.empenhado ?? e.atual.empenhado,
      liquidado: l.valores.liquidado ?? e.atual.liquidado,
      pago: l.valores.pago ?? e.atual.pago,
    };
    const erro = erroExecucao(e.valor, novos);
    return { ...base, valores: novos, ...(erro ? { erro } : {}) };
  });
}

/**
 * Planilha por empenho: várias linhas por emenda. Os totais da emenda passam a ser a soma dos empenhos,
 * e a regra (pago ≤ liquidado ≤ empenhado ≤ valor) vale para cada empenho e para a soma.
 */
function casarPorEmpenho(linhas: LinhaPlanilha[], emendas: EmendaParaCasar[]): LinhaPrevia[] {
  const porCodigo = new Map(emendas.map((e) => [e.codigo.toUpperCase(), e]));
  const porLoa = new Map(emendas.filter((e) => e.numeroLoa).map((e) => [semAcento(e.numeroLoa!), e]));
  const vistos = new Set<string>();
  const previa: LinhaPrevia[] = linhas.map((l) => {
    if (l.erro) return l;
    const e = (l.codigo && porCodigo.get(l.codigo.toUpperCase())) || (l.numeroLoa && porLoa.get(semAcento(l.numeroLoa))) || null;
    if (!e) return { ...l, erro: `Emenda não encontrada (${l.codigo ?? "LOA " + l.numeroLoa}).` };
    const base = { ...l, emendaId: e.id, emendaCodigo: e.codigo, objeto: e.objeto };
    const chave = `${e.id}|${l.empenho!.numero.toUpperCase()}`;
    if (vistos.has(chave)) return { ...base, erro: "Empenho repetido na planilha." };
    vistos.add(chave);
    const erro = erroExecucao(Number.POSITIVE_INFINITY, l.valores);
    return erro ? { ...base, erro } : base;
  });
  // Soma por emenda
  const somas = new Map<string, ValoresExecucao>();
  for (const l of previa) {
    if (l.erro || !l.emendaId) continue;
    const s = somas.get(l.emendaId) ?? { empenhado: 0, liquidado: 0, pago: 0 };
    s.empenhado! += l.valores.empenhado ?? 0;
    s.liquidado! += l.valores.liquidado ?? 0;
    s.pago! += l.valores.pago ?? 0;
    somas.set(l.emendaId, s);
  }
  return previa.map((l) => {
    if (l.erro || !l.emendaId) return l;
    const e = emendas.find((x) => x.id === l.emendaId)!;
    const erro = erroExecucao(e.valor, somas.get(l.emendaId)!);
    return erro ? { ...l, erro: `Soma dos empenhos da emenda: ${erro.toLowerCase()}` } : l;
  });
}

/** Totais por emenda das linhas válidas de uma planilha por empenho. */
export function totaisPorEmenda(linhas: LinhaPrevia[]): Map<string, ValoresExecucao> {
  const somas = new Map<string, ValoresExecucao>();
  for (const l of linhas) {
    if (l.erro || !l.emendaId) continue;
    const s = somas.get(l.emendaId) ?? { empenhado: 0, liquidado: 0, pago: 0 };
    s.empenhado! += l.valores.empenhado ?? 0;
    s.liquidado! += l.valores.liquidado ?? 0;
    s.pago! += l.valores.pago ?? 0;
    somas.set(l.emendaId, s);
  }
  for (const v of somas.values()) for (const k of ["empenhado", "liquidado", "pago"] as const) v[k] = Math.round(v[k]! * 100) / 100;
  return somas;
}

/** Lê CSV com separador ; ou , e aspas. */
export function lerCsv(texto: string): string[][] {
  const limpo = texto.replace(/^﻿/, "");
  const primeira = limpo.split(/\r?\n/, 1)[0] ?? "";
  const sep = (primeira.match(/;/g)?.length ?? 0) >= (primeira.match(/,/g)?.length ?? 0) ? ";" : ",";
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let aspas = false;
  for (let i = 0; i < limpo.length; i++) {
    const ch = limpo[i];
    if (aspas) {
      if (ch === '"' && limpo[i + 1] === '"') { campo += '"'; i++; }
      else if (ch === '"') aspas = false;
      else campo += ch;
    } else if (ch === '"') aspas = true;
    else if (ch === sep) { linha.push(campo); campo = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && limpo[i + 1] === "\n") i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = "";
    } else campo += ch;
  }
  if (campo !== "" || linha.length) { linha.push(campo); linhas.push(linha); }
  return linhas;
}
