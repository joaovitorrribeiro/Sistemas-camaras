import type { PerfilChave, SituacaoChave } from "./rotulos";

interface Ator {
  perfil: PerfilChave;
  vereadorId: string | null;
}

/** Secretaria e administrador gerenciam todas as emendas da Câmara. */
export function gerenciaTudo(a: Ator) {
  return a.perfil === "ADMIN" || a.perfil === "SECRETARIA";
}

export function podeCriarEmenda(a: Ator) {
  return gerenciaTudo(a) || ((a.perfil === "VEREADOR" || a.perfil === "ASSESSOR") && !!a.vereadorId);
}

/**
 * Gabinete edita só as próprias emendas e só antes da aprovação.
 * Depois de aprovada, quem altera é a secretaria (fica registrado no histórico).
 */
export function podeEditarEmenda(a: Ator, emenda: { vereadorId: string; situacao: SituacaoChave }) {
  if (gerenciaTudo(a)) return true;
  if (a.perfil !== "VEREADOR" && a.perfil !== "ASSESSOR") return false;
  return a.vereadorId === emenda.vereadorId && (emenda.situacao === "RASCUNHO" || emenda.situacao === "PROPOSTA");
}

/** Mudar situação (aprovar, colocar em execução...) e lançar execução: só secretaria/admin. */
export function podeMudarSituacao(a: Ator) {
  return gerenciaTudo(a);
}

export function podeGerenciarVereadores(a: Ator) {
  return gerenciaTudo(a);
}

// ----- Proposições -----

export function ehGabinete(a: Ator) {
  return a.perfil === "VEREADOR" || a.perfil === "ASSESSOR";
}

/** Gabinete vê só as proposições do seu vereador; os demais perfis veem todas. */
export function filtroProposicoes(a: Ator) {
  return ehGabinete(a) ? { autorId: a.vereadorId ?? "-" } : {};
}

export function podeCriarProposicao(a: Ator) {
  return gerenciaTudo(a) || (ehGabinete(a) && !!a.vereadorId);
}

export function podeEditarProposicao(a: Ator, p: { autorId: string; situacao: string }) {
  // Depois do resultado (aprovada/rejeitada) ou do arquivamento, o texto não muda mais
  if (p.situacao !== "RASCUNHO") return gerenciaTudo(a) && (p.situacao === "PROTOCOLADA" || p.situacao === "EM_PAUTA");
  return gerenciaTudo(a) || (ehGabinete(a) && a.vereadorId === p.autorId);
}

export function podeMontarPauta(a: Ator) {
  return gerenciaTudo(a);
}

export function podeConfigurarBase(a: Ator) {
  return gerenciaTudo(a);
}

/** Cadastro de usuários: só o administrador da Câmara (o "responsável" definido na implantação). */
export function podeGerenciarUsuarios(a: Ator) {
  return a.perfil === "ADMIN";
}

// ----- Reuniões gravadas e atas -----

/** Gravar, enviar áudio, transcrever e gerar ata: secretaria e administrador. */
export function podeGerenciarReunioes(a: Ator) {
  return gerenciaTudo(a);
}

/** Consultar as atas: também o jurídico. */
export function podeVerReunioes(a: Ator) {
  return gerenciaTudo(a) || a.perfil === "JURIDICO";
}
