import type { ValoresEmenda } from "@/components/FormularioEmenda";
import { num } from "@/lib/emendas";
import { formatarCnpj } from "@/lib/cnpj";
import { formatarData } from "@/lib/rotulos";

type EmendaDoBanco = Record<string, unknown>;

const s = (v: unknown) => (v == null ? "" : String(v));

/** Converte a emenda do banco para os valores iniciais do formulário. */
export function valoresDoFormulario(e: EmendaDoBanco): ValoresEmenda {
  const valor = num(e.valor as never);
  const data = e.dataRecurso as Date | null;
  const dia = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : "");
  const repassado = num(e.valorRepassado as never);
  const declaradaEm = e.declaracaoNaoVinculoEm as Date | null;
  return {
    exercicio: e.exercicio as number,
    vereadorId: s(e.vereadorId),
    area: s(e.area),
    numeroLoa: s(e.numeroLoa),
    objeto: s(e.objeto),
    valor: valor == null ? "" : valor.toLocaleString("pt-BR", { minimumFractionDigits: 2 }),
    orgaoExecutor: s(e.orgaoExecutor),
    localidade: s(e.localidade),
    regiao: s(e.regiao),
    cronograma: s(e.cronograma),
    instrumentos: s(e.instrumentos),
    planoTrabalhoUrl: s(e.planoTrabalhoUrl),
    relatorioGestaoUrl: s(e.relatorioGestaoUrl),
    beneficiarioNome: s(e.beneficiarioNome),
    beneficiarioCnpj: formatarCnpj(e.beneficiarioCnpj as string | null),
    dataRecurso: data ? data.toISOString().slice(0, 10) : "",
    gestorResponsavel: s(e.gestorResponsavel),
    gnd: s(e.gnd),
    banco: s(e.banco),
    agencia: s(e.agencia),
    conta: s(e.conta),
    anuenciaSus: s(e.anuenciaSus) || "NAO_SE_APLICA",
    unidadeParlamentar: s(e.unidadeParlamentar),
    atoAprovacao: s(e.atoAprovacao) || "LOA",
    leiAprovacao: s(e.leiAprovacao),
    acaoOrcamentaria: s(e.acaoOrcamentaria),
    processoAdministrativo: s(e.processoAdministrativo),
    naturezaJuridica: s(e.naturezaJuridica),
    municipioRecebedor: s(e.municipioRecebedor),
    municipioRecebedorCnpj: formatarCnpj(e.municipioRecebedorCnpj as string | null),
    tipo: s(e.tipo) || "INDIVIDUAL",
    origem: s(e.origem) || "MUNICIPAL",
    formaRepasse: s(e.formaRepasse),
    funcaoGoverno: s(e.funcaoGoverno),
    valorRepassado: repassado == null ? "" : repassado.toLocaleString("pt-BR", { minimumFractionDigits: 2 }),
    dataInicioPrevista: dia(e.dataInicioPrevista),
    dataFimPrevista: dia(e.dataFimPrevista),
    declaracaoNaoVinculo: !!declaradaEm,
    declaracaoNaoVinculoInfo: declaradaEm ? `Declarada por ${s(e.declaracaoNaoVinculoPor) || "—"} em ${formatarData(declaradaEm)}` : "",
  };
}

export const valoresVazios = (exercicio: number, vereadorId: string): ValoresEmenda => ({
  exercicio,
  vereadorId,
  area: "",
  numeroLoa: "",
  objeto: "",
  valor: "",
  orgaoExecutor: "",
  localidade: "",
  regiao: "",
  cronograma: "",
  instrumentos: "",
  planoTrabalhoUrl: "",
  relatorioGestaoUrl: "",
  beneficiarioNome: "",
  beneficiarioCnpj: "",
  dataRecurso: "",
  gestorResponsavel: "",
  gnd: "",
  banco: "",
  agencia: "",
  conta: "",
  anuenciaSus: "NAO_SE_APLICA",
  unidadeParlamentar: "",
  atoAprovacao: "LOA",
  leiAprovacao: "",
  acaoOrcamentaria: "",
  processoAdministrativo: "",
  naturezaJuridica: "",
  municipioRecebedor: "",
  municipioRecebedorCnpj: "",
  tipo: "INDIVIDUAL",
  origem: "MUNICIPAL",
  formaRepasse: "",
  funcaoGoverno: "",
  valorRepassado: "",
  dataInicioPrevista: "",
  dataFimPrevista: "",
  declaracaoNaoVinculo: false,
  declaracaoNaoVinculoInfo: "",
});

/** Opções do formulário vindas da configuração da Câmara. */
export function opcoesDoFormulario(c: {
  emendaCamposPntp: boolean;
  declaracaoNaoVinculo: boolean;
  municipio: string;
  uf: string;
  cnpjMunicipio: string | null;
}) {
  return {
    camposPntp: c.emendaCamposPntp,
    declaracaoNaoVinculo: c.declaracaoNaoVinculo,
    municipioPadrao: `${c.municipio}/${c.uf}`,
    cnpjMunicipioPadrao: formatarCnpj(c.cnpjMunicipio),
  };
}
