"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";

export interface EstadoSimulador {
  erro?: string;
  ir?: string; // endereço de retorno: o navegador vai até lá como faria vindo do Gov.br
}

/** O simulador imita o passo do Gov.br em que o usuário confirma com o código recebido no celular. */
export async function autorizarSimulacao(state: string, _anterior: EstadoSimulador, form: FormData): Promise<EstadoSimulador> {
  const sessao = await exigirSessao();
  const sol = await prisma.solicitacaoAssinatura.findUnique({ where: { state } });
  if (!sol || sol.usuarioId !== sessao.usuarioId || sol.modo !== "SIMULACAO") redirect("/proposicoes");
  if (form.get("cancelar")) return { ir: `/assinatura/govbr/retorno?state=${state}&error=access_denied` };
  if (String(form.get("codigo") ?? "").trim() !== "12345") return { erro: "Código incorreto. No simulador, o código é 12345." };
  return { ir: `/assinatura/govbr/retorno?state=${state}&code=simulado` };
}
