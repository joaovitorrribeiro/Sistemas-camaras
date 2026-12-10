import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { lerSessao } from "@/lib/sessao";
import { podeConfigurarBase } from "@/lib/permissoes";
import { enderecoDoSistema } from "@/lib/assinatura/servico";
import { cifrar } from "@/lib/assinatura/segredo";
import { configMeet, trocarCodigoGoogle } from "@/lib/reunioes/servicos";

// Volta do Google: guarda (cifrada) a autorização para buscar as transcrições do Meet depois das reuniões.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const sessao = await lerSessao();
  if (!sessao) redirect("/login");
  if (!podeConfigurarBase(sessao)) redirect("/reunioes");
  const jar = await cookies();
  const esperado = jar.get("meet_state")?.value;
  jar.delete({ name: "meet_state", path: "/reunioes/google" });
  const voltar = (r: string): never => redirect(`/configuracoes?meet=${r}#reunioes`);
  if (!esperado || url.searchParams.get("state") !== esperado) voltar("erro");
  const code = url.searchParams.get("code");
  if (!code) voltar("cancelado");

  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });
  const cfg = configMeet(camara);
  if (!cfg.clientId || !cfg.clientSecret) voltar("sem-credenciais");
  let resultado: Awaited<ReturnType<typeof trocarCodigoGoogle>>;
  try {
    resultado = await trocarCodigoGoogle({ clientId: cfg.clientId!, clientSecret: cfg.clientSecret!, redirectUri: `${await enderecoDoSistema()}/reunioes/google/retorno`, code: code! });
  } catch {
    voltar("erro");
  }
  if (!resultado!.refreshToken) voltar("sem-permissao-offline");
  await prisma.camara.update({
    where: { id: sessao.camaraId },
    data: { meetRefreshToken: cifrar(resultado!.refreshToken!), meetContaEmail: resultado!.email },
  });
  voltar("ok");
}
