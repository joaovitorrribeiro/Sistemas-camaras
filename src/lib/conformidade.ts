import { cnpjValido } from "./cnpj";

/**
 * Verificador de conformidade com o art. 7º da IN TCE-MG nº 05/2025.
 *
 * A IN lista 17 informações mínimas a divulgar sobre cada emenda (art. 7º, I a XVII).
 * A numeração abaixo segue o texto da norma publicado pela Contadoria-Geral de MG.
 */

export type StatusItem = "ok" | "pendente" | "nao_aplicavel";

export interface ItemConformidade {
  inciso: string;
  titulo: string;
  status: StatusItem;
  detalhe?: string;
}

/** Os dados da emenda que o verificador precisa (valores já convertidos para tipos simples). */
export interface DadosConformidade {
  vereadorNome?: string | null;
  partidoNaEpoca?: string | null;
  numeroLoa?: string | null;
  objeto?: string | null;
  valor?: number | null;
  orgaoExecutor?: string | null;
  localidade?: string | null;
  cronograma?: string | null;
  instrumentos?: string | null;
  planoTrabalhoUrl?: string | null;
  relatorioGestaoUrl?: string | null;
  beneficiarioNome?: string | null;
  beneficiarioCnpj?: string | null;
  dataRecurso?: Date | null;
  gestorResponsavel?: string | null;
  gnd?: string | null;
  banco?: string | null;
  agencia?: string | null;
  conta?: string | null;
  area?: string | null;
  anuenciaSus?: string | null;
  acaoOrcamentaria?: string | null;
  processoAdministrativo?: string | null;
  naturezaJuridica?: string | null;
  municipioRecebedor?: string | null;
  municipioRecebedorCnpj?: string | null;
  dataInicioPrevista?: Date | null;
  dataFimPrevista?: Date | null;
}

const preenchido = (v: string | null | undefined) => !!v && v.trim().length > 0;

/** Tamanho mínimo para considerar o objeto "detalhado". */
export const OBJETO_MINIMO = 30;

/**
 * O relatório de gestão só é exigível a partir de 30/06 do ano seguinte ao recebimento do recurso.
 * Retorna a data-limite, ou null se ainda não houve recebimento.
 */
export function prazoRelatorioGestao(dataRecurso: Date | null | undefined): Date | null {
  if (!dataRecurso) return null;
  return new Date(Date.UTC(dataRecurso.getUTCFullYear() + 1, 5, 30, 23, 59, 59));
}

export function verificarConformidade(e: DadosConformidade, hoje: Date = new Date()): ItemConformidade[] {
  const item = (inciso: string, titulo: string, ok: boolean, detalhe?: string): ItemConformidade => ({
    inciso,
    titulo,
    status: ok ? "ok" : "pendente",
    detalhe: ok ? undefined : detalhe,
  });

  const prazoRelatorio = prazoRelatorioGestao(e.dataRecurso);
  const relatorio: ItemConformidade = preenchido(e.relatorioGestaoUrl)
    ? { inciso: "X", titulo: "Relatório de gestão", status: "ok" }
    : prazoRelatorio && hoje > prazoRelatorio
      ? { inciso: "X", titulo: "Relatório de gestão", status: "pendente", detalhe: "Prazo de 30/06 vencido" }
      : {
          inciso: "X",
          titulo: "Relatório de gestão",
          status: "nao_aplicavel",
          detalhe: prazoRelatorio
            ? `Exigível a partir de ${prazoRelatorio.toLocaleDateString("pt-BR", { timeZone: "UTC" })}`
            : "Exigível após o recebimento do recurso",
        };

  const ehSaude = e.area === "SAUDE";
  const sus: ItemConformidade = !ehSaude
    ? { inciso: "XVII", titulo: "Anuência prévia do SUS", status: "nao_aplicavel", detalhe: "Só para emendas de saúde" }
    : item("XVII", "Anuência prévia do SUS", e.anuenciaSus === "CONCEDIDA", "Emenda de saúde sem anuência do SUS");

  const cnpjOk = cnpjValido(e.beneficiarioCnpj);
  const cnpjMunicipioOk = cnpjValido(e.municipioRecebedorCnpj);
  const datasPrevistas = !!e.dataInicioPrevista && !!e.dataFimPrevista;

  return [
    item("I", "Parlamentar proponente e partido", preenchido(e.vereadorNome) && preenchido(e.partidoNaEpoca), "Informe autor e partido"),
    item("II", "Número da emenda vinculado à LOA ou crédito adicional", preenchido(e.numeroLoa), "Recebe o número quando a lei é aprovada"),
    item(
      "III",
      "Objeto detalhado e ação orçamentária",
      (e.objeto?.trim().length ?? 0) >= OBJETO_MINIMO && preenchido(e.acaoOrcamentaria),
      (e.objeto?.trim().length ?? 0) < OBJETO_MINIMO
        ? `Descreva o objeto com pelo menos ${OBJETO_MINIMO} caracteres`
        : "Informe a ação/projeto/atividade do orçamento",
    ),
    item("IV", "Valor", (e.valor ?? 0) > 0, "Informe um valor maior que zero"),
    item("V", "Órgão executor", preenchido(e.orgaoExecutor)),
    item("VI", "Localidade beneficiada", preenchido(e.localidade)),
    item("VII", "Cronograma de execução", preenchido(e.cronograma) || datasPrevistas, "Informe as etapas ou as datas de início e término"),
    item(
      "VIII",
      "Instrumentos vinculados e processo administrativo",
      preenchido(e.instrumentos) && preenchido(e.processoAdministrativo),
      preenchido(e.instrumentos) ? "Informe o número do processo administrativo" : "Convênio, termo de fomento ou similar",
    ),
    item("IX", "Plano de trabalho", preenchido(e.planoTrabalhoUrl)),
    relatorio,
    item(
      "XI",
      "Recebedor, CNPJ e natureza jurídica",
      preenchido(e.beneficiarioNome) && cnpjOk && preenchido(e.naturezaJuridica),
      preenchido(e.beneficiarioCnpj) && !cnpjOk
        ? "CNPJ inválido"
        : !preenchido(e.beneficiarioNome) || !cnpjOk
          ? "Informe o recebedor e o CNPJ"
          : "Informe a natureza jurídica do recebedor",
    ),
    item(
      "XII",
      "Município recebedor e CNPJ",
      preenchido(e.municipioRecebedor) && cnpjMunicipioOk,
      preenchido(e.municipioRecebedorCnpj) && !cnpjMunicipioOk ? "CNPJ inválido" : "Informe o Município e o CNPJ (ou cadastre o CNPJ da Prefeitura na Base da Câmara)",
    ),
    item("XIII", "Data de disponibilização do recurso", !!e.dataRecurso),
    item("XIV", "Gestor responsável", preenchido(e.gestorResponsavel)),
    item("XV", "Grupo de natureza da despesa (GND)", preenchido(e.gnd)),
    item("XVI", "Banco, agência e conta específica", preenchido(e.banco) && preenchido(e.agencia) && preenchido(e.conta)),
    sus,
  ];
}

export interface ResumoConformidade {
  atendidos: number;
  total: number;
  percentual: number;
  pendentes: ItemConformidade[];
}

/** Itens "não aplicáveis" contam como atendidos: o total é sempre 17. */
export function resumirConformidade(itens: ItemConformidade[]): ResumoConformidade {
  const pendentes = itens.filter((i) => i.status === "pendente");
  const total = itens.length;
  const atendidos = total - pendentes.length;
  return { atendidos, total, percentual: Math.round((atendidos / total) * 100), pendentes };
}
