"use client";

import { useRef, useState, useTransition } from "react";
import { importarHistorico, type ResultadoHistorico } from "@/app/(interno)/emendas/historico/acoes";
import { AREAS, SITUACOES, TIPOS_EMENDA } from "@/lib/rotulos";

const reais = (v: number | null | undefined) => (v == null ? "—" : v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }));

export function ImportadorHistorico() {
  const formRef = useRef<HTMLFormElement>(null);
  const [resultado, setResultado] = useState<ResultadoHistorico | null>(null);
  const [pendente, iniciar] = useTransition();
  const validas = resultado?.linhas?.filter((l) => !l.erro) ?? [];
  const novos = new Set(validas.filter((l) => !l.autorNoSistema).map((l) => l.autor.toLowerCase())).size;

  const enviar = (confirmar: boolean) =>
    iniciar(async () => {
      const form = new FormData(formRef.current!);
      if (confirmar) form.set("confirmar", "1");
      const r = await importarHistorico(form);
      setResultado(r);
      if (r.gravadas != null) formRef.current?.reset();
    });

  return (
    <div className="space-y-6">
      <form ref={formRef} onSubmit={(e) => { e.preventDefault(); enviar(false); }} className="cartao space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <input name="arquivo" type="file" required accept=".xlsx,.csv" onChange={() => setResultado(null)} className="text-sm file:mr-2 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-sm hover:file:border-marca hover:file:text-marca" />
          <button className="botao" disabled={pendente}>{pendente ? "Lendo…" : "Ver o que vai entrar"}</button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- download de arquivo, não é página */}
          <a href="/emendas/historico/modelo" className="botao-secundario">Baixar modelo da planilha</a>
        </div>
        <p className="text-xs text-slate-500">
          Obrigatórias: exercicio, autor, objeto e valor. Opcionais: partido, numero_emenda, tipo, area, situacao (sem situação, ano passado entra como
          &quot;Concluída&quot;), beneficiario, empenhado, liquidado e pago.
        </p>
      </form>

      {resultado?.erro && <p className="cartao text-sm text-red-700">{resultado.erro}</p>}
      {resultado?.gravadas != null && (
        <p className="cartao text-sm text-emerald-700">
          {resultado.gravadas} emendas importadas{resultado.novosVereadores ? (resultado.novosVereadores === 1 ? ", 1 vereador de mandato anterior cadastrado como inativo" : `, ${resultado.novosVereadores} vereadores de mandatos anteriores cadastrados como inativos`) : ""}. Já aparecem no painel público.
        </p>
      )}

      {resultado?.linhas && resultado.gravadas == null && (
        <div className="cartao space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              <span className="font-medium text-emerald-700">{validas.length} prontas</span>
              {novos > 0 && <span className="text-slate-600"> · {novos} autores novos (entram como vereadores inativos)</span>}
              {resultado.linhas.length - validas.length > 0 && <span className="font-medium text-red-700"> · {resultado.linhas.length - validas.length} com problema (não serão gravadas)</span>}
            </p>
            <button type="button" onClick={() => enviar(true)} disabled={pendente || validas.length === 0} className="botao">
              {pendente ? "Gravando…" : `Gravar ${validas.length} emendas`}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Linha</th>
                  <th className="px-3 py-2 font-medium">Ano</th>
                  <th className="px-3 py-2 font-medium">Autor</th>
                  <th className="px-3 py-2 font-medium">Objeto</th>
                  <th className="px-3 py-2 text-right font-medium">Valor</th>
                  <th className="px-3 py-2 text-right font-medium">Pago</th>
                  <th className="px-3 py-2 font-medium">Situação</th>
                </tr>
              </thead>
              <tbody>
                {resultado.linhas.map((l) => (
                  <tr key={l.linha} className={`border-b border-slate-100 align-top ${l.erro ? "bg-red-50/60" : ""}`}>
                    <td className="px-3 py-2 tabular-nums">{l.linha}</td>
                    <td className="px-3 py-2">{l.exercicio || "—"}</td>
                    <td className="px-3 py-2">
                      {l.autor}
                      {!l.autorNoSistema && l.autor && <span className="block text-xs text-amber-700">novo (inativo)</span>}
                    </td>
                    <td className="max-w-xs px-3 py-2">
                      <span className="block truncate" title={l.objeto}>{l.objeto}</span>
                      <span className="block text-xs text-slate-500">{TIPOS_EMENDA[l.tipo]} · {AREAS[l.area]}{l.numeroLoa ? ` · nº ${l.numeroLoa}` : ""}</span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{reais(l.valor)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{reais(l.pago)}</td>
                    <td className="px-3 py-2">{l.erro ? <span className="text-red-700">{l.erro}</span> : <span className="text-emerald-700">{SITUACOES[l.situacao]}</span>}</td>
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
