import { camposPublicos, COLUNAS_EMPENHO, linhaEmpenho, valorDaCelula, type OpcoesPublicas } from "@/lib/campos-publicos";
import { num } from "@/lib/emendas";
import { lerFiltros } from "@/lib/transparencia";
import { carregarTransparencia, type DadosTransparencia } from "./dados";

/** Opções públicas da Câmara (o que ela ligou em Base da Câmara). */
export function opcoesPublicas(c: DadosTransparencia["camara"]): OpcoesPublicas {
  return {
    camposPntp: c.emendaCamposPntp,
    execucao: c.mostrarExecucaoPublica,
    declaracaoNaoVinculo: c.declaracaoNaoVinculo,
    municipio: c.municipio,
    uf: c.uf,
    cnpjMunicipio: c.cnpjMunicipio,
  };
}

/**
 * Monta as tabelas do relatório gravado (CSV e Excel) com os mesmos filtros da tela.
 * Traz todos os campos da página de detalhe, como o PNTP exige, e a execução por empenho.
 */
export async function tabelasParaExportar(request: Request, slug: string) {
  const url = new URL(request.url);
  const sp = Object.fromEntries(url.searchParams.entries());
  const dados = await carregarTransparencia(slug, sp.exercicio, lerFiltros(sp));
  if (!dados) return null;
  const opcoes = opcoesPublicas(dados.camara);
  const absoluto = (link: string | null) => (link?.startsWith("/") ? url.origin + link : link);

  const campos = dados.emendas.map((e) => camposPublicos(e, opcoes, absoluto));
  const cabecalho = campos[0]?.map((c) => c.chave) ?? camposPublicos(modeloVazio(), opcoes).map((c) => c.chave);
  const linhas = campos.map((cs) => cs.map(valorDaCelula));

  const comEmpenhos = opcoes.execucao && dados.camara.execucaoPorEmpenho;
  const empenhos = comEmpenhos
    ? dados.emendas.flatMap((e) =>
        e.empenhos.map((x) =>
          linhaEmpenho(e.codigo, {
            numero: x.numero,
            data: x.data,
            credorNome: x.credorNome,
            credorDocumento: x.credorDocumento,
            descricao: x.descricao,
            empenhado: num(x.valorEmpenhado) ?? 0,
            liquidado: num(x.valorLiquidado),
            pago: num(x.valorPago),
          }),
        ),
      )
    : [];
  return { dados, cabecalho, linhas, comEmpenhos, empenhos, colunasEmpenho: COLUNAS_EMPENHO };
}

/** Emenda vazia só para saber os nomes das colunas quando não há linhas. */
function modeloVazio() {
  return {
    codigo: "", exercicio: 0, situacao: "APROVADA", area: "OUTRA", vereador: { nome: "" }, partidoNaEpoca: "",
    unidadeParlamentar: null, numeroLoa: null, atoAprovacao: "LOA", leiAprovacao: null, objeto: "", acaoOrcamentaria: null,
    orgaoExecutor: null, localidade: null, regiao: null, cronograma: null, instrumentos: null, processoAdministrativo: null,
    planoTrabalhoUrl: null, relatorioGestaoUrl: null, beneficiarioNome: null, beneficiarioCnpj: null, naturezaJuridica: null,
    municipioRecebedor: null, municipioRecebedorCnpj: null, dataRecurso: null, gestorResponsavel: null, gnd: null, banco: null,
    agencia: null, conta: null, anuenciaSus: "NAO_SE_APLICA", tipo: "INDIVIDUAL", origem: "MUNICIPAL", formaRepasse: null,
    funcaoGoverno: null, dataInicioPrevista: null, dataFimPrevista: null, declaracaoNaoVinculoEm: null, execucaoAtualizadaEm: null,
    execucaoFonte: null, valorN: 0, repassadoN: null, empenhadoN: 0, liquidadoN: 0, pagoN: 0,
  } as const;
}
