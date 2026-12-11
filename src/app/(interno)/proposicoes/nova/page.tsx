import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { gerenciaProposicoes, podeCriarProposicao } from "@/lib/permissoes";
import { TIPOS_PROPOSICAO, valorDoTipo } from "@/lib/rotulos";
import { criarProposicao } from "../acoes";

export default async function NovaProposicao() {
  const sessao = await exigirSessao();
  if (!podeCriarProposicao(sessao)) redirect("/proposicoes");
  const vereadores = await prisma.vereador.findMany({
    where: { camaraId: sessao.camaraId, ativo: true, ...(gerenciaProposicoes(sessao) ? {} : { id: sessao.vereadorId ?? "-" }) },
    orderBy: { nome: "asc" },
  });
  // Tipos criados pela própria Câmara em "Base da Câmara > Modelos de documento"
  const proprios = await prisma.modeloDocumento.findMany({
    where: { camaraId: sessao.camaraId, tipo: "OUTRO", ativo: true },
    orderBy: { nome: "asc" },
  });

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div>
        <Link href="/proposicoes" className="text-sm text-marca hover:underline">← Proposições</Link>
        <h1 className="mt-2 text-2xl font-semibold">Nova proposição</h1>
        <p className="text-sm text-slate-600">O documento começa no modelo oficial da Câmara. No editor, a IA redige a partir da sua ideia.</p>
      </div>
      <form action={criarProposicao} className="cartao space-y-4">
        <div>
          <label className="rotulo" htmlFor="tipo">Tipo</label>
          <select id="tipo" name="tipo" required className="campo" defaultValue="INDICACAO">
            {Object.entries(TIPOS_PROPOSICAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            {proprios.length > 0 && (
              <optgroup label="Modelos próprios da Câmara">
                {proprios.map((m) => <option key={m.id} value={valorDoTipo("OUTRO", m.nome)}>{m.nome}</option>)}
              </optgroup>
            )}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="autorId">Autor</label>
          <select id="autorId" name="autorId" required className="campo">
            {vereadores.map((v) => <option key={v.id} value={v.id}>{v.nome} ({v.partido})</option>)}
          </select>
        </div>
        <button className="botao">Abrir no editor</button>
      </form>
    </div>
  );
}
