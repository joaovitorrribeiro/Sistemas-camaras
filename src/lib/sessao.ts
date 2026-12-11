import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SignJWT, jwtVerify } from "jose";
import type { PerfilChave } from "./rotulos";
import { prisma } from "./db";
import { acessosDoPerfil, type MapaAcessos } from "./acessos";

const NOME_COOKIE = "sessao";
const DURACAO_SEGUNDOS = 60 * 60 * 8; // um expediente

export interface Sessao {
  usuarioId: string;
  camaraId: string;
  perfil: PerfilChave;
  vereadorId: string | null;
  nome: string;
  /** Senha provisória: precisa trocar antes de usar o sistema */
  trocarSenha?: boolean;
  /** O que o perfil pode fazer nesta Câmara (lido do banco a cada requisição, fora do cookie) */
  acessos?: MapaAcessos;
}

function chave() {
  const segredo = process.env.SESSION_SECRET;
  if (!segredo || segredo.length < 32) {
    throw new Error("Defina SESSION_SECRET no .env com pelo menos 32 caracteres.");
  }
  return new TextEncoder().encode(segredo);
}

export async function criarSessao(dados: Sessao) {
  const token = await new SignJWT({ ...dados })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DURACAO_SEGUNDOS}s`)
    .sign(chave());

  (await cookies()).set(NOME_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SEGUNDOS,
  });
}

export async function encerrarSessao() {
  (await cookies()).delete(NOME_COOKIE);
}

/**
 * Lê a sessão do cookie (uma vez por requisição) e confere o usuário no banco:
 * quem foi desativado sai na hora, e mudança de perfil ou de gabinete vale no próximo clique.
 */
export const lerSessao = cache(async (): Promise<Sessao | null> => {
  const token = (await cookies()).get(NOME_COOKIE)?.value;
  if (!token) return null;
  let dados: Sessao;
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    dados = payload as unknown as Sessao;
  } catch {
    return null;
  }
  const u = await prisma.usuario.findUnique({
    where: { id: dados.usuarioId },
    select: { camaraId: true, perfil: true, vereadorId: true, nome: true, ativo: true, trocarSenha: true, camara: { select: { acessosPerfis: true } } },
  });
  if (!u || !u.ativo || u.camaraId !== dados.camaraId) return null;
  return { usuarioId: dados.usuarioId, camaraId: u.camaraId, perfil: u.perfil, vereadorId: u.vereadorId, nome: u.nome, trocarSenha: u.trocarSenha, acessos: acessosDoPerfil(u.perfil, u.camara.acessosPerfis) };
});

/** Exige login; redireciona para /login se não houver sessão. */
export async function exigirSessao(): Promise<Sessao> {
  const sessao = await lerSessao();
  if (!sessao) redirect("/login");
  return sessao;
}
