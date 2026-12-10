"use client";

import { useActionState, useEffect, useRef } from "react";
import { criarModeloProprio, type EstadoModelo } from "@/app/(interno)/configuracoes/acoes-camara";

export function FormularioModeloProprio({ estruturaSugerida }: { estruturaSugerida: string }) {
  const [estado, enviar, pendente] = useActionState<EstadoModelo, FormData>(criarModeloProprio, {});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (estado.ok) form.current?.reset();
  }, [estado]);

  return (
    <form ref={form} action={enviar} className="cartao space-y-3">
      <div>
        <h3 className="font-medium">Criar novo modelo (outros documentos)</h3>
        <p className="text-sm text-slate-600">Para demandas internas que não estão na lista: ofício, memorando, parecer jurídico, portaria, convite...</p>
      </div>
      <div>
        <label className="rotulo" htmlFor="nomeModelo">Nome do documento</label>
        <input id="nomeModelo" name="nome" required maxLength={60} placeholder="Ex.: Ofício" className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor="estruturaModelo">Estrutura</label>
        <textarea id="estruturaModelo" name="estrutura" rows={10} defaultValue={estruturaSugerida} className="campo font-serif" />
        <p className="mt-1 text-xs text-slate-500">Use [ANO] e [NOME DO VEREADOR], que o sistema preenche sozinho, e &quot;Nº ___/[ANO]&quot; para o número entrar no protocolo.</p>
      </div>
      <div>
        <label className="rotulo" htmlFor="instrucoesModelo">Regras de redação (opcional)</label>
        <textarea id="instrucoesModelo" name="instrucoes" rows={3} placeholder="Ex.: Ofícios são assinados pelo Presidente; tratamento Vossa Excelência." className="campo" />
      </div>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      {estado.ok && <p className="text-sm text-green-700">{estado.ok}</p>}
      <button className="botao" disabled={pendente}>{pendente ? "Criando…" : "Criar modelo"}</button>
    </form>
  );
}
