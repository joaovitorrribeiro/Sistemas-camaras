"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { criarSessao, encerrarSessao } from "@/lib/sessao";

export async function entrar(_: { erro?: string }, form: FormData): Promise<{ erro?: string }> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const senha = String(form.get("senha") ?? "");
  if (!email || !senha) return { erro: "Informe e-mail e senha." };

  const usuario = await prisma.usuario.findUnique({ where: { email } });
  const senhaOk = usuario ? await bcrypt.compare(senha, usuario.senhaHash) : false;
  if (!usuario || !usuario.ativo || !senhaOk) return { erro: "E-mail ou senha incorretos." };

  await criarSessao({
    usuarioId: usuario.id,
    camaraId: usuario.camaraId,
    perfil: usuario.perfil,
    vereadorId: usuario.vereadorId,
    nome: usuario.nome,
  });
  redirect(usuario.trocarSenha ? "/trocar-senha" : "/proposicoes");
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}
