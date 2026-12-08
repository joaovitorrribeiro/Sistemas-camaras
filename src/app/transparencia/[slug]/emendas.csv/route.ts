import { carregarTransparencia } from "../dados";
import { gerarCsv, numeroCsv } from "@/lib/csv";
import { AREAS, ANUENCIAS_SUS, GNDS, SITUACOES, formatarData } from "@/lib/rotulos";
import { formatarCnpj } from "@/lib/cnpj";

// Dados abertos: todos os campos do art. 7º da IN TCE-MG 05/2025 mais a execução.
export async function GET(request: Request, ctx: RouteContext<"/transparencia/[slug]/emendas.csv">) {
  const { slug } = await ctx.params;
  const exercicio = new URL(request.url).searchParams.get("exercicio") ?? undefined;
  const dados = await carregarTransparencia(slug, exercicio);
  if (!dados) return new Response("Câmara não encontrada", { status: 404 });

  const exec = dados.camara.mostrarExecucaoPublica;
  const origem = new URL(request.url).origin;
  const absoluto = (link: string | null) => (link?.startsWith("/") ? origem + link : link);
  // Sem a execução, o CSV termina na coluna da anuência do SUS
  const corte = <T,>(linha: T[]) => (exec ? linha : linha.slice(0, 25));
  const csv = gerarCsv(
    corte([
      "codigo", "exercicio", "numero_loa", "situacao", "vereador", "partido", "area", "objeto", "valor",
      "orgao_executor", "localidade", "regiao", "cronograma", "instrumentos", "plano_trabalho", "relatorio_gestao",
      "beneficiario", "cnpj", "data_recurso", "gestor_responsavel", "gnd", "banco", "agencia", "conta",
      "anuencia_sus", "empenhado", "liquidado", "pago", "execucao_atualizada_em", "execucao_fonte",
    ]),
    dados.emendas.map((e) => corte([
      e.codigo, e.exercicio, e.numeroLoa, SITUACOES[e.situacao], e.vereador.nome, e.partidoNaEpoca, AREAS[e.area],
      e.objeto, numeroCsv(e.valorN), e.orgaoExecutor, e.localidade, e.regiao, e.cronograma, e.instrumentos,
      absoluto(e.planoTrabalhoUrl), absoluto(e.relatorioGestaoUrl), e.beneficiarioNome, formatarCnpj(e.beneficiarioCnpj),
      formatarData(e.dataRecurso), e.gestorResponsavel, e.gnd ? GNDS[e.gnd] : "", e.banco, e.agencia, e.conta,
      ANUENCIAS_SUS[e.anuenciaSus], numeroCsv(e.empenhadoN), numeroCsv(e.liquidadoN), numeroCsv(e.pagoN),
      formatarData(e.execucaoAtualizadaEm), e.execucaoFonte,
    ])),
  );

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="emendas-${slug}-${dados.exercicio ?? "todas"}.csv"`,
    },
  });
}
