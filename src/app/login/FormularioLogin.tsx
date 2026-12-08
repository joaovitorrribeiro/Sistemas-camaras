"use client";

import { useActionState } from "react";
import { entrar } from "./acoes";

export function FormularioLogin() {
  const [estado, acao, pendente] = useActionState(entrar, {});
  return (
    <form action={acao} className="space-y-4">
      <div>
        <label className="rotulo" htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor="senha">Senha</label>
        <input id="senha" name="senha" type="password" autoComplete="current-password" required className="campo" />
      </div>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      <button type="submit" disabled={pendente} className="botao w-full">
        {pendente ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
