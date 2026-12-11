import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeMontarPauta, podeVerPauta } from "@/lib/permissoes";
import { identificacaoProposicao } from "@/lib/rotulos";
import { MontadorPauta } from "@/components/MontadorPauta";
import Link from "next/link";
import { SeloSituacao } from "@/components/SeloSituacao";
import { incluirPdfAssinado, pdfAssinadoDe } from "@/lib/assinatura/servico";

export default async function Pauta() {
  const sessao = await exigirSessao();
  if (!podeVerPauta(sessao)) redirect("/proposicoes");
  const montar = podeMontarPauta(sessao);
  const guardadas = await prisma.pauta.findMany({
    where: { camaraId: sessao.camaraId },
    orderBy: { data: "desc" },
    take: 30,
    include: { reuniao: { select: { id: true, titulo: true } }, _count: { select: { itens: true } }, itens: { select: { resultado: true } } },
  });
  const protocoladas = !montar ? [] : await prisma.proposicao.findMany({
    where: { camaraId: sessao.camaraId, situacao: "PROTOCOLADA" },
    include: { autor: true, ...incluirPdfAssinado },
    orderBy: [{ tipo: "asc" }, { numero: "asc" }],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{montar ? "Criar pauta" : "Pautas"}</h1>
        <p className="text-sm text-slate-600">{montar ? "Escolha as proposições protocoladas e a IA monta a pauta na ordem do Regimento." : "Pautas das sessões e o resultado de cada proposição."}</p>
      </div>
      {montar && <MontadorPauta
        proposicoes={protocoladas.map((p) => ({
          id: p.id,
          identificacao: identificacaoProposicao(p),
          autor: p.autor.nome,
          ementa: p.ementa,
          pdfAssinado: pdfAssinadoDe(p),
        }))}
      />}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Pautas guardadas</h2>
        <div className="cartao overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-medium">Pauta</th>
                <th className="px-4 py-3 font-medium">Proposições</th>
                <th className="px-4 py-3 font-medium">Reunião</th>
                <th className="px-4 py-3 font-medium">Resultados</th>
              </tr>
            </thead>
            <tbody>
              {guardadas.map((g) => {
                const comResultado = g.itens.filter((i) => i.resultado).length;
                return (
                  <tr key={g.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <Link href={`/pauta/${g.id}`} className="font-medium text-marca hover:underline">{g.sessao}</Link>
                      <span className="block text-xs text-slate-500">{g.data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span>
                    </td>
                    <td className="px-4 py-3">{g._count.itens}</td>
                    <td className="px-4 py-3">
                      {g.reuniao ? <Link href={`/reunioes/${g.reuniao.id}`} className="text-marca hover:underline">{g.reuniao.titulo}</Link> : <span className="text-slate-500">ainda não ligada</span>}
                    </td>
                    <td className="px-4 py-3">
                      {g.conferidaEm ? (
                        <SeloSituacao texto={`Conferidos (${comResultado} de ${g._count.itens})`} cor="verde" />
                      ) : (
                        <SeloSituacao texto="Aguardando a reunião" cor="ambar" />
                      )}
                    </td>
                  </tr>
                );
              })}
              {guardadas.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-6 text-center text-slate-500">Nenhuma pauta guardada ainda.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
