import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { SignJWT, jwtVerify } from "jose";
import type { PerfilChave } from "./rotulos";

const NOME_COOKIE = "sessao";
const DURACAO_SEGUNDOS = 60 * 60 * 8; // um expediente

export interface Sessao {
  usuarioId: string;
  camaraId: string;
  perfil: PerfilChave;
  vereadorId: string | null;
  nome: string;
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

/** Lê a sessão do cookie (uma vez por requisição). */
export const lerSessao = cache(async (): Promise<Sessao | null> => {
  const token = (await cookies()).get(NOME_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, chave(), { algorithms: ["HS256"] });
    return payload as unknown as Sessao;
  } catch {
    return null;
  }
});

/** Exige login; redireciona para /login se não houver sessão. */
export async function exigirSessao(): Promise<Sessao> {
  const sessao = await lerSessao();
  if (!sessao) redirect("/login");
  return sessao;
}
