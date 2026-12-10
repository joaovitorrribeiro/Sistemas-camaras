"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { gerarAtaDaReuniao, transcrever, verificarRobo } from "@/app/(interno)/reunioes/acoes";

const ACOES = {
  transcrever: { fn: transcrever, rotulo: "Transcrever o áudio", andamento: "Transcrevendo… (pode levar alguns minutos em reuniões longas)" },
  ata: { fn: gerarAtaDaReuniao, rotulo: "✨ Gerar ata com IA", andamento: "A IA está escrevendo a ata… (até alguns minutos)" },
  robo: { fn: verificarRobo, rotulo: "Ver se a reunião terminou", andamento: "Consultando o robô…" },
} as const;

export function BotaoProcessar({ reuniaoId, acao, rotulo, secundario }: { reuniaoId: string; acao: keyof typeof ACOES; rotulo?: string; secundario?: boolean }) {
  const router = useRouter();
  const [pendente, iniciar] = useTransition();
  const [msg, setMsg] = useState<{ tipo: "erro" | "aviso"; texto: string } | null>(null);
  const a = ACOES[acao];
  const clicar = () => {
    setMsg(null);
    iniciar(async () => {
      const r = await a.fn(reuniaoId);
      if (!r.ok) setMsg({ tipo: "erro", texto: r.erro });
      else if (r.aviso) setMsg({ tipo: "aviso", texto: r.aviso });
      router.refresh();
    });
  };
  return (
    <div className="space-y-2">
      <button onClick={clicar} disabled={pendente} className={secundario ? "botao-secundario" : "botao"}>
        {pendente ? "Aguarde…" : rotulo ?? a.rotulo}
      </button>
      {pendente && <p className="text-sm text-slate-600">{a.andamento}</p>}
      {msg && <p className={`rounded-md p-2 text-sm ${msg.tipo === "erro" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-800"}`}>{msg.texto}</p>}
    </div>
  );
}
