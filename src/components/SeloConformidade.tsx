import type { ResumoConformidade } from "@/lib/conformidade";

export function SeloConformidade({ resumo }: { resumo: ResumoConformidade }) {
  const completo = resumo.pendentes.length === 0;
  const cor = completo
    ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
    : resumo.percentual >= 70
      ? "bg-amber-50 text-amber-800 ring-amber-200"
      : "bg-red-50 text-red-800 ring-red-200";
  return (
    <span
      className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${cor}`}
      title={completo ? "Todos os itens atendidos" : `Falta: ${resumo.pendentes.map((p) => p.titulo).join(", ")}`}
    >
      {resumo.atendidos} de {resumo.total}
    </span>
  );
}
