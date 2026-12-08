import { z } from "zod";
import { AREAS, ANUENCIAS_SUS, GNDS } from "./rotulos";
import { cnpjValido, somenteDigitos } from "./cnpj";

const textoOpcional = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

const chaves = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

/** Converte "1.234,56" ou "1234.56" em número. */
export function lerValorReais(v: string): number {
  const limpo = v.trim().replace(/[R$\s]/g, "");
  // "50.000" (milhar sem centavos) é cinquenta mil, não cinquenta
  const soMilhar = /^\d{1,3}(\.\d{3})+$/.test(limpo);
  const normalizado = limpo.includes(",") ? limpo.replace(/\./g, "").replace(",", ".") : soMilhar ? limpo.replace(/\./g, "") : limpo;
  return Number(normalizado);
}

export const esquemaEmenda = z.object({
  exercicio: z.coerce.number().int().min(2020).max(2100),
  vereadorId: z.string().min(1, "Escolha o vereador autor"),
  area: z.enum(chaves(AREAS), { message: "Escolha a área" }),
  numeroLoa: textoOpcional,
  objeto: z.string().trim().min(10, "Descreva o objeto da emenda"),
  valor: z
    .string()
    .transform(lerValorReais)
    .refine((n) => Number.isFinite(n) && n > 0, "Informe um valor válido"),
  orgaoExecutor: textoOpcional,
  localidade: textoOpcional,
  regiao: textoOpcional,
  cronograma: textoOpcional,
  instrumentos: textoOpcional,
  planoTrabalhoUrl: textoOpcional,
  relatorioGestaoUrl: textoOpcional,
  beneficiarioNome: textoOpcional,
  beneficiarioCnpj: textoOpcional
    .transform((v) => (v ? somenteDigitos(v) : null))
    .refine((v) => v == null || cnpjValido(v), "CNPJ inválido"),
  dataRecurso: textoOpcional.transform((v) => (v ? new Date(`${v}T12:00:00Z`) : null)),
  gestorResponsavel: textoOpcional,
  gnd: z
    .enum(chaves(GNDS))
    .or(z.literal(""))
    .optional()
    .transform((v) => (v ? v : null)),
  banco: textoOpcional,
  agencia: textoOpcional,
  conta: textoOpcional,
  anuenciaSus: z.enum(chaves(ANUENCIAS_SUS)).default("NAO_SE_APLICA"),
});

export type DadosEmenda = z.infer<typeof esquemaEmenda>;

export const esquemaExecucao = z.object({
  valorEmpenhado: textoOpcional.transform((v) => (v ? lerValorReais(v) : null)),
  valorLiquidado: textoOpcional.transform((v) => (v ? lerValorReais(v) : null)),
  valorPago: textoOpcional.transform((v) => (v ? lerValorReais(v) : null)),
  execucaoFonte: z.string().trim().min(3, "Informe a fonte (ex.: planilha da Prefeitura de 05/11)"),
});

/** Lê o FormData como objeto de strings. */
export function formParaObjeto(form: FormData): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string") obj[k] = v;
  return obj;
}
