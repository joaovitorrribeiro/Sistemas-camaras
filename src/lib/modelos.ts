import { TIPOS_PROPOSICAO } from "./rotulos";

const normalizar = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim().toLowerCase();

/** Valida o nome de um tipo de documento criado pela Câmara. Retorna a mensagem de erro, ou null. */
export function erroNomeModeloProprio(nome: string, nomesExistentes: string[]): string | null {
  const limpo = nome.replace(/\s+/g, " ").trim();
  if (limpo.length < 3) return "Dê um nome ao modelo (pelo menos 3 letras), ex.: Ofício, Parecer jurídico.";
  if (limpo.length > 60) return "Nome muito longo (até 60 caracteres).";
  const n = normalizar(limpo);
  if (Object.values(TIPOS_PROPOSICAO).some((t) => normalizar(t) === n)) {
    return `"${limpo}" já é um tipo do sistema. Edite o modelo dele acima.`;
  }
  if (nomesExistentes.some((e) => normalizar(e) === n)) return `Já existe um modelo chamado "${limpo}".`;
  return null;
}

/** Estrutura sugerida ao criar um modelo novo. */
export const ESTRUTURA_SUGERIDA = `[NOME DO DOCUMENTO EM MAIÚSCULAS] Nº ___/[ANO]

[Destinatário ou abertura]

[Corpo do documento]

[Cidade], [DATA].

[NOME DO VEREADOR]
[Cargo]`;
