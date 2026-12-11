"use client";

import { useState } from "react";
import { RESULTADOS_PAUTA } from "@/lib/pauta-ciclo";

/** Escolha do resultado; acompanha a sugestão nova quando a ata é gerada de novo. */
export function SelectResultado({ name, valor }: { name: string; valor: string }) {
  const [atual, setAtual] = useState(valor);
  const [anterior, setAnterior] = useState(valor);
  if (valor !== anterior) {
    setAnterior(valor);
    setAtual(valor);
  }
  return (
    <select name={name} value={atual} onChange={(e) => setAtual(e.target.value)} className="campo w-56">
      <option value="">Sem resultado (continua em pauta)</option>
      {Object.entries(RESULTADOS_PAUTA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
    </select>
  );
}
