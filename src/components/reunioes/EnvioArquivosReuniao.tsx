"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LIMITE_PARTE_BYTES, MINUTOS_POR_PARTE, TIPOS_REUNIAO, formatarDuracao, tipoMimeAceito } from "@/lib/reunioes/comum";
import { enviarAoServidor, novoClientId } from "@/lib/reunioes/fila-local";

const TAXA = 16_000; // 16 kHz, mono: suficiente para voz e cabe 10 minutos em ~19 MB

function agoraLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

/** Duração do arquivo lida pelo próprio navegador (0 se não conseguir). */
function lerDuracao(arquivo: File): Promise<number> {
  return new Promise((ok) => {
    const url = URL.createObjectURL(arquivo);
    const el = document.createElement(arquivo.type.startsWith("video") ? "video" : "audio");
    el.preload = "metadata";
    const fim = (v: number) => { URL.revokeObjectURL(url); ok(Number.isFinite(v) ? v : 0); };
    el.onloadedmetadata = () => fim(el.duration);
    el.onerror = () => fim(0);
    setTimeout(() => fim(0), 8000);
    el.src = url;
  });
}

function wav(amostras: Float32Array): Blob {
  const buffer = new ArrayBuffer(44 + amostras.length * 2);
  const v = new DataView(buffer);
  const texto = (o: number, s: string) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  texto(0, "RIFF");
  v.setUint32(4, 36 + amostras.length * 2, true);
  texto(8, "WAVE");
  texto(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, TAXA, true);
  v.setUint32(28, TAXA * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  texto(36, "data");
  v.setUint32(40, amostras.length * 2, true);
  for (let i = 0; i < amostras.length; i++) {
    const s = Math.max(-1, Math.min(1, amostras[i]));
    v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}

/**
 * Arquivo grande (ex.: vídeo de 2 horas): o navegador extrai só o áudio, em qualidade de voz,
 * e corta em partes de 10 minutos, que cabem no limite do serviço de transcrição.
 */
async function dividirEmPartes(arquivo: File): Promise<{ blob: Blob; duracao: number }[]> {
  const ctx = new OfflineAudioContext(1, TAXA, TAXA);
  const audio = await ctx.decodeAudioData(await arquivo.arrayBuffer());
  // Mistura os canais em mono
  const total = audio.length;
  const mono = new Float32Array(total);
  for (let c = 0; c < audio.numberOfChannels; c++) {
    const canal = audio.getChannelData(c);
    for (let i = 0; i < total; i++) mono[i] += canal[i] / audio.numberOfChannels;
  }
  const porParte = MINUTOS_POR_PARTE * 60 * audio.sampleRate;
  const partes: { blob: Blob; duracao: number }[] = [];
  for (let i = 0; i < total; i += porParte) {
    const pedaco = mono.subarray(i, Math.min(total, i + porParte));
    partes.push({ blob: wav(pedaco), duracao: pedaco.length / audio.sampleRate });
  }
  return partes;
}

export function EnvioArquivosReuniao() {
  const router = useRouter();
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState("ORDINARIA");
  const [data, setData] = useState(agoraLocal);
  const [arquivos, setArquivos] = useState<File[]>([]);
  const [andamento, setAndamento] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const enviar = async () => {
    setErro(null);
    if (arquivos.length === 0) { setErro("Escolha pelo menos um arquivo."); return; }
    const invalido = arquivos.find((a) => !tipoMimeAceito(a.type, a.name));
    if (invalido) { setErro(`"${invalido.name}" não é áudio nem vídeo.`); return; }
    const meta = {
      clientId: novoClientId(),
      titulo: titulo.trim() || `${TIPOS_REUNIAO[tipo as keyof typeof TIPOS_REUNIAO]} de ${new Date(data).toLocaleDateString("pt-BR")}`,
      tipo,
      data: new Date(data).toISOString(),
      origem: "UPLOAD",
    };
    try {
      let ordem = 0;
      let id = "";
      for (const [n, arq] of arquivos.entries()) {
        const rotulo = arquivos.length > 1 ? `arquivo ${n + 1} de ${arquivos.length}` : "arquivo";
        if (arq.size <= LIMITE_PARTE_BYTES - 512 * 1024) {
          setAndamento(`Enviando ${rotulo}…`);
          const duracao = await lerDuracao(arq);
          ({ id } = await enviarAoServidor({ ...meta, parte: { ordem: ++ordem, arquivo: arq, nome: arq.name, duracao } }));
          continue;
        }
        setAndamento(`Preparando ${rotulo} (${Math.round(arq.size / 1024 / 1024)} MB): separando o áudio em partes de ${MINUTOS_POR_PARTE} minutos…`);
        let partes: { blob: Blob; duracao: number }[];
        try {
          partes = await dividirEmPartes(arq);
        } catch {
          throw new Error(`Não foi possível abrir "${arq.name}" neste navegador. Tente pelo Chrome no computador, ou envie só o áudio (MP3/M4A) em arquivos de até 25 MB.`);
        }
        for (const [i, p] of partes.entries()) {
          setAndamento(`Enviando ${rotulo}: parte ${i + 1} de ${partes.length} (${formatarDuracao(p.duracao)})…`);
          ({ id } = await enviarAoServidor({ ...meta, parte: { ordem: ++ordem, arquivo: p.blob, nome: `${arq.name}-parte-${i + 1}.wav`, duracao: p.duracao } }));
        }
      }
      setAndamento("Concluindo…");
      ({ id } = await enviarAoServidor({ ...meta, finalizar: true }));
      router.push(`/reunioes/${id}`);
    } catch (e) {
      setAndamento(null);
      setErro(e instanceof Error ? e.message : "Falha no envio.");
    }
  };

  return (
    <div className="cartao space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <label className="rotulo" htmlFor="tituloArq">Título</label>
          <input id="tituloArq" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: 32ª Reunião Ordinária" className="campo" />
        </div>
        <div>
          <label className="rotulo" htmlFor="tipoArq">Tipo</label>
          <select id="tipoArq" value={tipo} onChange={(e) => setTipo(e.target.value)} className="campo">
            {Object.entries(TIPOS_REUNIAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="dataArq">Data e hora</label>
          <input id="dataArq" type="datetime-local" value={data} onChange={(e) => setData(e.target.value)} className="campo" />
        </div>
      </div>
      <div>
        <label className="rotulo" htmlFor="arquivos">Arquivos de áudio ou vídeo</label>
        <input
          id="arquivos"
          type="file"
          multiple
          accept="audio/*,video/*,.mp3,.m4a,.wav,.ogg,.opus,.webm,.mp4,.aac,.amr"
          onChange={(e) => setArquivos(Array.from(e.target.files ?? []))}
          className="text-sm"
        />
        <p className="mt-1 text-xs text-slate-500">
          MP3, M4A, WAV, OGG, MP4 e outros. Se a reunião estiver em vários arquivos, escolha todos na ordem. Arquivos grandes são divididos aqui mesmo, no navegador.
        </p>
      </div>
      <button onClick={enviar} disabled={!!andamento} className="botao">{andamento ? "Enviando…" : "Enviar"}</button>
      {andamento && <p className="text-sm text-slate-600">{andamento}</p>}
      {erro && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">{erro}</p>}
    </div>
  );
}
