import { ACESSOS_PADRAO, type Acesso, type MapaAcessos } from "./acessos";
import type { PerfilChave, SituacaoChave } from "./rotulos";

interface Ator {
  perfil: PerfilChave;
  vereadorId: string | null;
  /** Acessos do perfil nesta Câmara (vem da sessão). Sem eles, valem os padrões. */
  acessos?: MapaAcessos;
}

/** O perfil tem este acesso? (o ADMIN tem todos) */
export function tem(a: Ator, acesso: Acesso): boolean {
  if (a.perfil === "ADMIN") return true;
  return (a.acessos ?? ACESSOS_PADRAO[a.perfil])[acesso];
}

export function ehGabinete(a: Ator) {
  return a.perfil === "VEREADOR" || a.perfil === "ASSESSOR";
}

// ----- Emendas -----

/** Mudar situação, lançar execução e importar planilhas; mexe em emendas de qualquer autor. */
export function gerenciaEmendas(a: Ator) {
  return tem(a, "EMENDAS_GERENCIAR");
}

export function veTodasEmendas(a: Ator) {
  return tem(a, "EMENDAS_TODAS") || gerenciaEmendas(a);
}

export function podeCriarEmenda(a: Ator) {
  return gerenciaEmendas(a) || (tem(a, "EMENDAS_CRIAR") && !!a.vereadorId);
}

/**
 * Gabinete edita só as próprias emendas e só antes da aprovação.
 * Depois de aprovada, quem altera é quem gerencia emendas (fica registrado no histórico).
 */
export function podeEditarEmenda(a: Ator, emenda: { vereadorId: string; situacao: SituacaoChave }) {
  if (gerenciaEmendas(a)) return true;
  if (!tem(a, "EMENDAS_CRIAR") || !a.vereadorId) return false;
  return a.vereadorId === emenda.vereadorId && (emenda.situacao === "RASCUNHO" || emenda.situacao === "PROPOSTA");
}

/** Mudar situação (aprovar, colocar em execução...) e lançar execução. */
export function podeMudarSituacao(a: Ator) {
  return gerenciaEmendas(a);
}

export function podeGerenciarVereadores(a: Ator) {
  return tem(a, "VEREADORES");
}

// ----- Proposições -----

/** Editar, protocolar e assinar proposições de qualquer autor. */
export function gerenciaProposicoes(a: Ator) {
  return tem(a, "PROPOSICOES_GERENCIAR");
}

export function veTodasProposicoes(a: Ator) {
  return tem(a, "PROPOSICOES_TODAS") || gerenciaProposicoes(a);
}

/** Quem não vê todas, vê só as do seu vereador. */
export function filtroProposicoes(a: Ator) {
  return veTodasProposicoes(a) ? {} : { autorId: a.vereadorId ?? "-" };
}

export function podeCriarProposicao(a: Ator) {
  return gerenciaProposicoes(a) || (tem(a, "PROPOSICOES_CRIAR") && !!a.vereadorId);
}

export function podeEditarProposicao(a: Ator, p: { autorId: string; situacao: string }) {
  // Depois do resultado (aprovada/rejeitada) ou do arquivamento, o texto não muda mais
  if (p.situacao !== "RASCUNHO") return gerenciaProposicoes(a) && (p.situacao === "PROTOCOLADA" || p.situacao === "EM_PAUTA");
  return gerenciaProposicoes(a) || (tem(a, "PROPOSICOES_CRIAR") && !!a.vereadorId && a.vereadorId === p.autorId);
}

export function podeUsarIaNoEditor(a: Ator) {
  return tem(a, "IA_EDITOR");
}

export function podePerguntarIa(a: Ator) {
  return tem(a, "PERGUNTE");
}

// ----- Pauta -----

export function podeMontarPauta(a: Ator) {
  return tem(a, "PAUTA_MONTAR");
}

export function podeVerPauta(a: Ator) {
  return tem(a, "PAUTA_VER") || podeMontarPauta(a);
}

export function podeConfigurarBase(a: Ator) {
  return tem(a, "BASE_CAMARA");
}

/** Cadastro de usuários e acessos por perfil: só o administrador da Câmara (o "responsável" definido na implantação). */
export function podeGerenciarUsuarios(a: Ator) {
  return a.perfil === "ADMIN";
}

// ----- Reuniões gravadas e atas -----

/** Gravar, enviar áudio, transcrever e gerar ata. */
export function podeGerenciarReunioes(a: Ator) {
  return tem(a, "REUNIOES_GERENCIAR");
}

/** Consultar as atas. */
export function podeVerReunioes(a: Ator) {
  return tem(a, "REUNIOES_VER") || podeGerenciarReunioes(a);
}
