import "server-only";
import { prisma } from "@/lib/db";
import { num } from "@/lib/emendas";
import { formatarCnpj } from "@/lib/cnpj";
import { formatarReais } from "@/lib/rotulos";
import type { Camara } from "@/generated/prisma/client";
import type { DadosConfigEmendas } from "./ConfigEmendasPortal";

/** Monta os dados da seção "Emendas e portal" da Base da Câmara. */
export async function dadosConfigEmendas(camara: Camara): Promise<DadosConfigEmendas> {
  const rcls = await prisma.rclEmendas.findMany({ where: { camaraId: camara.id }, orderBy: { exercicio: "desc" } });
  const pct = num(camara.percentualTetoEmendas) ?? 1.55;
  return {
    municipio: camara.municipio,
    cnpjMunicipio: formatarCnpj(camara.cnpjMunicipio),
    mostrarExecucaoPublica: camara.mostrarExecucaoPublica,
    emendaCamposPntp: camara.emendaCamposPntp,
    portalFiltros: camara.portalFiltros,
    portalDetalhe: camara.portalDetalhe,
    execucaoPorEmpenho: camara.execucaoPorEmpenho,
    portalDeclaracao: camara.portalDeclaracao,
    portalAnosHistorico: camara.portalAnosHistorico,
    alertaTetoEmendas: camara.alertaTetoEmendas,
    percentualTetoEmendas: pct.toLocaleString("pt-BR"),
    percentualSaudeEmendas: camara.percentualSaudeEmendas,
    alertaRelatorioGestao: camara.alertaRelatorioGestao,
    declaracaoNaoVinculo: camara.declaracaoNaoVinculo,
    rcls: rcls.map((r) => {
      const v = num(r.rcl) ?? 0;
      return { exercicio: r.exercicio, rcl: formatarReais(v), teto: formatarReais(Math.round(v * pct) / 100) };
    }),
    proximoExercicio: new Date().getFullYear() + 1,
  };
}
