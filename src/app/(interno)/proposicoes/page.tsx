import Link from "next/link";
import { SeloSituacao, COR_SITUACAO_PROPOSICAO } from "@/components/SeloSituacao";
import { SeloAssinado } from "@/components/SeloAssinado";
import { incluirPdfAssinado, pdfAssinadoDe } from "@/lib/assinatura/servico";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { filtroProposicoes, podeCriarProposicao } from "@/lib/permissoes";
import { SITUACOES_PROPOSICAO, TIPOS_PROPOSICAO, formatarData, identificacaoProposicao, type TipoProposicaoChave } from "@/lib/rotulos";

export default async function Proposicoes({ searchParams }: PageProps<"/proposicoes">) {
  const sessao = await exigirSessao();
  const { tipo } = await searchParams;
  const filtroTipo = typeof tipo === "string" && (tipo in TIPOS_PROPOSICAO || tipo === "OUTRO") ? { tipo: tipo as TipoProposicaoChave } : {};

  const proposicoes = await prisma.proposicao.findMany({
    where: { camaraId: sessao.camaraId, ...filtroProposicoes(sessao), ...filtroTipo },
    include: { autor: true, ...incluirPdfAssinado },
    orderBy: { atualizadaEm: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Proposições</h1>
          <p className="text-sm text-slate-600">Redija, corrija e analise com a IA, no modelo da Câmara.</p>
        </div>
        <div className="flex items-center gap-3">
          <form className="flex gap-2">
            <select name="tipo" defaultValue={typeof tipo === "string" ? tipo : ""} className="campo w-auto">
              <option value="">Todos os tipos</option>
              {Object.entries(TIPOS_PROPOSICAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              <option value="OUTRO">Modelos próprios da Câmara</option>
            </select>
            <button className="botao-secundario">Filtrar</button>
          </form>
          {podeCriarProposicao(sessao) && <Link href="/proposicoes/nova" className="botao">Nova proposição</Link>}
        </div>
      </div>

      <div className="cartao overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Proposição</th>
              <th className="px-4 py-3 font-medium">Autor</th>
              <th className="px-4 py-3 font-medium">Ementa</th>
              <th className="px-4 py-3 font-medium">Situação</th>
              <th className="px-4 py-3 font-medium">Atualizada</th>
            </tr>
          </thead>
          <tbody>
            {proposicoes.map((p) => (
              <tr key={p.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link href={`/proposicoes/${p.id}`} className="text-marca hover:underline">{identificacaoProposicao(p)}</Link>
                </td>
                <td className="px-4 py-3">{p.autor.nome}</td>
                <td className="max-w-md truncate px-4 py-3" title={p.ementa}>{p.ementa || <span className="text-slate-400">sem ementa</span>}</td>
                <td className="px-4 py-3">
                  <span className="flex flex-wrap items-center gap-2"><SeloSituacao texto={SITUACOES_PROPOSICAO[p.situacao]} cor={COR_SITUACAO_PROPOSICAO[p.situacao]} /> <SeloAssinado pdf={pdfAssinadoDe(p)} /></span>
                </td>
                <td className="px-4 py-3">{formatarData(p.atualizadaEm)}</td>
              </tr>
            ))}
            {proposicoes.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-10 text-center text-slate-500">Nenhuma proposição ainda.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
