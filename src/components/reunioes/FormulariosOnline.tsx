"use client";

import { useActionState } from "react";
import { chamarRobo, importarDoMeet, type EstadoForm } from "@/app/(interno)/reunioes/acoes";
import { TIPOS_REUNIAO } from "@/lib/reunioes/comum";

function agoraLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function CamposReuniao({ prefixo }: { prefixo: string }) {
  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="sm:col-span-3">
        <label className="rotulo" htmlFor={`${prefixo}-titulo`}>Título</label>
        <input id={`${prefixo}-titulo`} name="titulo" placeholder="Ex.: Reunião da Comissão de Finanças" className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor={`${prefixo}-tipo`}>Tipo</label>
        <select id={`${prefixo}-tipo`} name="tipo" defaultValue="ORDINARIA" className="campo">
          {Object.entries(TIPOS_REUNIAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div>
        <label className="rotulo" htmlFor={`${prefixo}-data`}>Data e hora</label>
        <input id={`${prefixo}-data`} name="data" type="datetime-local" defaultValue={agoraLocal()} className="campo" />
      </div>
    </div>
  );
}

export function FormularioMeet({ simulacao }: { simulacao: boolean }) {
  const [estado, enviar, pendente] = useActionState<EstadoForm, FormData>(importarDoMeet, {});
  return (
    <form action={enviar} className="cartao space-y-3">
      <div>
        <h3 className="font-medium">Buscar no Google Meet {simulacao && <span className="text-xs font-normal text-amber-700">(simulação)</span>}</h3>
        <p className="text-sm text-slate-600">Depois que a reunião acabar, o sistema busca a transcrição feita pelo próprio Meet, já com o nome de quem falou.</p>
      </div>
      <CamposReuniao prefixo="meet" />
      <div>
        <label className="rotulo" htmlFor="meet-link">Link ou código da reunião</label>
        <input id="meet-link" name="link" required placeholder="https://meet.google.com/abc-defg-hij" className="campo" />
      </div>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      <button className="botao" disabled={pendente}>{pendente ? "Buscando…" : "Buscar transcrição"}</button>
    </form>
  );
}

export function FormularioRobo({ simulacao, nomeRobo }: { simulacao: boolean; nomeRobo: string }) {
  const [estado, enviar, pendente] = useActionState<EstadoForm, FormData>(chamarRobo, {});
  return (
    <form action={enviar} className="cartao space-y-3">
      <div>
        <h3 className="font-medium">Mandar o robô para a reunião {simulacao && <span className="text-xs font-normal text-amber-700">(simulação)</span>}</h3>
        <p className="text-sm text-slate-600">
          Um participante chamado “{nomeRobo}” entra pelo link, grava e transcreve. Funciona com Meet, Zoom e Teams. Quem organiza a reunião precisa aceitar a entrada dele.
        </p>
      </div>
      <CamposReuniao prefixo="robo" />
      <div>
        <label className="rotulo" htmlFor="robo-link">Link da reunião</label>
        <input id="robo-link" name="link" required placeholder="https://meet.google.com/... ou https://zoom.us/j/..." className="campo" />
      </div>
      {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
      <button className="botao" disabled={pendente}>{pendente ? "Chamando…" : "Mandar o robô"}</button>
    </form>
  );
}
