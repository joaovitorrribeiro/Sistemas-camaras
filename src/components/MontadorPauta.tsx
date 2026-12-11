"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { confirmarPauta, gerarPauta } from "@/app/(interno)/pauta/acoes";
import { SeloAssinado } from "./SeloAssinado";

interface Item { id: string; identificacao: string; autor: string; ementa: string; pdfAssinado?: { url: string; oficial: boolean } | null }

export function MontadorPauta({ proposicoes }: { proposicoes: Item[] }) {
  const [selecionadas, setSelecionadas] = useState<Set<string>>(new Set(proposicoes.map((p) => p.id)));
  const [sessao, setSessao] = useState("Reunião Ordinária");
  const [data, setData] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [resultado, setResultado] = useState<{ ok: boolean; texto?: string; erro?: string } | null>(null);
  const [pendente, iniciar] = useTransition();
  const [confirmada, setConfirmada] = useState<string | null>(null);
  const [textoPauta, setTextoPauta] = useState("");
  const [erroConfirmar, setErroConfirmar] = useState<string | null>(null);
  const router = useRouter();

  const alternar = (id: string) =>
    setSelecionadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const gerar = () =>
    iniciar(async () => {
      setConfirmada(null);
      setErroConfirmar(null);
      const r = await gerarPauta({ ids: [...selecionadas], sessao, data, observacoes });
      setResultado(r);
      if (r.ok && r.texto) setTextoPauta(r.texto);
    });

  const confirmar = () =>
    iniciar(async () => {
      const r = await confirmarPauta({ ids: [...selecionadas], sessao, data, texto: textoPauta });
      if (!r.ok) return setErroConfirmar(r.erro);
      setConfirmada(r.id);
      router.refresh();
    });

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="cartao space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="rotulo" htmlFor="sessao">Sessão</label>
            <input id="sessao" value={sessao} onChange={(e) => setSessao(e.target.value)} className="campo" />
          </div>
          <div>
            <label className="rotulo" htmlFor="data">Data</label>
            <input id="data" type="date" value={data} onChange={(e) => setData(e.target.value)} className="campo" />
          </div>
        </div>
        <div>
          <p className="rotulo">Proposições protocoladas ({selecionadas.size} de {proposicoes.length})</p>
          <ul className="max-h-80 space-y-1 overflow-y-auto rounded border border-slate-200 p-2 text-sm">
            {proposicoes.map((p) => (
              <li key={p.id}>
                <label className="flex gap-2 rounded p-1 hover:bg-slate-50">
                  <input type="checkbox" checked={selecionadas.has(p.id)} onChange={() => alternar(p.id)} />
                  <span>
                    <span className="font-medium">{p.identificacao}</span> · {p.autor} <SeloAssinado pdf={p.pdfAssinado ?? null} />
                    <span className="block text-xs text-slate-500">{p.ementa}</span>
                  </span>
                </label>
              </li>
            ))}
            {proposicoes.length === 0 && <li className="p-2 text-slate-500">Nenhuma proposição protocolada aguardando pauta.</li>}
          </ul>
        </div>
        <div>
          <label className="rotulo" htmlFor="obs">Observações (opcional)</label>
          <textarea id="obs" rows={2} value={observacoes} onChange={(e) => setObservacoes(e.target.value)} className="campo" placeholder="Ex.: incluir homenagem aos professores no início" />
        </div>
        <button type="button" onClick={gerar} disabled={pendente || selecionadas.size === 0} className="botao">
          {pendente ? "Montando…" : "Criar pauta com IA"}
        </button>
      </div>

      <div className="cartao space-y-3">
        <h2 className="font-semibold">Pauta</h2>
        {!resultado && <p className="text-sm text-slate-500">A pauta aparece aqui para você revisar.</p>}
        {resultado && !resultado.ok && <p className="text-sm text-red-700">{resultado.erro}</p>}
        {resultado?.ok && (
          <>
            <textarea value={textoPauta} onChange={(e) => setTextoPauta(e.target.value)} rows={22} className="campo font-serif" />
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={confirmar} disabled={pendente || !!confirmada} className="botao-secundario">
                Guardar pauta e marcar proposições &quot;em pauta&quot;
              </button>
              {confirmada && (
                <span className="text-sm text-emerald-700">
                  Pauta guardada. <Link href={`/pauta/${confirmada}`} className="underline">Abrir</Link>
                </span>
              )}
              {erroConfirmar && <span className="text-sm text-red-700">{erroConfirmar}</span>}
            </div>
            <p className="text-xs text-slate-500">Depois da reunião, ligue esta pauta à reunião em Reuniões e atas: a secretaria confere o resultado de cada proposição pelas votações da ata.</p>
          </>
        )}
      </div>
    </div>
  );
}
