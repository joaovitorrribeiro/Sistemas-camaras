import { formatarCnpj, formatarDocumento } from "./cnpj";
import { municipioRecebedor } from "./emendas";
import {
  ANUENCIAS_SUS,
  AREAS,
  ATOS_APROVACAO,
  FORMAS_REPASSE,
  GNDS,
  NATUREZAS_JURIDICAS,
  ORIGENS_EMENDA,
  SITUACOES,
  TIPOS_EMENDA,
  formatarData,
  formatarReais,
  funcaoDaEmenda,
  type AreaChave,
} from "./rotulos";

/**
 * Todos os campos públicos de uma emenda, numa lista só. A página de detalhe, o CSV e a planilha usam
 * esta mesma lista: o PNTP exige que o relatório gravado traga tudo o que a consulta detalhada mostra.
 */

export interface CampoPublico {
  chave: string; // nome da coluna no CSV
  grupo: string;
  rotulo: string;
  fonte: string; // "IN art. 7º, II", "PNTP 17.2"...
  texto: string; // pronto para mostrar
  numero?: number | null; // valores em reais (o CSV usa o número)
  link?: string | null;
}

export interface OpcoesPublicas {
  camposPntp: boolean;
  execucao: boolean;
  declaracaoNaoVinculo: boolean;
  municipio: string;
  uf: string;
  cnpjMunicipio: string | null;
}

type N = number | null | undefined;
type EmendaCampos = {
  codigo: string;
  exercicio: number;
  situacao: keyof typeof SITUACOES;
  area: AreaChave;
  vereador: { nome: string };
  partidoNaEpoca: string;
  unidadeParlamentar: string | null;
  numeroLoa: string | null;
  atoAprovacao: keyof typeof ATOS_APROVACAO;
  leiAprovacao: string | null;
  objeto: string;
  acaoOrcamentaria: string | null;
  orgaoExecutor: string | null;
  localidade: string | null;
  regiao: string | null;
  cronograma: string | null;
  instrumentos: string | null;
  processoAdministrativo: string | null;
  planoTrabalhoUrl: string | null;
  relatorioGestaoUrl: string | null;
  beneficiarioNome: string | null;
  beneficiarioCnpj: string | null;
  naturezaJuridica: keyof typeof NATUREZAS_JURIDICAS | null;
  municipioRecebedor: string | null;
  municipioRecebedorCnpj: string | null;
  dataRecurso: Date | null;
  gestorResponsavel: string | null;
  gnd: keyof typeof GNDS | null;
  banco: string | null;
  agencia: string | null;
  conta: string | null;
  anuenciaSus: keyof typeof ANUENCIAS_SUS;
  tipo: keyof typeof TIPOS_EMENDA;
  origem: keyof typeof ORIGENS_EMENDA;
  formaRepasse: keyof typeof FORMAS_REPASSE | null;
  funcaoGoverno: string | null;
  dataInicioPrevista: Date | null;
  dataFimPrevista: Date | null;
  declaracaoNaoVinculoEm: Date | null;
  execucaoAtualizadaEm: Date | null;
  execucaoFonte: string | null;
  valorN: number;
  repassadoN: N;
  empenhadoN: N;
  liquidadoN: N;
  pagoN: N;
};

const t = (v: string | null | undefined) => (v && v.trim() ? v : "—");

