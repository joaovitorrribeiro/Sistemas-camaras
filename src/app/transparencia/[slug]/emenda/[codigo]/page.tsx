import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { camposPublicos, type CampoPublico } from "@/lib/campos-publicos";
import { formatarDocumento } from "@/lib/cnpj";
import { num } from "@/lib/emendas";
import { SITUACOES, formatarData, formatarDataHora, formatarReais, type SituacaoChave } from "@/lib/rotulos";
import { carregarEmendaPublica } from "../../dados";
import { opcoesPublicas } from "../../exportar";

export async function generateMetadata({ params }: PageProps<"/transparencia/[slug]/emenda/[codigo]">): Promise<Metadata> {
  const { slug, codigo } = await params;
  const d = await carregarEmendaPublica(slug, codigo);
  return { title: d ? `Emenda ${d.emenda.codigo} · ${d.camara.nome}` : "Emenda parlamentar" };
}

/** Linha do tempo da emenda, da aprovação ao pagamento (o PNTP pede rastreabilidade). */
function linhaDoTempo(
  historicos: { acao: string; alteracoes: unknown; criadoEm: Date }[],
  empenhos: { numero: string; data: Date | null; valorPago: unknown }[],
  dataRecurso: Date | null,
) {
  const eventos: { data: Date; texto: string }[] = [];
  for (const h of historicos) {
    if (h.acao === "SITUACAO") {
      const para = (h.alteracoes as { situacao?: { para?: SituacaoChave } }).situacao?.para;
      if (para && para in SITUACOES) eventos.push({ data: h.criadoEm, texto: `Situação: ${SITUACOES[para]}` });
    }
  }
  if (dataRecurso) eventos.push({ data: dataRecurso, texto: "Recurso disponibilizado" });
  for (const e of empenhos) if (e.data) eventos.push({ data: e.data, texto: `Empenho ${e.numero}` });
  const ultimaExecucao = [...historicos].reverse().find((h) => h.acao === "EXECUCAO");
  if (ultimaExecucao) eventos.push({ data: ultimaExecucao.criadoEm, texto: "Execução atualizada com dados da Prefeitura" });
  return eventos.sort((a, b) => a.data.getTime() - b.data.getTime());
}

export default async function EmendaPublica({ params }: PageProps<"/transparencia/[slug]/emenda/[codigo]">) {
  const { slug, codigo } = await params;
  const d = await carregarEmendaPublica(slug, codigo);
  if (!d) notFound();
  const { camara, emenda } = d;
  const opcoes = opcoesPublicas(camara);
  const campos = camposPublicos(
    {
      ...emenda,
      valorN: num(emenda.valor) ?? 0,
      repassadoN: num(emenda.valorRepassado),
      empenhadoN: num(emenda.valorEmpenhado) ?? 0,
      liquidadoN: num(emenda.valorLiquidado) ?? 0,
      pagoN: num(emenda.valorPago) ?? 0,
    },
    opcoes,
  );
  const grupos = campos.reduce<Map<string, CampoPublico[]>>((m, c) => m.set(c.grupo, [...(m.get(c.grupo) ?? []), c]), new Map());
  const comEmpenhos = opcoes.execucao && camara.execucaoPorEmpenho;
  const eventos = linhaDoTempo(emenda.historicos, emenda.empenhos, emenda.dataRecurso);

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-6 py-8">
      <div>
        <Link href={`/transparencia/${camara.slug}?exercicio=${emenda.exercicio}`} className="text-sm text-marca hover:underline">
          ← Emendas parlamentares {emenda.exercicio}
        </Link>
        <p className="mt-3 text-sm font-medium text-marca">{camara.nome} · {camara.municipio}/{camara.uf}</p>
        <h1 className="text-2xl font-semibold">Emenda {emenda.numeroLoa ? `nº ${emenda.numeroLoa}` : emenda.codigo}</h1>
        <p className="mt-1 text-slate-700">{emenda.objeto}</p>
        <p className="mt-1 text-sm text-slate-500">
          {emenda.vereador.nome} ({emenda.partidoNaEpoca}) · {formatarReais(num(emenda.valor))} · {SITUACOES[emenda.situacao]} · Atualizada em {formatarDataHora(emenda.atualizadaEm)}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {[...grupos.entries()].map(([grupo, lista]) => (
          <section key={grupo} className="cartao">
            <h2 className="mb-3 font-semibold">{grupo}</h2>
            <dl className="space-y-2 text-sm">
              {lista.map((c) => (
                <div key={c.chave} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3">
                  <dt className="text-slate-600">
                    {c.rotulo}
                    <span className="block text-[11px] text-slate-400">{c.fonte}</span>
                  </dt>
                  <dd className="break-words">
                    {c.link ? (
                      <a href={c.link} target="_blank" rel="noreferrer" className="text-marca hover:underline">
                        {c.link.startsWith("/arquivos/") ? "Ver PDF ↗" : "Abrir link ↗"}
                      </a>
                    ) : (
                      c.texto
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      {comEmpenhos && (
        <section className="cartao overflow-x-auto p-0">
          <h2 className="px-5 pt-5 font-semibold">Execução por empenho</h2>
          {emenda.empenhos.length === 0 ? (
            <p className="px-5 pb-5 pt-2 text-sm text-slate-600">Não houve execução orçamentária e financeira desta emenda até a última atualização.</p>
          ) : (
            <table className="mt-3 w-full text-left text-sm">
              <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2 font-medium">Empenho</th>
                  <th className="px-4 py-2 font-medium">Credor</th>
                  <th className="px-4 py-2 font-medium">Descrição da despesa</th>
                  <th className="px-4 py-2 text-right font-medium">Empenhado</th>
                  <th className="px-4 py-2 text-right font-medium">Liquidado</th>
                  <th className="px-4 py-2 text-right font-medium">Pago</th>
                </tr>
              </thead>
              <tbody>
                {emenda.empenhos.map((x) => (
                  <tr key={x.id} className="border-b border-slate-100 align-top last:border-0">
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs">{x.numero}</span>
                      {x.data && <span className="block text-xs text-slate-500">{formatarData(x.data)}</span>}
                    </td>
                    <td className="px-4 py-3">
                      {x.credorNome}
                      {x.credorDocumento && <span className="block text-xs text-slate-500">{formatarDocumento(x.credorDocumento)}</span>}
                    </td>
                    <td className="max-w-xs px-4 py-3">{x.descricao ?? "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatarReais(num(x.valorEmpenhado))}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatarReais(num(x.valorLiquidado))}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatarReais(num(x.valorPago))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}

      {eventos.length > 0 && (
        <section className="cartao">
          <h2 className="mb-3 font-semibold">Linha do tempo</h2>
          <ol className="space-y-2 border-l-2 border-slate-200 pl-4 text-sm">
            {eventos.map((ev, i) => (
              <li key={i}>
                <span className="text-xs text-slate-500">{formatarData(ev.data)}</span>
                <span className="block">{ev.texto}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <footer className="text-xs text-slate-500">
        Dados de origem legislativa informados pela Câmara.
        {opcoes.execucao && " Empenho, liquidação e pagamento informados pela Prefeitura."}
      </footer>
    </div>
  );
}
