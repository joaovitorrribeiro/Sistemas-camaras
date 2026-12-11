import Link from "next/link";
import { prisma } from "@/lib/db";
import { SITUACOES_PROPOSICAO, identificacaoProposicao } from "@/lib/rotulos";
import { RESULTADOS_PAUTA, sugerirResultado } from "@/lib/pauta-ciclo";
import type { Votacao } from "@/lib/reunioes/comum";
import { SeloSituacao, COR_SITUACAO_PROPOSICAO } from "@/components/SeloSituacao";
import { SelectResultado } from "./SelectResultado";
import { conferirResultados, desvincularPauta, vincularPauta } from "@/app/(interno)/reunioes/acoes";

/**
 * Pauta ligada à reunião e conferência dos resultados: o sistema sugere o resultado de cada
 * proposição pelas votações da ata (se a Câmara ligou essa opção) e a secretaria confirma.
 */
export async function PautaDaReuniao(p: {
  reuniaoId: string;
  camaraId: string;
  gestor: boolean;
  sugerirPelaAta: boolean;
  ata: { votacoes: Votacao[]; pautaProxima: string[] } | null;
}) {
  const [ligadas, livres] = await Promise.all([
    prisma.pauta.findMany({
      where: { camaraId: p.camaraId, reuniaoId: p.reuniaoId },
      orderBy: { data: "asc" },
      include: { itens: { orderBy: { ordem: "asc" }, include: { proposicao: { include: { autor: true } } } } },
    }),
    p.gestor ? prisma.pauta.findMany({ where: { camaraId: p.camaraId, reuniaoId: null }, orderBy: { data: "desc" }, take: 20 }) : [],
  ]);
  if (ligadas.length === 0 && (!p.gestor || livres.length === 0)) return null;

  return (
    <section className="space-y-4" id="pauta">
      <div>
        <h2 className="text-lg font-semibold">Pauta e resultados</h2>
        <p className="text-sm text-slate-600">
          {p.sugerirPelaAta
            ? "O sistema sugere o resultado de cada proposição pelas votações da ata. Confira e confirme: só depois disso a situação das proposições muda."
            : "Escolha o resultado de cada proposição e confirme: só depois disso a situação das proposições muda."}{" "}
          Adiada volta para a fila da próxima pauta.
        </p>
      </div>

      {ligadas.map((pauta) => (
        <form key={pauta.id} action={conferirResultados.bind(null, p.reuniaoId, pauta.id)} className="cartao space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-medium">
              <Link href={`/pauta/${pauta.id}`} className="text-marca hover:underline">{pauta.sessao}</Link>{" "}
              <span className="text-sm font-normal text-slate-500">{pauta.data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span>
            </h3>
            {pauta.conferidaEm ? (
              <SeloSituacao texto={`Conferida em ${pauta.conferidaEm.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}${pauta.conferidaPor ? ` por ${pauta.conferidaPor}` : ""}`} cor="verde" />
            ) : (
              <SeloSituacao texto="Aguardando conferência" cor="ambar" />
            )}
          </div>
          <ul className="divide-y divide-slate-100 text-sm">
            {pauta.itens.map((item) => {
              const identificacao = identificacaoProposicao(item.proposicao);
              const sugestao = p.sugerirPelaAta && p.ata ? sugerirResultado(identificacao, p.ata) : null;
              const valor = item.resultado ?? sugestao?.resultado ?? "";
              const travada = item.proposicao.situacao !== "EM_PAUTA" && !item.resultado;
              return (
                <li key={item.id} className="flex flex-wrap items-start gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/proposicoes/${item.proposicaoId}`} className="font-medium text-marca hover:underline">{identificacao}</Link>{" "}
                    <SeloSituacao texto={SITUACOES_PROPOSICAO[item.proposicao.situacao]} cor={COR_SITUACAO_PROPOSICAO[item.proposicao.situacao]} />
                    <span className="block text-xs text-slate-500">{item.proposicao.autor.nome} · {item.proposicao.ementa}</span>
                    {sugestao && !item.resultado && (
                      <span className={`mt-1 block text-xs ${sugestao.resultado ? "text-violet-800" : "text-slate-500"}`}>
                        {sugestao.resultado ? `Sugestão: ${RESULTADOS_PAUTA[sugestao.resultado]}. ` : ""}
                        {sugestao.evidencia}
                      </span>
                    )}
                    {travada && <span className="mt-1 block text-xs text-slate-500">Esta proposição já saiu desta pauta por outro caminho.</span>}
                  </div>
                  {p.gestor && !travada ? (
                    <SelectResultado name={`resultado_${item.id}`} valor={valor} />
                  ) : (
                    <span className="text-sm">{item.resultado ? RESULTADOS_PAUTA[item.resultado] : "—"}</span>
                  )}
                </li>
              );
            })}
          </ul>
          {p.gestor && (
            <div className="flex flex-wrap items-center gap-4">
              <button className="botao">{pauta.conferidaEm ? "Confirmar de novo" : "Confirmar resultados"}</button>
              {!p.ata && p.sugerirPelaAta && <span className="text-xs text-slate-500">Gere a ata para ver as sugestões.</span>}
              {!pauta.conferidaEm && (
                <button formAction={desvincularPauta.bind(null, p.reuniaoId, pauta.id)} className="text-sm text-slate-600 hover:underline">
                  Desligar esta pauta da reunião
                </button>
              )}
            </div>
          )}
        </form>
      ))}

      {p.gestor && livres.length > 0 && (
        <form action={vincularPauta.bind(null, p.reuniaoId)} className="cartao flex flex-wrap items-end gap-3">
          <div className="min-w-64 flex-1">
            <label className="rotulo" htmlFor="pautaId">{ligadas.length ? "Ligar outra pauta" : "Qual pauta foi votada nesta reunião?"}</label>
            <select id="pautaId" name="pautaId" className="campo">
              {livres.map((l) => (
                <option key={l.id} value={l.id}>{l.sessao} · {l.data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</option>
              ))}
            </select>
          </div>
          <button className="botao-secundario">Ligar pauta</button>
        </form>
      )}
    </section>
  );
}
