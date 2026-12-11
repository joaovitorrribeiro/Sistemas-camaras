// Ciclo da pauta: a partir das votações registradas na ata, sugere o resultado de cada proposição da pauta.
// A sugestão só vale depois que a secretaria confere.

export const RESULTADOS_PAUTA = {
  APROVADA: "Aprovada",
  REJEITADA: "Rejeitada",
  ADIADA: "Adiada (volta para a fila)",
} as const;
export type ResultadoPautaChave = keyof typeof RESULTADOS_PAUTA;

export interface Sugestao {
  resultado: ResultadoPautaChave | null;
  /** De onde veio a sugestão, para a secretaria conferir */
  evidencia: string;
}

export function normalizar(t: string) {
  return t
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const SIGLAS: Record<string, string[]> = {
  "projeto de lei complementar": ["plc"],
  "projeto de lei": ["pl"],
  "projeto de resolucao": ["pr"],
  "projeto de decreto legislativo": ["pdl"],
  requerimento: ["req"],
  indicacao: ["ind"],
  mocao: [],
};

/** Separa "Projeto de Lei nº 12/2026" em tipo ("projeto de lei"), número (12) e ano (2026). */
export function partesDaIdentificacao(identificacao: string) {
  const n = normalizar(identificacao);
  const m = n.match(/^(.*?)\s*(?:n[ºo°.]*\s*)?(\d+)\s*\/\s*(\d{4})/);
  if (!m) return null;
  return { tipo: m[1].replace(/\s*n[ºo°.]*$/, "").trim(), numero: Number(m[2]), ano: Number(m[3]) };
}

/** A matéria citada na ata é esta proposição? Confere número, ano e tipo (por extenso ou sigla). */
export function citaProposicao(texto: string, identificacao: string): boolean {
  const partes = partesDaIdentificacao(identificacao);
  if (!partes) return false;
  const t = normalizar(texto);
  const numeroAno = new RegExp(`(?:^|[^\\d])0*${partes.numero}\\s*(?:\\/|de)\\s*${partes.ano}(?!\\d)`);
  if (!numeroAno.test(t)) return false;
  const nomes = [partes.tipo, ...(SIGLAS[partes.tipo] ?? [])].filter(Boolean);
  // "Projeto de Lei" não pode casar com "Projeto de Lei Complementar"
  return nomes.some((nome) => {
    const re = new RegExp(`(?:^|[^a-z])${nome.replace(/ /g, "\\s+")}(?![a-z])(?!\\s+complementar)`);
    return re.test(t);
  });
}

/** Lê o resultado escrito na ata ("Aprovado por unanimidade", "Rejeitado", "Adiado a pedido..."). */
export function lerResultado(resultado: string, materia = ""): ResultadoPautaChave | null {
  const r = normalizar(`${resultado} ${materia}`);
  const so = normalizar(resultado);
  if (/rejeitad|nao aprovad|reprovad/.test(so)) return "REJEITADA";
  if (/adiad|retirad|vista|sobrestad|nao votad|baixad/.test(so)) return "ADIADA";
  if (/aprovad/.test(so)) {
    // Aprovação em 1º turno ainda volta para a pauta do 2º turno
    if (/(1[ºo°]?|primeiro) turno/.test(r) && !/(2[ºo°]?|segundo|unico) turno/.test(r)) return "ADIADA";
    return "APROVADA";
  }
  return null;
}

export function sugerirResultado(
  identificacao: string,
  ata: { votacoes: { materia: string; resultado: string; votos: string }[]; pautaProxima: string[] },
): Sugestao {
  const votacao = ata.votacoes.find((v) => citaProposicao(v.materia, identificacao));
  if (votacao) {
    const resultado = lerResultado(votacao.resultado, votacao.materia);
    const evidencia = `Ata: ${votacao.materia}: ${votacao.resultado}${votacao.votos ? ` (${votacao.votos})` : ""}`;
    if (resultado === "ADIADA" && /aprovad/.test(normalizar(votacao.resultado))) {
      return { resultado, evidencia: `${evidencia}. Aprovada só em 1º turno: volta para a pauta do 2º turno.` };
    }
    return { resultado, evidencia };
  }
  const adiada = ata.pautaProxima.find((item) => citaProposicao(item, identificacao));
  if (adiada) return { resultado: "ADIADA", evidencia: `Ata (pauta da próxima reunião): ${adiada}` };
  return { resultado: null, evidencia: "A ata não registra votação desta proposição." };
}

/** Situação que a proposição passa a ter depois do resultado conferido. */
export function situacaoDepois(resultado: ResultadoPautaChave): "APROVADA" | "REJEITADA" | "PROTOCOLADA" {
  return resultado === "ADIADA" ? "PROTOCOLADA" : resultado;
}
