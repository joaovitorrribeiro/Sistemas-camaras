/** Remove tudo que não for dígito. */
export function somenteDigitos(valor: string): string {
  return valor.replace(/\D/g, "");
}

/** Valida CNPJ pelos dígitos verificadores. Aceita com ou sem máscara. */
export function cnpjValido(valor: string | null | undefined): boolean {
  if (!valor) return false;
  const cnpj = somenteDigitos(valor);
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;

  const calcular = (base: string, pesos: number[]) => {
    const soma = base.split("").reduce((acc, d, i) => acc + Number(d) * pesos[i], 0);
    const resto = soma % 11;
    return resto < 2 ? 0 : 11 - resto;
  };

  const d1 = calcular(cnpj.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = calcular(cnpj.slice(0, 12) + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return cnpj.endsWith(`${d1}${d2}`);
}

/** Formata como 00.000.000/0000-00 (se tiver 14 dígitos). */
export function formatarCnpj(valor: string | null | undefined): string {
  if (!valor) return "";
  const c = somenteDigitos(valor);
  if (c.length !== 14) return valor;
  return `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}`;
}

/** CPF ou CNPJ para exibir. CPF sai mascarado (***.456.789-**), como os portais fazem por causa da LGPD. */
export function formatarDocumento(valor: string | null | undefined): string {
  if (!valor) return "";
  const d = somenteDigitos(valor);
  if (d.length === 14) return formatarCnpj(d);
  if (d.length === 11) return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
  return valor;
}
