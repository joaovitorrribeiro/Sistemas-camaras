"use client";

import { useActionState } from "react";
import type { EstadoFormulario } from "@/app/(interno)/emendas/acoes";

interface Props {
  acao: (estado: EstadoFormulario, form: FormData) => Promise<EstadoFormulario>;
  valores: { valorEmpenhado: string; valorLiquidado: string; valorPago: string; execucaoFonte: string };
}

export function FormularioExecucao({ acao, valores }: Props) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const campo = (nome: keyof Props["valores"], rotulo: string) => (
    <div>
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} defaultValue={valores[nome]} className="campo" />
      {estado.erros?.[nome] && <p className="mt-1 text-xs text-red-700">{estado.erros[nome]}</p>}
    </div>
  );
  return (
    <form action={enviar} className="space-y-3">
      {campo("valorEmpenhado", "Empenhado (R$)")}
      {campo("valorLiquidado", "Liquidado (R$)")}
      {campo("valorPago", "Pago (R$)")}
      {campo("execucaoFonte", "Fonte da informação")}
      <button className="botao w-full" disabled={pendente}>{pendente ? "Salvando…" : "Atualizar execução"}</button>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      {estado.ok && <p className="text-sm text-emerald-700">{estado.ok}</p>}
    </form>
  );
}
