"use client";

import { useActionState } from "react";
import { enviarPdfAssinado } from "@/app/(interno)/proposicoes/[id]/assinatura/acoes";

export function EnvioPdfAssinado({ proposicaoId }: { proposicaoId: string }) {
  const [estado, acao, pendente] = useActionState(enviarPdfAssinado.bind(null, proposicaoId), {});
  return (
    <form action={acao} aria-busy={pendente} className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <input name="arquivo" type="file" accept="application/pdf,.pdf" required className="text-sm" />
        <button className="botao-secundario" disabled={pendente}>{pendente ? "Enviando…" : "Enviar PDF assinado"}</button>
      </div>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      {estado.ok && <p className="text-sm text-green-700">PDF assinado guardado.</p>}
    </form>
  );
}
