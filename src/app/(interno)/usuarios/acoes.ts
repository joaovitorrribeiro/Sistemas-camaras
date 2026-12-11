"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeGerenciarUsuarios } from "@/lib/permissoes";
import { exigeGabinete, gerarSenhaProvisoria, validarUsuario } from "@/lib/usuarios";
import type { PerfilChave } from "@/lib/rotulos";
import { acessosDoFormulario } from "@/lib/acessos";
import { Prisma } from "@/generated/prisma/client";

export interface EstadoUsuario {
  erro?: string;
  erros?: Record<string, string>;
  ok?: string;
  /** Mostrada uma única vez, para o administrador passar ao usuário */
  senhaProvisoria?: string;
}

async function exigirAdmin() {
  const sessao = await exigirSessao();
  if (!podeGerenciarUsuarios(sessao)) throw new Error("Sem permissão");
  return sessao;
}

function lerDados(form: FormData) {
  return {
    nome: String(form.get("nome") ?? "").replace(/\s+/g, " ").trim(),
    email: String(form.get("email") ?? "").trim().toLowerCase(),
    perfil: String(form.get("perfil") ?? ""),
    vereadorId: String(form.get("vereadorId") ?? ""),
  };
}

async function contexto(camaraId: string, email: string) {
  const [usuarios, vereadores, outro] = await Promise.all([
    prisma.usuario.findMany({ where: { camaraId }, select: { id: true, email: true, perfil: true, vereadorId: true, ativo: true } }),
    prisma.vereador.findMany({ where: { camaraId }, select: { id: true } }),
    prisma.usuario.findFirst({ where: { email, camaraId: { not: camaraId } }, select: { id: true } }),
  ]);
  return { usuarios, vereadoresIds: vereadores.map((v) => v.id), emailEmOutraCamara: !!outro };
}

export async function criarUsuario(_: EstadoUsuario, form: FormData): Promise<EstadoUsuario> {
  const sessao = await exigirAdmin();
  const d = lerDados(form);
  const erros = validarUsuario(d, await contexto(sessao.camaraId, d.email));
  if (Object.keys(erros).length) return { erro: "Confira os campos destacados.", erros };

  const senha = gerarSenhaProvisoria();
  const perfil = d.perfil as PerfilChave;
  try {
    await prisma.usuario.create({
      data: {
        camaraId: sessao.camaraId,
        nome: d.nome,
        email: d.email,
        perfil,
        vereadorId: exigeGabinete(perfil) ? d.vereadorId : null,
        senhaHash: await bcrypt.hash(senha, 10),
        trocarSenha: true,
      },
    });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") return { erro: "Já existe um usuário com este e-mail.", erros: { email: "E-mail em uso." } };
    throw e;
  }
  revalidatePath("/usuarios");
  return { ok: `Usuário ${d.nome} criado.`, senhaProvisoria: senha };
}

export async function atualizarUsuario(id: string, _: EstadoUsuario, form: FormData): Promise<EstadoUsuario> {
  const sessao = await exigirAdmin();
  const atual = await prisma.usuario.findFirst({ where: { id, camaraId: sessao.camaraId } });
  if (!atual) return { erro: "Usuário não encontrado." };
  const d = lerDados(form);
  const erros = validarUsuario(d, { ...(await contexto(sessao.camaraId, d.email)), editandoId: id });
  if (Object.keys(erros).length) return { erro: "Confira os campos destacados.", erros };
  const perfil = d.perfil as PerfilChave;
  await prisma.usuario.update({
    where: { id },
    data: { nome: d.nome, email: d.email, perfil, vereadorId: exigeGabinete(perfil) ? d.vereadorId : null },
  });
  revalidatePath("/usuarios");
  return { ok: "Alterações salvas. Valem a partir do próximo clique do usuário." };
}

export async function alternarAtivoUsuario(id: string) {
  const sessao = await exigirAdmin();
  if (id === sessao.usuarioId) return; // não desativa a si mesmo
  const u = await prisma.usuario.findFirst({ where: { id, camaraId: sessao.camaraId } });
  if (!u) return;
  await prisma.usuario.update({ where: { id }, data: { ativo: !u.ativo } });
  revalidatePath("/usuarios");
}

export async function redefinirSenha(id: string, _: EstadoUsuario): Promise<EstadoUsuario> {
  const sessao = await exigirAdmin();
  const u = await prisma.usuario.findFirst({ where: { id, camaraId: sessao.camaraId } });
  if (!u) return { erro: "Usuário não encontrado." };
  const senha = gerarSenhaProvisoria();
  await prisma.usuario.update({ where: { id }, data: { senhaHash: await bcrypt.hash(senha, 10), trocarSenha: true } });
  return { ok: "Senha redefinida.", senhaProvisoria: senha };
}

export interface EstadoAcessos {
  ok?: string;
  erro?: string;
}

/** Grava a tabela "Acessos por perfil" (só o administrador). */
export async function salvarAcessosPerfis(_: EstadoAcessos, form: FormData): Promise<EstadoAcessos> {
  const sessao = await exigirAdmin();
  const restaurar = form.get("restaurar") === "1";
  await prisma.camara.update({
    where: { id: sessao.camaraId },
    data: { acessosPerfis: restaurar ? Prisma.DbNull : acessosDoFormulario(form) },
  });
  revalidatePath("/", "layout");
  return { ok: restaurar ? "Padrões restaurados." : "Acessos salvos. Valem no próximo clique de cada usuário." };
}
