"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { erroSenha } from "@/lib/usuarios";

export async function trocarSenha(_: { erro?: string }, form: FormData): Promise<{ erro?: string }> {
  const sessao = await exigirSessao();
  const usuario = await prisma.usuario.findUniqueOrThrow({ where: { id: sessao.usuarioId } });
  const nova = String(form.get("nova") ?? "");
  const confirmacao = String(form.get("confirmacao") ?? "");

  // Quem já tem senha própria confirma a atual; no primeiro acesso, acabou de entrar com a provisória
  if (!usuario.trocarSenha) {
    const atual = String(form.get("atual") ?? "");
    if (!(await bcrypt.compare(atual, usuario.senhaHash))) return { erro: "Senha atual incorreta." };
  }
  const erro = erroSenha(nova, confirmacao);
  if (erro) return { erro };
  if (await bcrypt.compare(nova, usuario.senhaHash)) return { erro: "Escolha uma senha diferente da atual." };

  await prisma.usuario.update({
    where: { id: usuario.id },
    data: { senhaHash: await bcrypt.hash(nova, 10), trocarSenha: false },
  });
  redirect("/proposicoes");
}
