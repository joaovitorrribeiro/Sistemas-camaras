"use client";

import { useActionState } from "react";
import { trocarSenha } from "./acoes";
import { TAMANHO_MINIMO_SENHA } from "@/lib/usuarios-constantes";

export function FormularioTrocarSenha({ pedirAtual }: { pedirAtual: boolean }) {
  const [estado, enviar, pendente] = useActionState(trocarSenha, {});
  return (
    <form action={enviar} className="cartao space-y-4">
      {pedirAtual && (
        <div>
          <label className="rotulo" htmlFor="atual">Senha atual</label>
          <input id="atual" name="atual" type="password" required autoComplete="current-password" className="campo" />
        </div>
      )}
      <div>
        <label className="rotulo" htmlFor="nova">Nova senha</label>
        <input id="nova" name="nova" type="password" required minLength={TAMANHO_MINIMO_SENHA} autoComplete="new-password" className="campo" />
        <p className="mt-1 text-xs text-slate-500">Pelo menos {TAMANHO_MINIMO_SENHA} caracteres.</p>
      </div>
      <div>
        <label className="rotulo" htmlFor="confirmacao">Repita a nova senha</label>
        <input id="confirmacao" name="confirmacao" type="password" required autoComplete="new-password" className="campo" />
      </div>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      <button className="botao w-full" disabled={pendente}>{pendente ? "Salvando…" : "Salvar nova senha"}</button>
    </form>
  );
}
