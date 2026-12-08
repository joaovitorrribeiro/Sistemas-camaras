"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

/** Botão de filtro que fica "apertado" (azul) do clique até a página nova chegar. */
export function BotaoVer({ children = "Ver" }: { children?: React.ReactNode }) {
  const atual = useSearchParams().toString();
  // Guarda em qual endereço o clique aconteceu; quando o endereço muda, volta ao normal
  const [clicadoEm, setClicadoEm] = useState<string | null>(null);
  const pendente = clicadoEm === atual;
  return (
    <button className="botao-secundario" data-pendente={pendente} onClick={() => setClicadoEm(atual)}>
      {pendente ? "Carregando…" : children}
    </button>
  );
}
