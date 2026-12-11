import type { Pendencia } from "@/lib/reunioes/comum";
import { alternarPendencia } from "@/app/(interno)/reunioes/acoes";
import { SeloSituacao } from "@/components/SeloSituacao";

/** Uma pendência com a situação (em aberto / finalizada) e o botão de finalizar ou reabrir. */
export function ItemPendencia({ p, reuniaoId, indice, podeAlterar, extra }: { p: Pendencia; reuniaoId: string; indice: number; podeAlterar: boolean; extra?: React.ReactNode }) {
  const quando = p.concluidaEm ? new Date(p.concluidaEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : null;
  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2">
      <SeloSituacao texto={p.concluida ? "Finalizada" : "Em aberto"} cor={p.concluida ? "verde" : "ambar"} />
      <span className="min-w-0 flex-1">
        <span className={p.concluida ? "text-slate-500" : ""}>{p.descricao}</span>
        {p.responsavel && <span className="text-slate-600"> · {p.responsavel}</span>}
        {p.prazo && <span className="text-slate-600"> · prazo: {p.prazo}</span>}
        {p.concluida && quando && <span className="block text-xs text-slate-500">Finalizada em {quando}{p.concluidaPor && ` por ${p.concluidaPor}`}</span>}
        {extra}
      </span>
      {podeAlterar && (
        <form action={alternarPendencia.bind(null, reuniaoId, indice)}>
          <button className={p.concluida ? "text-xs text-slate-600 hover:underline" : "botao-secundario px-2 py-1 text-xs"}>
            {p.concluida ? "Reabrir" : "✓ Finalizar"}
          </button>
        </form>
      )}
    </li>
  );
}
