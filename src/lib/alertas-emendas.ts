import { prazoRelatorioGestao } from "./conformidade";
import { FUNCAO_DA_AREA, type AreaChave, type SituacaoChave } from "./rotulos";

/** Situações que contam no teto: tudo que foi apresentado e não caiu. */
export const SITUACOES_NO_TETO: SituacaoChave[] = ["PROPOSTA", "APROVADA", "EM_EXECUCAO", "CONCLUIDA", "IMPEDIDA"];

export interface EmendaParaTeto {
  valor: number;
  area: AreaChave;
  funcaoGoverno?: string | null;
  situacao: SituacaoChave;
}

export interface SituacaoTeto {
  total: number;
  /** null quando a RCL do exercício não foi informada */
  teto: number | null;
  percentualUsado: number | null;
  passou: boolean;
  saude: number;
  percentualSaude: number;
  saudeAbaixo: boolean;
}

const ehSaude = (e: EmendaParaTeto) => (e.funcaoGoverno || FUNCAO_DA_AREA[e.area]) === "10";

/**
 * Teto das emendas impositivas: % da RCL do ano anterior (1,55% em MG, Ofício Circular TCE-MG 9786/2026)
 * e mínimo para saúde (metade, quando a Lei Orgânica repete a regra da Constituição).
 */
export function avaliarTeto(
  emendas: EmendaParaTeto[],
  opcoes: { rcl: number | null; percentualTeto: number; percentualSaude: number },
): SituacaoTeto {
  const contam = emendas.filter((e) => SITUACOES_NO_TETO.includes(e.situacao));
  const total = contam.reduce((s, e) => s + e.valor, 0);
  const saude = contam.filter(ehSaude).reduce((s, e) => s + e.valor, 0);
  const teto = opcoes.rcl && opcoes.rcl > 0 ? Math.round(opcoes.rcl * opcoes.percentualTeto) / 100 : null;
  const percentualSaude = total > 0 ? Math.round((saude / total) * 1000) / 10 : 0;
  return {
    total,
    teto,
    percentualUsado: teto ? Math.round((total / teto) * 1000) / 10 : null,
    passou: teto != null && total > teto + 0.005,
    saude,
    percentualSaude,
    saudeAbaixo: opcoes.percentualSaude > 0 && total > 0 && percentualSaude < opcoes.percentualSaude,
  };
}

export interface PrazoRelatorio {
  prazo: Date;
  vencido: boolean;
  dias: number;
}

/**
 * Relatório de gestão (IN 05/2025, art. 7º, §1º): até 30/06 do ano seguinte ao recebimento do recurso.
 * Avisa quando falta pouco (até `antecedenciaDias`) ou já venceu, enquanto o relatório não foi publicado.
 */
export function prazoRelatorioPendente(
  e: { dataRecurso: Date | null; relatorioGestaoUrl: string | null },
  hoje: Date = new Date(),
  antecedenciaDias = 60,
): PrazoRelatorio | null {
  if (e.relatorioGestaoUrl?.trim()) return null;
  const prazo = prazoRelatorioGestao(e.dataRecurso);
  if (!prazo) return null;
  const dias = Math.ceil((prazo.getTime() - hoje.getTime()) / 86_400_000);
  if (dias > antecedenciaDias) return null;
  return { prazo, vencido: dias < 0, dias };
}
