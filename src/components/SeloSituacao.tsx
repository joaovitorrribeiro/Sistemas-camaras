// Etiqueta colorida da situação (proposições e reuniões): cada situação tem a sua cor.

const CORES = {
  cinza: "bg-slate-100 text-slate-700 ring-slate-300",
  azul: "bg-blue-50 text-blue-800 ring-blue-200",
  ambar: "bg-amber-50 text-amber-800 ring-amber-200",
  violeta: "bg-violet-50 text-violet-800 ring-violet-200",
  verde: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  vermelho: "bg-red-50 text-red-800 ring-red-200",
} as const;
export type CorSituacao = keyof typeof CORES;

export const COR_SITUACAO_PROPOSICAO: Record<string, CorSituacao> = {
  RASCUNHO: "cinza",
  PROTOCOLADA: "azul",
  EM_PAUTA: "violeta",
  APROVADA: "verde",
  REJEITADA: "vermelho",
  ARQUIVADA: "cinza",
};

export const COR_SITUACAO_REUNIAO: Record<string, CorSituacao> = {
  RECEBENDO: "cinza",
  AGUARDANDO_TRANSCRICAO: "ambar",
  AGUARDANDO_ROBO: "ambar",
  TRANSCRITA: "azul",
  ATA_GERADA: "violeta",
  ATA_FINALIZADA: "verde",
};

export function SeloSituacao({ texto, cor, grande }: { texto: string; cor: CorSituacao; grande?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ${CORES[cor]} ${grande ? "px-3 py-1 text-sm" : "px-2 py-0.5 text-xs"}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {texto}
    </span>
  );
}
