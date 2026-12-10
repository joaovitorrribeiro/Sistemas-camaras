import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeGerenciarUsuarios } from "@/lib/permissoes";
import { PERFIS, formatarData } from "@/lib/rotulos";
import { BotaoRedefinirSenha, FormularioUsuario } from "@/components/FormularioUsuario";
import { alternarAtivoUsuario, atualizarUsuario, criarUsuario, redefinirSenha } from "./acoes";

export default async function Usuarios() {
  const sessao = await exigirSessao();
  if (!podeGerenciarUsuarios(sessao)) redirect("/proposicoes");

  const [usuarios, vereadores] = await Promise.all([
    prisma.usuario.findMany({
      where: { camaraId: sessao.camaraId },
      include: { vereador: { select: { nome: true } } },
      orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    }),
    prisma.vereador.findMany({
      where: { camaraId: sessao.camaraId },
      select: { id: true, nome: true, partido: true, ativo: true },
      orderBy: { nome: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Usuários</h1>
        <p className="text-sm text-slate-600">
          Quem acessa o sistema nesta Câmara. Vereador e assessor ficam ligados a um vereador e só veem o que é do gabinete dele.
        </p>
      </div>

      <section className="cartao space-y-3">
        <h2 className="font-semibold">Novo usuário</h2>
        <FormularioUsuario acao={criarUsuario} vereadores={vereadores} textoBotao="Criar usuário" />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Usuários cadastrados ({usuarios.length})</h2>
        {usuarios.map((u) => (
          <details key={u.id} className={`cartao ${u.ativo ? "" : "opacity-60"}`}>
            <summary className="flex cursor-pointer flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium">{u.nome}</span>
              <span className="rounded bg-slate-100 px-2 py-0.5 text-xs">{PERFIS[u.perfil]}</span>
              {u.vereador && <span className="text-sm text-slate-600">Gabinete: {u.vereador.nome}</span>}
              <span className="text-sm text-slate-500">{u.email}</span>
              {!u.ativo && <span className="text-xs font-medium text-red-700">Desativado</span>}
              {u.trocarSenha && u.ativo && <span className="text-xs text-amber-700">Ainda não criou a própria senha</span>}
            </summary>
            <div className="mt-4 space-y-4">
              <FormularioUsuario
                acao={atualizarUsuario.bind(null, u.id)}
                vereadores={vereadores}
                valores={{ nome: u.nome, email: u.email, perfil: u.perfil, vereadorId: u.vereadorId }}
                textoBotao="Salvar alterações"
              />
              <div className="flex flex-wrap items-start gap-4 border-t border-slate-100 pt-3">
                <BotaoRedefinirSenha acao={redefinirSenha.bind(null, u.id)} />
                {u.id !== sessao.usuarioId && (
                  <form action={alternarAtivoUsuario.bind(null, u.id)}>
                    <button className={u.ativo ? "botao-secundario text-red-700" : "botao-secundario"}>
                      {u.ativo ? "Desativar acesso" : "Reativar acesso"}
                    </button>
                  </form>
                )}
                <p className="text-xs text-slate-500">Cadastrado em {formatarData(u.criadoEm)}</p>
              </div>
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
