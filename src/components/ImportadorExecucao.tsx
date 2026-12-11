"use client";

import { useState, useTransition } from "react";
import { confirmarImportacao, previaImportacao, type ResultadoPrevia } from "@/app/(interno)/emendas/importar/acoes";

const reais = (v: number | null | undefined) =>
  v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function ImportadorExecucao({ exercicios, porEmpenho }: { exercicios: number[]; porEmpenho: boolean }) {
  const hoje = new Date().toLocaleDateString("pt-BR");
  const [exercicio, setExercicio] = useState(exercicios[0]);
  const [fonte, setFonte] = useState(`Planilha da Prefeitura de ${hoje}`);
  const [previa, setPrevia] = useState<ResultadoPrevia | null>(null);
  const [final, setFinal] = useState<{ erro?: string; atualizadas?: number } | null>(null);
  const [pendente, iniciar] = useTransition();

  const validas = previa?.linhas?.filter((l) => !l.erro && l.emendaId) ?? [];
  const modoEmpenho = previa?.linhas?.some((l) => l.empenho) ?? false;
  const emendasProntas = new Set(validas.map((l) => l.emendaId)).size;
  const comErro = previa?.linhas?.filter((l) => l.erro) ?? [];

  const verPrevia = (form: FormData) =>
    iniciar(async () => {
      setFinal(null);
      form.set("exercicio", String(exercicio));
      setPrevia(await previaImportacao(form));
    });

  const confirmar = () =>
    iniciar(async () => {
      const r = await confirmarImportacao({
        exercicio,
        fonte,
        linhas: validas.map((l) => ({ emendaId: l.emendaId!, ...l.valores, empenho: l.empenho })),
      });
      setFinal(r);
      if (!r.erro) setPrevia(null);
    });

  return (
    <div className="space-y-6">
      <form action={verPrevia} className="cartao space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="rotulo" htmlFor="exercicio">Exercício</label>
            <select id="exercicio" value={exercicio} onChange={(e) => setExercicio(Number(e.target.value))} className="campo">
              {exercicios.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="rotulo" htmlFor="fonte">Fonte (aparece no painel público)</label>
            <input id="fonte" value={fonte} onChange={(e) => setFonte(e.target.value)} className="campo" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input name="arquivo" type="file" required accept=".xlsx,.csv" className="text-sm file:mr-2 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-sm hover:file:border-marca hover:file:text-marca" />
          <button className="botao" disabled={pendente}>{pendente ? "Lendo…" : "Ver o que vai mudar"}</button>
          <a href={`/emendas/importar/modelo?exercicio=${exercicio}`} className="botao-secundario">Baixar modelo da planilha</a>
        </div>
        <p className="text-xs text-slate-500">
          O modelo já vem com as emendas aprovadas de {exercicio}.{" "}
          {porEmpenho
            ? "A Prefeitura preenche uma linha por empenho: número do empenho, data, credor, CPF/CNPJ, descrição da despesa e os valores (repita o código da emenda em cada linha). Os empenhos da planilha substituem os anteriores de cada emenda. Sem a coluna do empenho, a planilha atualiza só os totais."
            : "A Prefeitura só preenche as colunas empenhado, liquidado e pago. Célula vazia mantém o valor atual."}
        </p>
      </form>

      {previa?.erro && <p className="cartao text-sm text-red-700">{previa.erro}</p>}
      {final?.erro && <p className="cartao text-sm text-red-700">{final.erro}</p>}
      {final?.atualizadas != null && (
        <p className="cartao text-sm text-emerald-700">{final.atualizadas} {final.atualizadas === 1 ? "emenda atualizada" : "emendas atualizadas"}. O painel público já mostra os novos valores.</p>
      )}

      {previa?.linhas && (
        <div className="cartao space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              <span className="font-medium text-emerald-700">{validas.length} {validas.length === 1 ? "linha pronta" : "linhas prontas"}</span>
              {comErro.length > 0 && <span className="font-medium text-red-700"> · {comErro.length} com problema ({comErro.length === 1 ? "não será gravada" : "não serão gravadas"})</span>}
            </p>
            <button type="button" onClick={confirmar} disabled={pendente || validas.length === 0} className="botao">
              {pendente ? "Gravando…" : `Gravar ${emendasProntas} ${emendasProntas === 1 ? "emenda" : "emendas"}`}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Linha</th>
                  <th className="px-3 py-2 font-medium">Emenda</th>
                  {modoEmpenho && <th className="px-3 py-2 font-medium">Empenho e credor</th>}
                  <th className="px-3 py-2 text-right font-medium">Empenhado</th>
                  <th className="px-3 py-2 text-right font-medium">Liquidado</th>
                  <th className="px-3 py-2 text-right font-medium">Pago</th>
                  <th className="px-3 py-2 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody>
                {previa.linhas.map((l) => (
                  <tr key={l.linha} className={`border-b border-slate-100 align-top ${l.erro ? "bg-red-50/60" : ""}`}>
                    <td className="px-3 py-2 tabular-nums">{l.linha}</td>
                    <td className="px-3 py-2">
                      <span className="whitespace-nowrap font-mono text-xs">{l.emendaCodigo ?? l.codigo ?? `LOA ${l.numeroLoa}`}</span>
                      {l.objeto && <span className="block max-w-xs truncate text-xs text-slate-500" title={l.objeto}>{l.objeto}</span>}
                    </td>
                    {modoEmpenho && (
                      <td className="px-3 py-2">
                        <span className="font-mono text-xs">{l.empenho?.numero || "—"}</span>
                        <span className="block text-xs">{l.empenho?.credorNome}</span>
                        {l.empenho?.descricao && <span className="block max-w-xs truncate text-xs text-slate-500" title={l.empenho.descricao}>{l.empenho.descricao}</span>}
                      </td>
                    )}
                    {(["empenhado", "liquidado", "pago"] as const).map((c) => (
                      <td key={c} className="px-3 py-2 text-right tabular-nums">
                        {reais(l.valores[c])}
                        {l.atual && l.atual[c] !== l.valores[c] && (
                          <span className="block text-xs text-slate-400">antes {reais(l.atual[c])}</span>
                        )}
                      </td>
                    ))}
                    <td className="px-3 py-2">{l.erro ? <span className="text-red-700">{l.erro}</span> : <span className="text-emerald-700">OK</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
