"use server";

import { exigirSessao } from "@/lib/sessao";
import { podePerguntarIa } from "@/lib/permissoes";
import { perguntarIa } from "@/lib/ia/perguntar";
import type { MensagemChat } from "@/lib/ia/pergunte";

export type RespostaPergunta =
  | { ok: true; texto: string; foraDoTema: boolean; usadas: number; cota: number }
  | { ok: false; erro: string };

export async function enviarPergunta(pergunta: string, historico: MensagemChat[]): Promise<RespostaPergunta> {
  const sessao = await exigirSessao();
  if (!podePerguntarIa(sessao)) return { ok: false, erro: "Seu perfil não usa o Pergunte à IA. Fale com o administrador." };
  const r = await perguntarIa({ sessao, pergunta: String(pergunta ?? ""), historico });
  if (!r.ok) return r;
  return { ok: true, texto: r.texto, foraDoTema: r.foraDoTema, usadas: r.cota.usadasUsuario, cota: r.cota.cotaUsuario };
}
