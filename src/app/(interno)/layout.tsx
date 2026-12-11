import Link from "next/link";
import { exigirSessao } from "@/lib/sessao";
import { prisma } from "@/lib/db";
import { PERFIS } from "@/lib/rotulos";
import { podeConfigurarBase, podeGerenciarUsuarios, podeGerenciarVereadores, podePerguntarIa, podeVerPauta, podeVerReunioes } from "@/lib/permissoes";
import { redirect } from "next/navigation";
import { sair } from "../login/acoes";

export default async function LayoutInterno({ children }: LayoutProps<"/">) {
  const sessao = await exigirSessao();
  // Senha provisória: primeiro cria a senha pessoal
  if (sessao.trocarSenha) redirect("/trocar-senha");
  const [camara, vereador] = await Promise.all([
    prisma.camara.findUnique({ where: { id: sessao.camaraId } }),
    sessao.perfil === "ASSESSOR" && sessao.vereadorId
      ? prisma.vereador.findUnique({ where: { id: sessao.vereadorId }, select: { nome: true } })
      : null,
  ]);

  return (
    <div className="flex flex-1 flex-col">
      <header className="bg-marca text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
          <Link href="/proposicoes" className="font-semibold">
            {camara?.nome ?? "Câmara"}
          </Link>
          <nav className="flex gap-4 text-sm text-white/85">
            <Link href="/proposicoes" className="hover:text-white">Proposições</Link>
            {podeVerPauta(sessao) && <Link href="/pauta" className="hover:text-white">Pauta</Link>}
            {podeVerReunioes(sessao) && <Link href="/reunioes" className="hover:text-white">Reuniões e atas</Link>}
            <Link href="/emendas" className="hover:text-white">Emendas</Link>
            {podePerguntarIa(sessao) && <Link href="/pergunte" className="hover:text-white">Pergunte à IA</Link>}
            {podeGerenciarVereadores(sessao) && (
              <Link href="/vereadores" className="hover:text-white">Vereadores</Link>
            )}
            {podeConfigurarBase(sessao) && (
              <Link href="/configuracoes" className="hover:text-white">Base da Câmara</Link>
            )}
            {podeGerenciarUsuarios(sessao) && (
              <Link href="/usuarios" className="hover:text-white">Usuários</Link>
            )}
            {camara && (
              <Link href={`/transparencia/${camara.slug}`} target="_blank" className="hover:text-white">
                Painel público ↗
              </Link>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-white/85">
              <Link href="/trocar-senha" title="Trocar minha senha" className="hover:text-white hover:underline">
                {sessao.nome} · {PERFIS[sessao.perfil]}
                {vereador && ` de ${vereador.nome}`}
              </Link>
            </span>
            <form action={sair}>
              <button className="rounded border border-white/40 px-2 py-1 hover:bg-white/10">Sair</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">{children}</main>
    </div>
  );
}
