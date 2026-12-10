"use client";

import { useActionState, useEffect } from "react";
import { autorizarSimulacao } from "./acoes";

export function FormularioSimulador({ state }: { state: string }) {
  const [estado, acao, pendente] = useActionState(autorizarSimulacao.bind(null, state), {});
  useEffect(() => {
    if (estado.ir) window.location.assign(estado.ir);
  }, [estado.ir]);
  const indo = pendente || !!estado.ir;
  return (
    <form action={acao} aria-busy={indo} className="space-y-4">
      <div>
        <label className="rotulo" htmlFor="codigo">Código de autorização</label>
        <input id="codigo" name="codigo" inputMode="numeric" autoComplete="one-time-code" placeholder="12345" className="campo" autoFocus />
        <p className="mt-1 text-xs text-slate-500">No Gov.br de verdade, o código chega por SMS ou pelo aplicativo. Aqui, use 12345.</p>
      </div>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      <div className="flex gap-3">
        <button className="botao" disabled={indo}>{indo ? "Assinando…" : "Autorizar assinatura"}</button>
        <button className="botao-secundario" name="cancelar" value="1" disabled={indo}>Cancelar</button>
      </div>
    </form>
  );
}
