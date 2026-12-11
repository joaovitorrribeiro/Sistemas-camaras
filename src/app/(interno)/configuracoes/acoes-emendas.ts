"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeConfigurarBase } from "@/lib/permissoes";
import { cnpjValido, somenteDigitos } from "@/lib/cnpj";
import { lerValorReais } from "@/lib/validacao-emenda";

async function exigirConfigurador() {
  const sessao = await exigirSessao();
  if (!podeConfigurarBase(sessao)) throw new Error("Sem permissão");
  return sessao;
}

export interface EstadoConfigEmendas {
  erro?: string;
  ok?: string;
}

const ligado = (form: FormData, campo: string) => form.get(campo) === "on";

/** Emendas e portal da transparência: cada item do PNTP e da IN liga e desliga por Câmara. */
export async function salvarEmendasPortal(_: EstadoConfigEmendas, form: FormData): Promise<EstadoConfigEmendas> {
  const sessao = await exigirConfigurador();
  const cnpj = somenteDigitos(String(form.get("cnpjMunicipio") ?? ""));
  if (cnpj && !cnpjValido(cnpj)) return { erro: "CNPJ da Prefeitura inválido." };
  const pct = lerValorReais(String(form.get("percentualTetoEmendas") ?? "1,55"));
  if (!Number.isFinite(pct) || pct <= 0 || pct > 10) return { erro: "Percentual do teto inválido (ex.: 1,55)." };
  const saude = Number(form.get("percentualSaudeEmendas") ?? 50);
  if (!Number.isInteger(saude) || saude < 0 || saude > 100) return { erro: "Percentual da saúde deve ficar entre 0 e 100." };
  const anos = Number(form.get("portalAnosHistorico") ?? 3);
  if (!Number.isInteger(anos) || anos < 0 || anos > 10) return { erro: "Anos de histórico: de 0 a 10." };

  await prisma.camara.update({
    where: { id: sessao.camaraId },
    data: {
      cnpjMunicipio: cnpj || null,
      mostrarExecucaoPublica: ligado(form, "mostrarExecucao"),
      emendaCamposPntp: ligado(form, "emendaCamposPntp"),
      portalFiltros: ligado(form, "portalFiltros"),
      portalDetalhe: ligado(form, "portalDetalhe"),
      execucaoPorEmpenho: ligado(form, "execucaoPorEmpenho"),
      portalDeclaracao: ligado(form, "portalDeclaracao"),
      portalAnosHistorico: anos,
      alertaTetoEmendas: ligado(form, "alertaTetoEmendas"),
      percentualTetoEmendas: pct,
      percentualSaudeEmendas: saude,
      alertaRelatorioGestao: ligado(form, "alertaRelatorioGestao"),
      declaracaoNaoVinculo: ligado(form, "declaracaoNaoVinculo"),
    },
  });
  revalidatePath("/configuracoes");
  revalidatePath("/emendas");
  return { ok: "Opções salvas." };
}

/** RCL do ano anterior, usada no teto das emendas de cada exercício. Valor vazio apaga. */
export async function salvarRcl(_: EstadoConfigEmendas, form: FormData): Promise<EstadoConfigEmendas> {
  const sessao = await exigirConfigurador();
  const exercicio = Number(form.get("exercicio"));
  if (!Number.isInteger(exercicio) || exercicio < 2020 || exercicio > 2100) return { erro: "Exercício inválido." };
  const texto = String(form.get("rcl") ?? "").trim();
  const chave = { camaraId_exercicio: { camaraId: sessao.camaraId, exercicio } };
  if (!texto) {
    await prisma.rclEmendas.deleteMany({ where: { camaraId: sessao.camaraId, exercicio } });
    revalidatePath("/configuracoes");
    return { ok: `RCL de ${exercicio} apagada.` };
  }
  const rcl = lerValorReais(texto);
  if (!Number.isFinite(rcl) || rcl <= 0) return { erro: "Informe a RCL em reais (ex.: 85.000.000,00)." };
  await prisma.rclEmendas.upsert({
    where: chave,
    create: { camaraId: sessao.camaraId, exercicio, rcl },
    update: { rcl },
  });
  revalidatePath("/configuracoes");
  revalidatePath("/emendas");
  return { ok: `RCL das emendas de ${exercicio} salva.` };
}
