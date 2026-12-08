import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeGerenciarVereadores } from "@/lib/permissoes";
import { adicionarVereador, alternarAtivo } from "./acoes";

export default async function Vereadores() {
  const sessao = await exigirSessao();
  if (!podeGerenciarVereadores(sessao)) redirect("/emendas");

  const vereadores = await prisma.vereador.findMany({
    where: { camaraId: sessao.camaraId },
    include: { _count: { select: { emendas: true } } },
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Vereadores</h1>
      <form action={adicionarVereador} className="cartao flex flex-wrap items-end gap-3">
        <div className="min-w-60 flex-1">
          <label className="rotulo" htmlFor="nome">Nome</label>
          <input id="nome" name="nome" required className="campo" />
        </div>
        <div className="w-32">
          <label className="rotulo" htmlFor="partido">Partido</label>
          <input id="partido" name="partido" required className="campo" />
        </div>
        <button className="botao">Adicionar</button>
      </form>
      <div className="cartao p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Nome</th>
              <th className="px-4 py-3 font-medium">Partido</th>
              <th className="px-4 py-3 font-medium">Emendas</th>
              <th className="px-4 py-3 font-medium">Situação</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {vereadores.map((v) => (
              <tr key={v.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3">{v.nome}</td>
                <td className="px-4 py-3">{v.partido}</td>
                <td className="px-4 py-3">{v._count.emendas}</td>
                <td className="px-4 py-3">{v.ativo ? "Em mandato" : "Inativo"}</td>
                <td className="px-4 py-3 text-right">
                  <form action={alternarAtivo.bind(null, v.id)}>
                    <button className="text-marca hover:underline">{v.ativo ? "Inativar" : "Reativar"}</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
