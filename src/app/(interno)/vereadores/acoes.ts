"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeGerenciarVereadores } from "@/lib/permissoes";

export async function adicionarVereador(form: FormData) {
  const sessao = await exigirSessao();
  if (!podeGerenciarVereadores(sessao)) return;
  const nome = String(form.get("nome") ?? "").trim();
  const partido = String(form.get("partido") ?? "").trim().toUpperCase();
  if (!nome || !partido) return;
  await prisma.vereador.create({ data: { camaraId: sessao.camaraId, nome, partido } });
  revalidatePath("/vereadores");
}

export async function alternarAtivo(vereadorId: string) {
  const sessao = await exigirSessao();
  if (!podeGerenciarVereadores(sessao)) return;
  const v = await prisma.vereador.findFirst({ where: { id: vereadorId, camaraId: sessao.camaraId } });
  if (!v) return;
  await prisma.vereador.update({ where: { id: v.id }, data: { ativo: !v.ativo } });
  revalidatePath("/vereadores");
}
