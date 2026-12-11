import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeMudarSituacao } from "@/lib/permissoes";
import { ImportadorExecucao } from "@/components/ImportadorExecucao";

export default async function ImportarExecucao() {
  const sessao = await exigirSessao();
  if (!podeMudarSituacao(sessao)) redirect("/emendas");
  const exercicios = (
    await prisma.emenda.findMany({
      where: { camaraId: sessao.camaraId, situacao: { in: ["APROVADA", "EM_EXECUCAO", "CONCLUIDA", "IMPEDIDA"] } },
      distinct: ["exercicio"],
      select: { exercicio: true },
      orderBy: { exercicio: "desc" },
    })
  ).map((x) => x.exercicio);
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId }, select: { execucaoPorEmpenho: true } });

  return (
    <div className="space-y-6">
      <div>
        <Link href="/emendas" className="text-sm text-marca hover:underline">← Emendas</Link>
        <h1 className="mt-2 text-2xl font-semibold">Importar execução da Prefeitura</h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Empenho, liquidação e pagamento são dados da Prefeitura. Peça a ela a planilha no modelo abaixo, em Excel (.xlsx) ou
          CSV, com o código da emenda (ou o número na LOA) e os valores. O sistema mostra o que vai mudar antes de gravar.
        </p>
      </div>
      {exercicios.length === 0 ? (
        <p className="cartao text-slate-600">Ainda não há emendas aprovadas para receber a execução.</p>
      ) : (
        <ImportadorExecucao exercicios={exercicios} porEmpenho={camara.execucaoPorEmpenho} />
      )}
    </div>
  );
}
