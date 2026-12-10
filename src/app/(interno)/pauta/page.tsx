import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeMontarPauta } from "@/lib/permissoes";
import { identificacaoProposicao } from "@/lib/rotulos";
import { MontadorPauta } from "@/components/MontadorPauta";
import { incluirPdfAssinado, pdfAssinadoDe } from "@/lib/assinatura/servico";

export default async function Pauta() {
  const sessao = await exigirSessao();
  if (!podeMontarPauta(sessao)) redirect("/proposicoes");
  const protocoladas = await prisma.proposicao.findMany({
    where: { camaraId: sessao.camaraId, situacao: "PROTOCOLADA" },
    include: { autor: true, ...incluirPdfAssinado },
    orderBy: [{ tipo: "asc" }, { numero: "asc" }],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Criar pauta</h1>
        <p className="text-sm text-slate-600">Escolha as proposições protocoladas e a IA monta a pauta na ordem do Regimento.</p>
      </div>
      <MontadorPauta
        proposicoes={protocoladas.map((p) => ({
          id: p.id,
          identificacao: identificacaoProposicao(p),
          autor: p.autor.nome,
          ementa: p.ementa,
          pdfAssinado: pdfAssinadoDe(p),
        }))}
      />
    </div>
  );
}
