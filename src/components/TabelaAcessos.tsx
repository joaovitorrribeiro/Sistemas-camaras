"use client";

import { useActionState } from "react";
import type { EstadoAcessos } from "@/app/(interno)/usuarios/acoes";
import { ACESSOS, PERFIS_CONFIGURAVEIS, type Acesso, type MapaAcessos, type PerfilConfiguravel } from "@/lib/acessos";
import { PERFIS } from "@/lib/rotulos";

interface Props {
  acao: (estado: EstadoAcessos, form: FormData) => Promise<EstadoAcessos>;
  atuais: Record<PerfilConfiguravel, MapaAcessos>;
  personalizado: boolean;
}

const grupos = Object.entries(ACESSOS).reduce<Record<string, Acesso[]>>((g, [k, v]) => {
  (g[v.grupo] ??= []).push(k as Acesso);
  return g;
}, {});

export function TabelaAcessos({ acao, atuais, personalizado }: Props) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  return (
    <form action={enviar} className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-left">
              <th className="py-2 pr-3 font-medium">Função</th>
              <th className="px-2 py-2 text-center font-medium text-slate-500">{PERFIS.ADMIN}</th>
              {PERFIS_CONFIGURAVEIS.map((p) => (
                <th key={p} className="px-2 py-2 text-center font-medium">{PERFIS[p]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Object.entries(grupos).map(([grupo, chaves]) => [
              <tr key={grupo}>
                <td colSpan={2 + PERFIS_CONFIGURAVEIS.length} className="pt-4 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {grupo}
                </td>
              </tr>,
              ...chaves.map((k) => (
                <tr key={k} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-2 pr-3">
                    <div>{ACESSOS[k].titulo}</div>
                    {ACESSOS[k].dica && <div className="text-xs text-slate-500">{ACESSOS[k].dica}</div>}
                  </td>
                  <td className="px-2 text-center">
                    <input type="checkbox" checked disabled aria-label={`${PERFIS.ADMIN}: ${ACESSOS[k].titulo}`} className="h-4 w-4 opacity-50" />
                  </td>
                  {PERFIS_CONFIGURAVEIS.map((p) => (
                    <td key={p} className="px-2 text-center">
                      <input
                        type="checkbox"
                        name={`${p}:${k}`}
                        defaultChecked={atuais[p][k]}
                        aria-label={`${PERFIS[p]}: ${ACESSOS[k].titulo}`}
                        className="h-4 w-4 cursor-pointer accent-blue-700"
                      />
                    </td>
                  ))}
                </tr>
              )),
            ])}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500">
        O administrador tem sempre todos os acessos, e o cadastro de usuários é só dele. Vereador e assessor continuam presos ao
        próprio gabinete, a não ser que você marque “ver de todos os vereadores”.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button className="botao" disabled={pendente}>{pendente ? "Salvando…" : "Salvar acessos"}</button>
        {personalizado && (
          <button name="restaurar" value="1" className="botao-secundario" disabled={pendente}>
            Restaurar padrões
          </button>
        )}
        {estado.ok && <span className="text-sm text-green-700">{estado.ok}</span>}
        {estado.erro && <span className="text-sm text-red-700">{estado.erro}</span>}
      </div>
    </form>
  );
}
