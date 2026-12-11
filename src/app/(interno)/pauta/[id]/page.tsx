import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeMontarPauta, podeVerPauta, veTodasProposicoes } from "@/lib/permissoes";
import { SITUACOES_PROPOSICAO, identificacaoProposicao } from "@/lib/rotulos";
import { RESULTADOS_PAUTA } from "@/lib/pauta-ciclo";
import { SeloSituacao, COR_SITUACAO_PROPOSICAO } from "@/components/SeloSituacao";
import { desfazerPauta, salvarTextoPauta } from "../acoes";

export default async function PautaGuardada({ params }: PageProps<"/pauta/[id]">) {
  const sessao = await exigirSessao();
  if (!podeVerPauta(sessao)) redirect("/proposicoes");
  const montar = podeMontarPauta(sessao);
  const veTodas = veTodasProposicoes(sessao);
  const { id } = await params;
  const pauta = await prisma.pauta.findFirst({
    where: { id, camaraId: sessao.camaraId },
    include: { reuniao: { select: { id: true, titulo: true } }, criadaPor: { select: { nome: true } }, itens: { orderBy: { ordem: "asc" }, include: { proposicao: { include: { autor: true } } } } },
  });
  if (!pauta) notFound();
  const semResultado = pauta.itens.every((i) => !i.resultado);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/pauta" className="text-sm text-marca hover:underline">← Pauta</Link>
        <h1 className="mt-1 text-2xl font-semibold">{pauta.sessao}</h1>
        <p className="text-sm text-slate-600">
          {pauta.data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "long" })} · guardada por {pauta.criadaPor.nome}
          {pauta.reuniao ? (
            <> · reunião: <Link href={`/reunioes/${pauta.reuniao.id}`} className="text-marca hover:underline">{pauta.reuniao.titulo}</Link></>
          ) : (
            " · ainda não ligada a uma reunião (ligue na tela da reunião, em Reuniões e atas)"
          )}
        </p>
        {pauta.conferidaEm && (
          <p className="mt-1 text-sm text-emerald-700">
            Resultados conferidos em {pauta.conferidaEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}{pauta.conferidaPor && ` por ${pauta.conferidaPor}`}
          </p>
        )}
      </div>

      <div className="cartao p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">#</th>
              <th className="px-4 py-3 font-medium">Proposição</th>
              <th className="px-4 py-3 font-medium">Resultado</th>
              <th className="px-4 py-3 font-medium">Situação agora</th>
            </tr>
          </thead>
          <tbody>
            {pauta.itens.map((i) => (
              <tr key={i.id} className="border-b border-slate-100 last:border-0">
                <td className="px-4 py-3 text-slate-500">{i.ordem}</td>
                <td className="px-4 py-3">
                  {veTodas || i.proposicao.autorId === sessao.vereadorId ? (
                    <Link href={`/proposicoes/${i.proposicaoId}`} className="font-medium text-marca hover:underline">{identificacaoProposicao(i.proposicao)}</Link>
                  ) : (
                    <span className="font-medium">{identificacaoProposicao(i.proposicao)}</span>
                  )}
                  <span className="block text-xs text-slate-500">{i.proposicao.autor.nome} · {i.proposicao.ementa}</span>
                </td>
                <td className="px-4 py-3">{i.resultado ? RESULTADOS_PAUTA[i.resultado] : <span className="text-slate-500">—</span>}</td>
                <td className="px-4 py-3"><SeloSituacao texto={SITUACOES_PROPOSICAO[i.proposicao.situacao]} cor={COR_SITUACAO_PROPOSICAO[i.proposicao.situacao]} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!montar && (
        <div className="cartao">
          <h2 className="mb-2 font-semibold">Texto da pauta</h2>
          <pre className="whitespace-pre-wrap font-serif text-sm">{pauta.texto}</pre>
        </div>
      )}

      {montar && (
      <form action={salvarTextoPauta.bind(null, pauta.id)} className="cartao space-y-3">
        <div>
          <label className="rotulo" htmlFor="sessao">Sessão</label>
          <input id="sessao" name="sessao" defaultValue={pauta.sessao} className="campo" />
        </div>
        <div>
          <label className="rotulo" htmlFor="texto">Texto da pauta</label>
          <textarea id="texto" name="texto" rows={20} defaultValue={pauta.texto} className="campo font-serif" />
        </div>
        <button className="botao-secundario">Salvar pauta</button>
      </form>
      )}

      {montar && semResultado && (
        <form action={desfazerPauta.bind(null, pauta.id)}>
          <button className="text-sm text-red-700 hover:underline">Desfazer esta pauta (as proposições voltam para a fila)</button>
        </form>
      )}
    </div>
  );
}
