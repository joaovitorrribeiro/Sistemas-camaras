import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { identificacaoProposicao } from "@/lib/rotulos";
import { FormularioSimulador } from "./FormularioSimulador";

// Página de TESTE que faz o papel do Gov.br enquanto a Câmara não tem credenciais.
export default async function SimuladorAssinatura({ searchParams }: PageProps<"/assinatura/simulador">) {
  const sessao = await exigirSessao();
  const { state } = await searchParams;
  const sol = typeof state === "string" ? await prisma.solicitacaoAssinatura.findUnique({ where: { state }, include: { proposicao: true } }) : null;
  if (!sol || sol.usuarioId !== sessao.usuarioId || sol.modo !== "SIMULACAO" || sol.usadaEm) redirect("/proposicoes");

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="cartao w-full max-w-md space-y-5">
        <div className="rounded-md border-2 border-dashed border-amber-400 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <strong>Simulação.</strong> Esta tela faz o papel do Gov.br só para testar o sistema.
          O PDF sai com uma assinatura de teste, <strong>sem valor jurídico</strong>.
        </div>
        <div>
          <h1 className="text-xl font-semibold">Autorizar assinatura</h1>
          <p className="mt-1 text-sm text-slate-600">
            {sessao.nome}, você vai assinar: <strong>{identificacaoProposicao(sol.proposicao)}</strong>
          </p>
          {sol.proposicao.ementa && <p className="mt-2 text-sm italic text-slate-600">{sol.proposicao.ementa}</p>}
        </div>
        <FormularioSimulador state={sol.state} />
      </div>
    </main>
  );
}
