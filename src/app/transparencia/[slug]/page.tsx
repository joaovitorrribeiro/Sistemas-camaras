import { BotaoVer } from "@/components/BotaoVer";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { resumirTransparencia } from "@/lib/transparencia";
import { AREAS, SITUACOES, formatarData, formatarDataHora, formatarReais } from "@/lib/rotulos";
import { formatarCnpj } from "@/lib/cnpj";
import { GraficoAprovadoPago } from "@/components/GraficosTransparencia";
import { carregarTransparencia } from "./dados";

export async function generateMetadata({ params }: PageProps<"/transparencia/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const d = await carregarTransparencia(slug);
  return { title: d ? `Emendas parlamentares · ${d.camara.nome}` : "Transparência de emendas" };
}

function Indicador({ titulo, valor, detalhe }: { titulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="cartao">
      <p className="text-sm text-slate-600">{titulo}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{valor}</p>
      {detalhe && <p className="mt-1 text-xs text-slate-500">{detalhe}</p>}
    </div>
  );
}

export default async function PainelPublico({ params, searchParams }: PageProps<"/transparencia/[slug]">) {
  const { slug } = await params;
  const { exercicio: exParam } = await searchParams;
  const dados = await carregarTransparencia(slug, typeof exParam === "string" ? exParam : undefined);
  if (!dados) notFound();
  const { camara, exercicios, exercicio, emendas, ultimaAtualizacao } = dados;
  const exec = camara.mostrarExecucaoPublica;

  const resumo = resumirTransparencia(
    emendas.map((e) => ({
      codigo: e.codigo,
      vereador: e.vereador.nome,
      partido: e.partidoNaEpoca,
      area: e.area,
      regiao: e.regiao,
      valor: e.valorN,
      empenhado: e.empenhadoN,
      liquidado: e.liquidadoN,
      pago: e.pagoN,
    })),
  );

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-6 py-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-marca">{camara.nome} · {camara.municipio}/{camara.uf}</p>
          <h1 className="text-2xl font-semibold">Emendas parlamentares impositivas {exercicio ?? ""}</h1>
          <p className="mt-1 text-sm text-slate-600">
            Transparência conforme a IN TCE-MG nº 05/2025. Última atualização: {formatarDataHora(ultimaAtualizacao)}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {exercicios.length > 1 && (
            <form className="flex items-center gap-2">
              <label htmlFor="exercicio" className="text-sm text-slate-600">Exercício</label>
              <select id="exercicio" name="exercicio" defaultValue={exercicio} className="campo w-auto">
                {exercicios.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
              <BotaoVer />
            </form>
          )}
          {exercicio && (
            <a href={`/transparencia/${camara.slug}/emendas.csv?exercicio=${exercicio}`} className="botao-secundario">
              Baixar dados (CSV)
            </a>
          )}
        </div>
      </header>

      {emendas.length === 0 ? (
        <p className="cartao text-slate-600">Nenhuma emenda aprovada publicada até o momento.</p>
      ) : (
        <>
          <section className={`grid gap-4 sm:grid-cols-2 ${exec ? "lg:grid-cols-4" : ""}`}>
            <Indicador titulo="Emendas aprovadas" valor={String(resumo.quantidade)} />
            <Indicador titulo="Valor aprovado" valor={formatarReais(resumo.aprovado)} />
            {exec && (
              <>
                <Indicador titulo="Empenhado" valor={formatarReais(resumo.empenhado)} detalhe={`Liquidado: ${formatarReais(resumo.liquidado)}`} />
                <Indicador titulo="Pago" valor={formatarReais(resumo.pago)} detalhe={`${resumo.percentualPago}% do aprovado`} />
              </>
            )}
          </section>

          <section className="grid gap-6 lg:grid-cols-2">
            <div className="cartao lg:col-span-2">
              <h2 className="mb-2 font-semibold">{exec ? "Por vereador: aprovado e pago" : "Valor aprovado por vereador"}</h2>
              <GraficoAprovadoPago dados={resumo.porVereador} mostrarPago={exec} />
            </div>
            <div className="cartao">
              <h2 className="mb-2 font-semibold">Por área</h2>
              <GraficoAprovadoPago dados={resumo.porArea} mostrarPago={exec} />
            </div>
            <div className="cartao">
              <h2 className="mb-2 font-semibold">Por bairro ou região</h2>
              <GraficoAprovadoPago dados={resumo.porRegiao} mostrarPago={exec} />
            </div>
          </section>

          <section className="cartao overflow-x-auto p-0">
            <h2 className="px-5 pt-5 font-semibold">Todas as emendas</h2>
            <table className="mt-3 w-full text-left text-sm">
              <thead className="border-y border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2 font-medium">Emenda</th>
                  <th className="px-4 py-2 font-medium">Autor</th>
                  <th className="px-4 py-2 font-medium">Objeto</th>
                  <th className="px-4 py-2 font-medium">Beneficiário</th>
                  <th className="px-4 py-2 text-right font-medium">Aprovado</th>
                  {exec && <th className="px-4 py-2 text-right font-medium">Empenhado</th>}
                  {exec && <th className="px-4 py-2 text-right font-medium">Pago</th>}
                  <th className="px-4 py-2 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody>
                {emendas.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100 align-top last:border-0">
                    <td className="px-4 py-3">
                      <span className="whitespace-nowrap font-mono text-xs">{e.codigo}</span>
                      {e.numeroLoa && <span className="block text-xs text-slate-500">LOA nº {e.numeroLoa}</span>}
                    </td>
                    <td className="px-4 py-3">{e.vereador.nome}<span className="block text-xs text-slate-500">{e.partidoNaEpoca}</span></td>
                    <td className="max-w-sm px-4 py-3">
                      {e.objeto}
                      <span className="block text-xs text-slate-500">
                        {AREAS[e.area]}{e.localidade ? ` · ${e.localidade}` : ""}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {e.beneficiarioNome ?? "—"}
                      {e.beneficiarioCnpj && <span className="block text-xs text-slate-500">{formatarCnpj(e.beneficiarioCnpj)}</span>}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatarReais(e.valorN)}</td>
                    {exec && <td className="px-4 py-3 text-right tabular-nums">{formatarReais(e.empenhadoN)}</td>}
                    {exec && <td className="px-4 py-3 text-right tabular-nums">{formatarReais(e.pagoN)}</td>}
                    <td className="px-4 py-3">
                      {SITUACOES[e.situacao]}
                      {exec && e.execucaoAtualizadaEm && (
                        <span className="block text-xs text-slate-500">
                          Execução em {formatarData(e.execucaoAtualizadaEm)}{e.execucaoFonte ? ` · ${e.execucaoFonte}` : ""}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}

      <footer className="text-xs text-slate-500">
        Dados de origem legislativa informados pela Câmara.
        {exec && " Valores de empenho, liquidação e pagamento informados pela Prefeitura, com a fonte e a data indicadas em cada emenda."}
      </footer>
    </div>
  );
}
