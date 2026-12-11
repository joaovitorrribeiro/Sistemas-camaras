import Link from "next/link";
import { SeloSituacao, COR_SITUACAO_PROPOSICAO } from "@/components/SeloSituacao";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeEditarProposicao, podeUsarIaNoEditor, veTodasProposicoes } from "@/lib/permissoes";
import { SITUACOES_PROPOSICAO, formatarDataHora, identificacaoProposicao } from "@/lib/rotulos";
import { situacaoCota } from "@/lib/ia/executar";
import { RESULTADOS_PAUTA } from "@/lib/pauta-ciclo";
import { EditorProposicao } from "@/components/EditorProposicao";
import { PainelAssinatura } from "@/components/PainelAssinatura";

export default async function PaginaProposicao({ params, searchParams }: PageProps<"/proposicoes/[id]">) {
  const sessao = await exigirSessao();
  const { id } = await params;
  const { assinatura, motivo } = await searchParams;
  const p = await prisma.proposicao.findFirst({
    where: { id, camaraId: sessao.camaraId },
    include: {
      autor: true,
      itensPauta: { include: { pauta: { select: { id: true, sessao: true, data: true, reuniao: { select: { id: true, titulo: true } } } } }, orderBy: { pauta: { data: "asc" } } },
      usosIa: { where: { sucesso: true }, include: { usuario: { select: { nome: true } } }, orderBy: { criadoEm: "desc" }, take: 10 },
    },
  });
  if (!p || (!veTodasProposicoes(sessao) && p.autorId !== sessao.vereadorId)) notFound();
  const [cota, camara] = await Promise.all([
    situacaoCota(sessao),
    prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId }, select: { numeracaoProtocolo: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/proposicoes" className="text-sm text-marca hover:underline">← Proposições</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold">{identificacaoProposicao(p)}</h1>
          <SeloSituacao texto={SITUACOES_PROPOSICAO[p.situacao]} cor={COR_SITUACAO_PROPOSICAO[p.situacao]} grande />
        </div>
        <p className="text-sm text-slate-600">Autor: {p.autor.nome} ({p.autor.partido})</p>
        {p.itensPauta.length > 0 && (
          <ul className="mt-1 space-y-0.5 text-sm text-slate-600">
            {p.itensPauta.map((i) => (
              <li key={i.id}>
                Pauta: {i.pauta.sessao}, {i.pauta.data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                {i.pauta.reuniao && <> · <Link href={`/reunioes/${i.pauta.reuniao.id}#pauta`} className="text-marca hover:underline">{i.pauta.reuniao.titulo}</Link></>}
                {" · "}
                {i.resultado ? RESULTADOS_PAUTA[i.resultado] : "aguardando resultado"}
              </li>
            ))}
          </ul>
        )}
      </div>

      <EditorProposicao
        id={p.id}
        ementaInicial={p.ementa}
        textoInicial={p.texto}
        podeEditar={podeEditarProposicao(sessao, p)}
        podeProtocolar={p.situacao === "RASCUNHO" && podeEditarProposicao(sessao, p)}
        usoInicial={{ usadas: cota.usadasUsuario, cota: cota.cotaUsuario }}
        numeracaoManual={camara.numeracaoProtocolo === "MANUAL"}
        podeUsarIa={podeUsarIaNoEditor(sessao)}
      />

      <PainelAssinatura
        sessao={sessao}
        proposicao={p}
        aviso={{ resultado: typeof assinatura === "string" ? assinatura : undefined, motivo: typeof motivo === "string" ? motivo : undefined }}
      />

      {p.usosIa.length > 0 && (
        <div className="cartao">
          <h2 className="mb-2 font-semibold">Uso da IA neste documento</h2>
          <ul className="space-y-1 text-sm text-slate-600">
            {p.usosIa.map((u) => (
              <li key={u.id}>{formatarDataHora(u.criadoEm)} · {u.usuario.nome} · {u.acao.toLowerCase()}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
