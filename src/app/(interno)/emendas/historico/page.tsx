import Link from "next/link";
import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/sessao";
import { podeMudarSituacao } from "@/lib/permissoes";
import { ImportadorHistorico } from "@/components/emendas/ImportadorHistorico";

export default async function ImportarHistorico() {
  const sessao = await exigirSessao();
  if (!podeMudarSituacao(sessao)) redirect("/emendas");
  const ano = new Date().getFullYear();
  return (
    <div className="space-y-6">
      <div>
        <Link href="/emendas" className="text-sm text-marca hover:underline">← Emendas</Link>
        <h1 className="mt-2 text-2xl font-semibold">Importar emendas de anos anteriores</h1>
        <p className="max-w-3xl text-sm text-slate-600">
          O PNTP pede série histórica de 3 anos ({ano - 3} a {ano - 1}, além de {ano}). Traga as emendas antigas numa planilha, uma linha
          por emenda. O autor é procurado pelo nome; quem não estiver no sistema entra como vereador inativo. Depois, complete os
          demais campos em cada emenda, se quiser.
        </p>
      </div>
      <ImportadorHistorico />
    </div>
  );
}