export function camposPublicos(e: EmendaCampos, o: OpcoesPublicas, absoluto: (l: string | null) => string | null = (l) => l): CampoPublico[] {
  const mun = municipioRecebedor(e, { municipio: o.municipio, uf: o.uf, cnpjMunicipio: o.cnpjMunicipio });
  const lista: (CampoPublico | false)[] = [
    { chave: "codigo", grupo: "Identificação", rotulo: "Código no sistema", fonte: "Rastreabilidade", texto: e.codigo },
    { chave: "exercicio", grupo: "Identificação", rotulo: "Exercício", fonte: "PNTP 17.2", texto: String(e.exercicio) },
    o.camposPntp && { chave: "origem", grupo: "Identificação", rotulo: "Origem dos recursos", fonte: "PNTP 17.2", texto: ORIGENS_EMENDA[e.origem] },
    o.camposPntp && { chave: "tipo", grupo: "Identificação", rotulo: "Tipo de emenda", fonte: "PNTP 17.2", texto: TIPOS_EMENDA[e.tipo] },
    { chave: "numero_emenda", grupo: "Identificação", rotulo: "Número da emenda", fonte: "IN art. 7º, II", texto: t(e.numeroLoa) },
    { chave: "aprovada_por", grupo: "Identificação", rotulo: "Aprovada por", fonte: "IN art. 7º, II", texto: `${ATOS_APROVACAO[e.atoAprovacao]}${e.leiAprovacao ? ` · ${e.leiAprovacao}` : ""}` },
    { chave: "situacao", grupo: "Identificação", rotulo: "Situação", fonte: "Rastreabilidade", texto: SITUACOES[e.situacao] },

    { chave: "autor", grupo: "Autoria", rotulo: "Parlamentar autor", fonte: "IN art. 7º, I", texto: e.vereador.nome },
    { chave: "partido", grupo: "Autoria", rotulo: "Partido", fonte: "IN art. 7º, I", texto: e.partidoNaEpoca },
    { chave: "unidade_parlamentar", grupo: "Autoria", rotulo: "Unidade parlamentar", fonte: "IN art. 7º, I", texto: t(e.unidadeParlamentar) },
    o.declaracaoNaoVinculo && {
      chave: "declaracao_nao_vinculo", grupo: "Autoria", rotulo: "Declaração de não vínculo com o recebedor", fonte: "STF, ADPF 854",
      texto: e.declaracaoNaoVinculoEm ? `Declarada em ${formatarData(e.declaracaoNaoVinculoEm)}` : "Não informada",
    },

    { chave: "objeto", grupo: "Objeto", rotulo: "Objeto / finalidade", fonte: "IN art. 7º, III", texto: e.objeto },
    { chave: "acao_orcamentaria", grupo: "Objeto", rotulo: "Ação orçamentária", fonte: "IN art. 7º, III", texto: t(e.acaoOrcamentaria) },
    o.camposPntp && { chave: "funcao_governo", grupo: "Objeto", rotulo: "Função de governo", fonte: "PNTP 17.2", texto: funcaoDaEmenda(e) },
    { chave: "area", grupo: "Objeto", rotulo: "Área", fonte: "Câmara", texto: AREAS[e.area] },
    { chave: "gnd", grupo: "Objeto", rotulo: "Grupo de natureza da despesa", fonte: "IN art. 7º, XV", texto: e.gnd ? GNDS[e.gnd] : "—" },

    { chave: "valor_previsto", grupo: "Valores", rotulo: o.camposPntp ? "Valor previsto" : "Valor", fonte: "IN art. 7º, IV", texto: formatarReais(e.valorN), numero: e.valorN },
    o.camposPntp && { chave: "valor_repassado", grupo: "Valores", rotulo: "Valor repassado", fonte: "PNTP 17.2", texto: formatarReais(e.repassadoN ?? null), numero: e.repassadoN ?? null },
    o.execucao && { chave: "empenhado", grupo: "Valores", rotulo: "Empenhado", fonte: "PNTP 17.3", texto: formatarReais(e.empenhadoN ?? 0), numero: e.empenhadoN ?? 0 },
    o.execucao && { chave: "liquidado", grupo: "Valores", rotulo: "Liquidado", fonte: "PNTP 17.3", texto: formatarReais(e.liquidadoN ?? 0), numero: e.liquidadoN ?? 0 },
    o.execucao && { chave: "pago", grupo: "Valores", rotulo: "Pago", fonte: "PNTP 17.3", texto: formatarReais(e.pagoN ?? 0), numero: e.pagoN ?? 0 },
    o.execucao && {
      chave: "execucao_fonte", grupo: "Valores", rotulo: "Fonte da execução", fonte: "PNTP 17.3",
      texto: e.execucaoAtualizadaEm ? `${formatarData(e.execucaoAtualizadaEm)}${e.execucaoFonte ? ` · ${e.execucaoFonte}` : ""}` : "—",
    },

    { chave: "orgao_executor", grupo: "Execução", rotulo: "Órgão executor", fonte: "IN art. 7º, V", texto: t(e.orgaoExecutor) },
    { chave: "gestor_responsavel", grupo: "Execução", rotulo: "Gestor responsável", fonte: "IN art. 7º, XIV", texto: t(e.gestorResponsavel) },
    { chave: "localidade", grupo: "Execução", rotulo: "Localidade beneficiada", fonte: "IN art. 7º, VI", texto: t(e.localidade) },
    { chave: "regiao", grupo: "Execução", rotulo: "Bairro / região", fonte: "Câmara", texto: t(e.regiao) },
    o.camposPntp && { chave: "forma_repasse", grupo: "Execução", rotulo: "Forma de repasse", fonte: "PNTP 17.2", texto: e.formaRepasse ? FORMAS_REPASSE[e.formaRepasse] : "—" },
    { chave: "instrumentos", grupo: "Execução", rotulo: "Instrumentos vinculados (convênio, termo etc.)", fonte: "IN art. 7º, VIII", texto: t(e.instrumentos) },
    { chave: "processo_administrativo", grupo: "Execução", rotulo: "Processo administrativo", fonte: "IN art. 7º, VIII", texto: t(e.processoAdministrativo) },
    { chave: "cronograma", grupo: "Execução", rotulo: "Cronograma de execução", fonte: "IN art. 7º, VII", texto: t(e.cronograma) },
    { chave: "inicio_previsto", grupo: "Execução", rotulo: "Início previsto", fonte: "IN art. 7º, VII; PNTP 17.2", texto: formatarData(e.dataInicioPrevista) },
    { chave: "termino_previsto", grupo: "Execução", rotulo: "Término previsto", fonte: "IN art. 7º, VII; PNTP 17.2", texto: formatarData(e.dataFimPrevista) },
    { chave: "data_recurso", grupo: "Execução", rotulo: "Disponibilização do recurso", fonte: "IN art. 7º, XIII", texto: formatarData(e.dataRecurso) },

    { chave: "recebedor", grupo: "Recebedor", rotulo: "Recebedor / beneficiário", fonte: "IN art. 7º, XI", texto: t(e.beneficiarioNome) },
    { chave: "cnpj_recebedor", grupo: "Recebedor", rotulo: "CNPJ do recebedor", fonte: "IN art. 7º, XI", texto: t(formatarCnpj(e.beneficiarioCnpj)) },
    { chave: "natureza_juridica", grupo: "Recebedor", rotulo: "Natureza jurídica", fonte: "IN art. 7º, XI", texto: e.naturezaJuridica ? NATUREZAS_JURIDICAS[e.naturezaJuridica] : "—" },
    { chave: "municipio_recebedor", grupo: "Recebedor", rotulo: "Município recebedor", fonte: "IN art. 7º, XII", texto: t(mun.nome) },
    { chave: "cnpj_municipio", grupo: "Recebedor", rotulo: "CNPJ do Município", fonte: "IN art. 7º, XII", texto: t(formatarCnpj(mun.cnpj)) },

    { chave: "banco", grupo: "Conta específica", rotulo: "Banco", fonte: "IN art. 7º, XVI", texto: t(e.banco) },
    { chave: "agencia", grupo: "Conta específica", rotulo: "Agência", fonte: "IN art. 7º, XVI", texto: t(e.agencia) },
    { chave: "conta", grupo: "Conta específica", rotulo: "Conta", fonte: "IN art. 7º, XVI", texto: t(e.conta) },
    { chave: "anuencia_sus", grupo: "Conta específica", rotulo: "Anuência prévia do SUS", fonte: "IN art. 7º, XVII", texto: ANUENCIAS_SUS[e.anuenciaSus] },

    { chave: "plano_trabalho", grupo: "Documentos", rotulo: "Plano de trabalho", fonte: "IN art. 7º, IX", texto: e.planoTrabalhoUrl ? "Abrir" : "—", link: absoluto(e.planoTrabalhoUrl) },
    { chave: "relatorio_gestao", grupo: "Documentos", rotulo: "Relatório de gestão", fonte: "IN art. 7º, X", texto: e.relatorioGestaoUrl ? "Abrir" : "—", link: absoluto(e.relatorioGestaoUrl) },
  ];
  return lista.filter((c): c is CampoPublico => !!c);
}

/** Valor da célula no CSV/planilha: número para reais, link para documentos, texto para o resto ("—" vira vazio). */
export function valorDaCelula(c: CampoPublico): string | number | null {
  if (c.numero !== undefined) return c.numero;
  if (c.link !== undefined) return c.link;
  return c.texto === "—" ? null : c.texto;
}

export interface EmpenhoPublico {
  numero: string;
  data: Date | null;
  credorNome: string;
  credorDocumento: string | null;
  descricao: string | null;
  empenhado: number;
  liquidado: number | null;
  pago: number | null;
}

/** Colunas do relatório de execução por empenho (PNTP 17.3). */
export const COLUNAS_EMPENHO = ["codigo_emenda", "numero_empenho", "data_empenho", "credor", "cpf_cnpj_credor", "descricao", "empenhado", "liquidado", "pago"];

export function linhaEmpenho(codigo: string, x: EmpenhoPublico): (string | number | null)[] {
  return [codigo, x.numero, x.data ? formatarData(x.data) : null, x.credorNome, formatarDocumento(x.credorDocumento) || null, x.descricao, x.empenhado, x.liquidado, x.pago];
}
