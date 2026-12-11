import Link from "next/link";
import { SeloSituacao, COR_SITUACAO_PROPOSICAO } from "@/components/SeloSituacao";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { ehGabinete, podeEditarProposicao } from "@/lib/permissoes";
import { SITUACOES_PROPOSICAO, formatarDataHora, identificacaoProposicao } from "@/lib/rotulos";
import { situacaoCota } from "@/lib/ia/executar";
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
      usosIa: { where: { sucesso: true }, include: { usuario: { select: { nome: true } } }, orderBy: { criadoEm: "desc" }, take: 10 },
    },
  });
  if (!p || (ehGabinete(sessao) && p.autorId !== sessao.vereadorId)) notFound();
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
      </div>

      <EditorProposicao
        id={p.id}
        ementaInicial={p.ementa}
        textoInicial={p.texto}
        podeEditar={podeEditarProposicao(sessao, p)}
        podeProtocolar={p.situacao === "RASCUNHO" && podeEditarProposicao(sessao, p)}
        usoInicial={{ usadas: cota.usadasUsuario, cota: cota.cotaUsuario }}
        numeracaoManual={camara.numeracaoProtocolo === "MANUAL"}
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
