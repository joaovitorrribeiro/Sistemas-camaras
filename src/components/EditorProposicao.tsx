"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { acaoIaProposicao, protocolarProposicao, salvarProposicao, type RespostaIa } from "@/app/(interno)/proposicoes/acoes";
import { ACOES_IA } from "@/lib/ia/prompts";

type AcaoEditor = "REDIGIR" | "CORRIGIR" | "ANALISAR" | "EMENTA";

interface Props {
  id: string;
  ementaInicial: string;
  textoInicial: string;
  podeEditar: boolean;
  podeProtocolar: boolean;
  usoInicial: { usadas: number; cota: number };
  numeracaoManual?: boolean;
  /** Perfil com os botões de IA liberados em Acessos por perfil */
  podeUsarIa?: boolean;
}

export function EditorProposicao({ id, ementaInicial, textoInicial, podeEditar, podeProtocolar, usoInicial, numeracaoManual, podeUsarIa = true }: Props) {
  const router = useRouter();
  const [ementa, setEmenta] = useState(ementaInicial);
  const [texto, setTexto] = useState(textoInicial);
  const [ideia, setIdeia] = useState("");
  const [alterado, setAlterado] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; msg: string } | null>(null);
  const [resultado, setResultado] = useState<{ acao: AcaoEditor; r: RespostaIa } | null>(null);
  const [uso, setUso] = useState(usoInicial);
  const [acaoEmCurso, setAcaoEmCurso] = useState<AcaoEditor | null>(null);
  const [numeroManual, setNumeroManual] = useState("");
  const [salvando, iniciarSalvar] = useTransition();
  const [, iniciarIa] = useTransition();

  const salvar = () =>
    iniciarSalvar(async () => {
      const r = await salvarProposicao(id, { ementa, texto });
      setAviso(r.erro ? { tipo: "erro", msg: r.erro } : { tipo: "ok", msg: "Salvo." });
      if (!r.erro) setAlterado(false);
    });

  const protocolar = () =>
    iniciarSalvar(async () => {
      // Protocola só a versão salva: o que foi revisado (e assinado) é o que recebe número
      if (alterado) return setAviso({ tipo: "erro", msg: "Salve as alterações antes de protocolar." });
      if (numeracaoManual && !numeroManual.trim()) return setAviso({ tipo: "erro", msg: "Informe o número do protocolo." });
      const r = await protocolarProposicao(id, numeracaoManual ? Number(numeroManual) : undefined);
      if (r.erro) return setAviso({ tipo: "erro", msg: r.erro });
      setAviso({ tipo: "ok", msg: "Protocolada." });
      router.refresh();
    });

  const pedirIa = (acao: AcaoEditor) => {
    setAcaoEmCurso(acao);
    setResultado(null);
    iniciarIa(async () => {
      const r = await acaoIaProposicao(id, acao, { texto, ideia });
      setResultado({ acao, r });
      if (r.ok && r.usadas != null && r.cota != null) setUso({ usadas: r.usadas, cota: r.cota });
      setAcaoEmCurso(null);
    });
  };

  const aplicar = () => {
    if (!resultado?.r.texto) return;
    if (resultado.acao === "EMENTA") setEmenta(resultado.r.texto);
    else setTexto(resultado.r.texto);
    setAlterado(true);
    setResultado(null);
    setAviso({ tipo: "ok", msg: "Aplicado ao documento. Revise e salve." });
  };

  const ocupado = acaoEmCurso !== null;
  const botaoIa = (acao: AcaoEditor) => (
    <button
      type="button"
      onClick={() => pedirIa(acao)}
      disabled={ocupado || (!podeEditar && acao !== "ANALISAR")}
      title={ACOES_IA[acao].descricao}
      className="botao-secundario w-full justify-start disabled:opacity-50"
    >
      {acaoEmCurso === acao ? "Trabalhando…" : ACOES_IA[acao].rotulo}
    </button>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="cartao space-y-4">
        <div>
          <label className="rotulo" htmlFor="ementa">Ementa</label>
          <input
            id="ementa"
            value={ementa}
            onChange={(e) => { setEmenta(e.target.value); setAlterado(true); }}
            disabled={!podeEditar}
            className="campo"
          />
        </div>
        <div>
          <label className="rotulo" htmlFor="texto">Texto</label>
          <textarea
            id="texto"
            value={texto}
            onChange={(e) => { setTexto(e.target.value); setAlterado(true); }}
            disabled={!podeEditar}
            rows={26}
            className="campo font-serif leading-relaxed"
          />
        </div>
        {podeEditar && (
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={salvar} disabled={salvando} className="botao">
              {salvando ? "Salvando…" : "Salvar"}
            </button>
            {podeProtocolar && (
              <div className="flex items-center gap-2">
                {numeracaoManual && (
                  <input
                    aria-label="Número do protocolo"
                    placeholder="Nº"
                    inputMode="numeric"
                    value={numeroManual}
                    onChange={(e) => setNumeroManual(e.target.value.replace(/\D/g, ""))}
                    className="campo w-24"
                  />
                )}
                <button
                  type="button"
                  onClick={protocolar}
                  disabled={salvando || alterado}
                  title={alterado ? "Salve as alterações antes de protocolar" : undefined}
                  className="botao-secundario"
                >
                  Protocolar
                </button>
              </div>
            )}
            {alterado && <span className="text-sm text-amber-700">Alterações não salvas{podeProtocolar && ": salve para poder protocolar"}</span>}
            {aviso && <span className={`text-sm ${aviso.tipo === "erro" ? "text-red-700" : "text-emerald-700"}`}>{aviso.msg}</span>}
          </div>
        )}
      </div>

      <aside className="space-y-4">
        {podeUsarIa && (
          <div className="cartao space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-semibold">Assistente</h2>
            <span className="text-xs text-slate-500">{uso.usadas} de {uso.cota} ações no mês</span>
          </div>
          {podeEditar && (
            <div className="space-y-2">
              <label className="rotulo" htmlFor="ideia">Sua ideia, em poucas linhas</label>
              <textarea
                id="ideia"
                value={ideia}
                onChange={(e) => setIdeia(e.target.value)}
                rows={3}
                placeholder="Ex.: pedir à Prefeitura a troca das lâmpadas da Rua das Flores, no Centro, que está escura há meses"
                className="campo"
              />
              {botaoIa("REDIGIR")}
            </div>
          )}
          <div className="space-y-2 border-t border-slate-100 pt-3">
            {botaoIa("CORRIGIR")}
            {botaoIa("ANALISAR")}
            {botaoIa("EMENTA")}
          </div>
          <p className="text-xs text-slate-500">A IA usa o Regimento, a Lei Orgânica e os modelos cadastrados pela Câmara. Revise sempre antes de protocolar.</p>
          </div>
        )}

        {resultado && (
          <div className="cartao space-y-3">
            <h3 className="font-semibold">{ACOES_IA[resultado.acao].rotulo}</h3>
            {!resultado.r.ok ? (
              <p className="text-sm text-red-700">{resultado.r.erro}</p>
            ) : (
              <>
                <div className="max-h-96 overflow-y-auto whitespace-pre-wrap rounded bg-slate-50 p-3 text-sm">{resultado.r.texto}</div>
                {resultado.r.alteracoes && (
                  <div className="whitespace-pre-wrap text-xs text-slate-600">{resultado.r.alteracoes}</div>
                )}
                <div className="flex gap-2">
                  {resultado.acao !== "ANALISAR" && podeEditar && (
                    <button type="button" onClick={aplicar} className="botao">
                      {resultado.acao === "EMENTA" ? "Usar como ementa" : "Aplicar ao texto"}
                    </button>
                  )}
                  <button type="button" onClick={() => setResultado(null)} className="botao-secundario">Fechar</button>
                </div>
              </>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
