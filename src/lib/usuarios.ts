import { randomInt } from "node:crypto";
import { PERFIS, type PerfilChave } from "./rotulos";
import { TAMANHO_MINIMO_SENHA } from "./usuarios-constantes";

export { TAMANHO_MINIMO_SENHA };

/** Perfis que pertencem a um gabinete e precisam estar ligados a um vereador. */
export function exigeGabinete(perfil: PerfilChave) {
  return perfil === "VEREADOR" || perfil === "ASSESSOR";
}

export interface DadosUsuario {
  nome: string;
  email: string;
  perfil: string;
  vereadorId: string;
}

export interface UsuarioExistente {
  id: string;
  email: string;
  perfil: PerfilChave;
  vereadorId: string | null;
  ativo: boolean;
}

/**
 * Valida o cadastro ou a edição de um usuário. Retorna os erros por campo (vazio = ok).
 * `editandoId` é o usuário sendo editado; `usuarios` são os da Câmara (para as regras de unicidade);
 * `emailEmOutraCamara` indica que o e-mail já existe em outra Câmara.
 */
export function validarUsuario(
  d: DadosUsuario,
  ctx: { usuarios: UsuarioExistente[]; vereadoresIds: string[]; editandoId?: string; emailEmOutraCamara?: boolean },
): Record<string, string> {
  const erros: Record<string, string> = {};
  if (d.nome.trim().length < 3) erros.nome = "Informe o nome completo.";
  const email = d.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.email = "E-mail inválido.";
  else if (ctx.emailEmOutraCamara || ctx.usuarios.some((u) => u.email === email && u.id !== ctx.editandoId)) {
    erros.email = "Já existe um usuário com este e-mail.";
  }
  if (!(d.perfil in PERFIS)) erros.perfil = "Escolha o perfil.";
  else if (exigeGabinete(d.perfil as PerfilChave)) {
    if (!d.vereadorId || !ctx.vereadoresIds.includes(d.vereadorId)) {
      erros.vereadorId = "Vereador e assessor precisam estar ligados a um vereador.";
    } else if (
      d.perfil === "VEREADOR" &&
      ctx.usuarios.some((u) => u.perfil === "VEREADOR" && u.ativo && u.vereadorId === d.vereadorId && u.id !== ctx.editandoId)
    ) {
      erros.vereadorId = "Este vereador já tem um usuário. Cadastre a equipe dele como assessor.";
    }
  }
  // A Câmara nunca pode ficar sem administrador ativo
  if (ctx.editandoId && d.perfil !== "ADMIN") {
    const atual = ctx.usuarios.find((u) => u.id === ctx.editandoId);
    const outrosAdmins = ctx.usuarios.filter((u) => u.perfil === "ADMIN" && u.ativo && u.id !== ctx.editandoId);
    if (atual?.perfil === "ADMIN" && outrosAdmins.length === 0) erros.perfil = "A Câmara precisa ter pelo menos um administrador.";
  }
  return erros;
}

export function erroSenha(senha: string, confirmacao: string): string | null {
  if (senha.length < TAMANHO_MINIMO_SENHA) return `A senha precisa ter pelo menos ${TAMANHO_MINIMO_SENHA} caracteres.`;
  if (senha !== confirmacao) return "As duas senhas não são iguais.";
  return null;
}

/** Senha provisória fácil de ditar: sem letras que se confundem (0/O, 1/l). */
export function gerarSenhaProvisoria(tamanho = 10): string {
  const letras = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < tamanho; i++) s += letras[randomInt(letras.length)];
  return s;
}
