import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { podeConfigurarBase } from "@/lib/permissoes";
import { enderecoDoSistema } from "@/lib/assinatura/servico";
import { configMeet, urlAutorizacaoGoogle } from "@/lib/reunioes/servicos";

// Leva o administrador ao Google para autorizar a leitura das reuniões do Meet da conta da Câmara.
export async function GET() {
  const sessao = await lerSessao();
  if (!sessao) redirect("/login");
  if (!podeConfigurarBase(sessao)) redirect("/reunioes");
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });
  const cfg = configMeet(camara);
  if (!cfg.clientId || !cfg.clientSecret) redirect("/configuracoes?meet=sem-credenciais#reunioes");
  const state = randomBytes(24).toString("base64url");
  (await cookies()).set("meet_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/reunioes/google" });
  redirect(urlAutorizacaoGoogle({ clientId: cfg.clientId, redirectUri: `${await enderecoDoSistema()}/reunioes/google/retorno`, state }));
}
