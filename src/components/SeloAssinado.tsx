/** Selo "Assinado" com link para o PDF assinado (o oficial do protocolo, quando houver). */
export function SeloAssinado({ pdf }: { pdf: { url: string; oficial: boolean } | null }) {
  if (!pdf) return null;
  return (
    <a
      href={pdf.url}
      target="_blank"
      title={pdf.oficial ? "PDF assinado oficial (fixado no protocolo)" : "PDF assinado mais recente"}
      className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 hover:bg-emerald-100"
    >
      ✓ Assinado
    </a>
  );
}
