import type { ValoresEmenda } from "@/components/FormularioEmenda";
import { num } from "@/lib/emendas";
import { formatarCnpj } from "@/lib/cnpj";

type EmendaDoBanco = Record<string, unknown>;

const s = (v: unknown) => (v == null ? "" : String(v));

/** Converte a emenda do banco para os valores iniciais do formulário. */
export function valoresDoFormulario(e: EmendaDoBanco): ValoresEmenda {
  const valor = num(e.valor as never);
  const data = e.dataRecurso as Date | null;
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
});
