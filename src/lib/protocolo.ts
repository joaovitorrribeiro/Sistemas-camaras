/**
 * Próximo número automático: continua do maior entre o último número já usado no sistema
 * e o "último número usado" que a Câmara informou ao começar a usar o sistema no meio do ano.
 */
export function proximoNumero(maiorNoSistema: number | null | undefined, ultimoInformado: number | null | undefined): number {
  return Math.max(maiorNoSistema ?? 0, ultimoInformado ?? 0) + 1;
}

/** Valida o número digitado no modo manual. Retorna a mensagem de erro, ou null se estiver ok. */
export function erroNumeroManual(
  valor: unknown,
  numerosEmUso: number[],
  textos = { oQue: "do protocolo", onde: "para este tipo neste ano" },
): string | null {
  const n = Number(valor);
  if (valor == null || String(valor).trim() === "" || !Number.isInteger(n) || n <= 0) {
    return `Informe o número ${textos.oQue} (inteiro maior que zero).`;
  }
  if (n > 99999) return "Número muito alto.";
  if (numerosEmUso.includes(n)) return `O número ${n} já está em uso ${textos.onde}.`;
  return null;
}

/** Troca o "Nº ___/2026" do modelo pelo número protocolado. */
export function aplicarNumeroNoTexto(texto: string, numero: number): string {
  return texto.replace(/Nº\s*_{2,}\s*\/\s*(\d{4})/, `Nº ${numero}/$1`);
}
