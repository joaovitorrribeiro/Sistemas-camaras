"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import type { EstadoUsuario } from "@/app/(interno)/usuarios/acoes";
import { PERFIS, type PerfilChave } from "@/lib/rotulos";

const DESCRICAO_PERFIL: Record<PerfilChave, string> = {
  ADMIN: "Tudo da secretaria e também o cadastro de usuários.",
  SECRETARIA: "Gerencia proposições, protocolo, pauta, emendas, vereadores e a Base da Câmara.",
  JURIDICO: "Vê tudo e usa a IA para analisar; não edita nem protocola (ajustável em Acessos por perfil).",
  VEREADOR: "Cria e edita os próprios documentos e emendas; vê pauta e atas (ajustável em Acessos por perfil).",
  ASSESSOR: "Trabalha para um vereador: só vê e cria documentos e emendas dele (ajustável em Acessos por perfil).",
};

interface Props {
  acao: (estado: EstadoUsuario, form: FormData) => Promise<EstadoUsuario>;
  vereadores: { id: string; nome: string; partido: string; ativo: boolean }[];
  valores?: { nome: string; email: string; perfil: PerfilChave; vereadorId: string | null };
  textoBotao: string;
}

export function FormularioUsuario({ acao, vereadores, valores, textoBotao }: Props) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const [perfil, setPerfil] = useState<PerfilChave | "">(valores?.perfil ?? "");
  const form = useRef<HTMLFormElement>(null);
  const novo = !valores;
  useEffect(() => {
    // Depois de criar, limpa o formulário (o onReset volta o perfil para "Escolha…")
    if (novo && estado.senhaProvisoria) form.current?.reset();
  }, [estado, novo]);
  const gabinete = perfil === "VEREADOR" || perfil === "ASSESSOR";
  const erro = (c: string) => (estado.erros?.[c] ? <p className="mt-1 text-xs text-red-700">{estado.erros[c]}</p> : null);

  return (
    <form ref={form} action={enviar} onReset={() => setPerfil(valores?.perfil ?? "")} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="rotulo">Nome</label>
          <input name="nome" required defaultValue={valores?.nome} className="campo" />
          {erro("nome")}
        </div>
        <div>
          <label className="rotulo">E-mail (é o login)</label>
          <input name="email" type="email" required defaultValue={valores?.email} className="campo" />
          {erro("email")}
        </div>
        <div>
          <label className="rotulo">Perfil</label>
          <select name="perfil" required value={perfil} onChange={(e) => setPerfil(e.target.value as PerfilChave)} className="campo">
            <option value="">Escolha…</option>
            {Object.entries(PERFIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          {perfil && <p className="mt-1 text-xs text-slate-500">{DESCRICAO_PERFIL[perfil]}</p>}
          {erro("perfil")}
        </div>
        {gabinete && (
          <div>
            <label className="rotulo">{perfil === "ASSESSOR" ? "Vereador para quem trabalha" : "Qual vereador é este usuário"}</label>
            <select name="vereadorId" required defaultValue={valores?.vereadorId ?? ""} className="campo">
              <option value="">Escolha…</option>
              {vereadores.filter((v) => v.ativo || v.id === valores?.vereadorId).map((v) => (
                <option key={v.id} value={v.id}>{v.nome} ({v.partido})</option>
              ))}
            </select>
            <p className="mt-1 text-xs text-slate-500">
              {perfil === "ASSESSOR" ? "O assessor só verá o nome e os documentos deste vereador." : "O vereador precisa estar cadastrado em Vereadores."}
            </p>
            {erro("vereadorId")}
          </div>
        )}
      </div>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      {estado.ok && <p className="text-sm text-green-700">{estado.ok}</p>}
      {estado.senhaProvisoria && <SenhaProvisoria senha={estado.senhaProvisoria} />}
      <button className="botao" disabled={pendente}>{pendente ? "Salvando…" : textoBotao}</button>
    </form>
  );
}

export function SenhaProvisoria({ senha }: { senha: string }) {
  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
      <p>
        Senha provisória: <span className="select-all font-mono text-base font-semibold">{senha}</span>
      </p>
      <p className="mt-1 text-slate-600">Passe ao usuário agora; ela não aparece de novo. No primeiro acesso, o sistema pede para criar uma senha nova.</p>
    </div>
  );
}

export function BotaoRedefinirSenha({ acao }: { acao: (estado: EstadoUsuario) => Promise<EstadoUsuario> }) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form action={enviar} className="space-y-2">
      <button className="botao-secundario" disabled={pendente}>{pendente ? "Gerando…" : "Gerar nova senha provisória"}</button>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      {estado.senhaProvisoria && <SenhaProvisoria senha={estado.senhaProvisoria} />}
    </form>
  );
}
