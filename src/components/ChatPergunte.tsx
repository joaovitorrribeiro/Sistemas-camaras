"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { enviarPergunta } from "@/app/(interno)/pergunte/acoes";
import { LIMITE_CARACTERES_PERGUNTA, type MensagemChat } from "@/lib/ia/pergunte";

interface Mensagem extends MensagemChat {
  /** Recusa por tema ou erro: aparece na tela, mas não vai como contexto nas próximas perguntas. */
  foraDoContexto?: boolean;
  erro?: boolean;
}

interface Props {
  usoInicial: { usadas: number; cota: number };
  exemplos: string[];
}

export function ChatPergunte({ usoInicial, exemplos }: Props) {
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [pergunta, setPergunta] = useState("");
  const [uso, setUso] = useState(usoInicial);
  const [enviando, iniciar] = useTransition();
  const fim = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fim.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [mensagens, enviando]);

  const enviar = (texto: string) => {
    const t = texto.trim();
    if (!t || enviando) return;
    // Só as trocas aceitas vão como contexto (pergunta + resposta)
    const historico: MensagemChat[] = [];
    for (let i = 0; i < mensagens.length - 1; i++) {
      const a = mensagens[i];
      const b = mensagens[i + 1];
      if (a.papel === "usuario" && b.papel === "ia" && !b.foraDoContexto) {
        historico.push({ papel: "usuario", texto: a.texto }, { papel: "ia", texto: b.texto });
      }
    }
    setMensagens((m) => [...m, { papel: "usuario", texto: t }]);
    setPergunta("");
    iniciar(async () => {
      const r = await enviarPergunta(t, historico);
      if (!r.ok) {
        setMensagens((m) => [...m, { papel: "ia", texto: r.erro, erro: true, foraDoContexto: true }]);
        return;
      }
      setUso({ usadas: r.usadas, cota: r.cota });
      setMensagens((m) => [...m, { papel: "ia", texto: r.texto, foraDoContexto: r.foraDoTema }]);
    });
  };

  return (
    <div className="cartao flex min-h-[32rem] flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <h2 className="font-semibold">Conversa</h2>
        <div className="flex items-center gap-3">
          <span className="text-xs text-slate-500">{uso.usadas} de {uso.cota} ações no mês</span>
          {mensagens.length > 0 && (
            <button type="button" onClick={() => setMensagens([])} disabled={enviando} className="botao-secundario px-3 py-1 text-xs">
              Nova conversa
            </button>
          )}
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto rounded-md bg-slate-50 p-4" aria-live="polite">
        {mensagens.length === 0 && !enviando && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">Experimente uma destas perguntas:</p>
            <div className="flex flex-col gap-2">
              {exemplos.map((e) => (
                <button key={e} type="button" onClick={() => enviar(e)} className="botao-secundario justify-start text-left font-normal">
                  {e}
                </button>
              ))}
            </div>
          </div>
        )}
        {mensagens.map((m, i) => (
          <div key={i} className={m.papel === "usuario" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap rounded-lg px-4 py-2 text-sm leading-relaxed ${
                m.papel === "usuario"
                  ? "bg-marca text-white"
                  : m.erro
                    ? "border border-red-200 bg-red-50 text-red-800"
                    : m.foraDoContexto
                      ? "border border-amber-200 bg-amber-50 text-amber-900"
                      : "border border-slate-200 bg-white text-slate-800"
              }`}
            >
              {m.texto}
            </div>
          </div>
        ))}
        {enviando && (
          <div className="flex justify-start">
            <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm text-slate-500">Pensando…</div>
          </div>
        )}
        <div ref={fim} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          enviar(pergunta);
        }}
        className="space-y-2"
      >
        <textarea
          value={pergunta}
          onChange={(e) => setPergunta(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              enviar(pergunta);
            }
          }}
          rows={3}
          maxLength={LIMITE_CARACTERES_PERGUNTA}
          placeholder="Escreva sua dúvida sobre administração pública. Enter envia; Shift+Enter quebra a linha."
          className="campo"
          aria-label="Sua pergunta"
        />
        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500">Cada pergunta conta uma ação da sua cota mensal.</span>
          <button type="submit" disabled={enviando || !pergunta.trim()} className="botao">
            {enviando ? "Enviando…" : "Perguntar"}
          </button>
        </div>
      </form>
    </div>
  );
}
