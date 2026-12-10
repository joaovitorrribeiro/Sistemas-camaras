"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { MINUTOS_POR_PARTE, TIPOS_REUNIAO, formatarDuracao } from "@/lib/reunioes/comum";
import {
  apagarGravacao,
  atualizarParte,
  enviarPendentes,
  guardarPedaco,
  lerGravacoes,
  lerPartes,
  novoClientId,
  salvarGravacao,
  salvarParte,
  type GravacaoLocal,
} from "@/lib/reunioes/fila-local";

type Modo = "celular" | "aba";

interface Ativa {
  gravacao: GravacaoLocal;
  stream: MediaStream; // o que é gravado (só áudio)
  fontes: MediaStream[]; // microfone e/ou tela, para desligar no fim
  contexto: AudioContext | null;
  recorder: MediaRecorder;
  ordem: number;
  inicioParte: number;
  inicio: number;
  cadeia: Promise<unknown>; // gravações no aparelho, na ordem em que acontecem
  parou: Promise<void>; // resolve quando a parte terminou de ser guardada
  mime: string;
}

const MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

function assinarConexao(avisar: () => void) {
  window.addEventListener("online", avisar);
  window.addEventListener("offline", avisar);
  return () => {
    window.removeEventListener("online", avisar);
    window.removeEventListener("offline", avisar);
  };
}

function agoraLocal() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function GravadorReuniao({ modo }: { modo: Modo }) {
  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState("ORDINARIA");
  const [data, setData] = useState(agoraLocal);
  const [comMicrofone, setComMicrofone] = useState(true);
  const [gravando, setGravando] = useState(false);
  const [tempo, setTempo] = useState(0);
  const [parte, setParte] = useState(1);
  const online = useSyncExternalStore(assinarConexao, () => navigator.onLine, () => true);
  const [gravandoId, setGravandoId] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [locais, setLocais] = useState<(GravacaoLocal & { pendentes: number })[]>([]);
  const ativa = useRef<Ativa | null>(null);
  const travaTela = useRef<WakeLockSentinel | null>(null);

  const atualizarLista = useCallback(async () => {
    const gs = await lerGravacoes();
    const comPendentes = await Promise.all(
      gs.map(async (g) => ({ ...g, pendentes: (await lerPartes(g.clientId)).filter((p) => !p.enviada).length })),
    );
    setLocais(comPendentes);
  }, []);

  const enviar = useCallback(async () => {
    const a = ativa.current;
    await enviarPendentes(a ? { clientId: a.gravacao.clientId, ordem: a.ordem } : null);
    await atualizarLista();
  }, [atualizarLista]);

  // Ao abrir a tela: envia o que ficou guardado de antes; e de novo sempre que a internet voltar
  useEffect(() => {
    const on = () => void enviar();
    window.addEventListener("online", on);
    const primeira = setTimeout(on, 0);
    const tentar = setInterval(on, 30_000);
    return () => {
      window.removeEventListener("online", on);
      clearTimeout(primeira);
      clearInterval(tentar);
    };
  }, [enviar]);

  // Aviso ao fechar a página no meio da gravação
  useEffect(() => {
    if (!gravando) return;
    const aviso = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [gravando]);

  const pedirTelaLigada = async () => {
    try {
      travaTela.current = await navigator.wakeLock?.request("screen");
    } catch {
      travaTela.current = null; // aparelho não deixa: o aviso na tela pede para não bloquear
    }
  };

  const iniciarParte = (a: Omit<Ativa, "recorder" | "inicioParte" | "cadeia" | "parou"> & { cadeia?: Promise<unknown> }, ordem: number): Ativa => {
    const recorder = new MediaRecorder(a.stream, { mimeType: a.mime || undefined, audioBitsPerSecond: 32_000 });
    const mime = recorder.mimeType || a.mime || "audio/webm";
    const clientId = a.gravacao.clientId;
    const inicioParte = Date.now();
    let avisarFim: () => void = () => undefined;
    const parou = new Promise<void>((ok) => { avisarFim = ok; });
    const nova: Ativa = { ...a, recorder, ordem, inicioParte, cadeia: a.cadeia ?? Promise.resolve(), parou };
    let seq = 0;
    nova.cadeia = nova.cadeia.then(() => salvarParte({ clientId, ordem, mime, duracao: 0, fechada: false, enviada: false }));
    recorder.ondataavailable = (e) => {
      if (!e.data.size) return;
      const n = seq++;
      const duracao = (Date.now() - inicioParte) / 1000;
      nova.cadeia = nova.cadeia.then(() => guardarPedaco(clientId, ordem, n, e.data)).then(() => atualizarParte(clientId, ordem, { duracao }));
    };
    recorder.onstop = () => {
      const duracao = (Date.now() - inicioParte) / 1000;
      nova.cadeia = nova.cadeia.then(() => atualizarParte(clientId, ordem, { fechada: true, duracao }));
      void nova.cadeia.then(() => { avisarFim(); void enviar(); });
    };
    // Um pedaço a cada 10 segundos vai para o aparelho: se a bateria acabar, perde-se no máximo isso
    recorder.start(10_000);
    return nova;
  };

  const encerrar = useCallback(async () => {
    const a = ativa.current;
    if (!a) return;
    setGravando(false);
    // Espera o último pedaço ser guardado antes de marcar a gravação como encerrada
    if (a.recorder.state !== "inactive") {
      a.recorder.stop();
      await a.parou;
    }
    await a.cadeia;
    a.fontes.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    await a.contexto?.close().catch(() => undefined);
    await travaTela.current?.release().catch(() => undefined);
    await salvarGravacao({ ...a.gravacao, encerrada: true });
    ativa.current = null;
    setGravandoId(null);
    await enviar();
  }, [enviar]);

  // Relógio e troca de parte a cada 10 minutos (cada parte é um arquivo completo)
  useEffect(() => {
    if (!gravando) return;
    const t = setInterval(() => {
      const a = ativa.current;
      if (!a) return;
      setTempo((Date.now() - a.inicio) / 1000);
      if (Date.now() - a.inicioParte >= MINUTOS_POR_PARTE * 60_000) {
        a.recorder.stop();
        ativa.current = iniciarParte({ ...a, cadeia: undefined }, a.ordem + 1);
        setParte(a.ordem + 1);
      }
    }, 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gravando]);

  const comecar = async () => {
    setErro(null);
    if (typeof MediaRecorder === "undefined") {
      setErro("Este navegador não grava áudio. Use o Chrome (Android ou computador) ou o Safari atualizado (iPhone).");
      return;
    }
    const mime = MIMES.find((m) => MediaRecorder.isTypeSupported(m)) ?? "";
    let stream: MediaStream;
    const fontes: MediaStream[] = [];
    let contexto: AudioContext | null = null;
    try {
      if (modo === "celular") {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
        fontes.push(mic);
        stream = mic;
      } else {
        if (!navigator.mediaDevices.getDisplayMedia) throw new Error("sem-tela");
        const tela = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
        fontes.push(tela);
        if (tela.getAudioTracks().length === 0) {
          tela.getTracks().forEach((t) => t.stop());
          setErro("O áudio da aba não veio. Clique de novo, escolha a aba da reunião e deixe marcado “Compartilhar áudio da guia”.");
          return;
        }
        // Junta o som da aba (os outros participantes) com o seu microfone (a sua voz não sai pela aba)
        contexto = new AudioContext();
        const destino = contexto.createMediaStreamDestination();
        contexto.createMediaStreamSource(new MediaStream(tela.getAudioTracks())).connect(destino);
        if (comMicrofone) {
          try {
            const mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
            fontes.push(mic);
            contexto.createMediaStreamSource(mic).connect(destino);
          } catch {
            setErro("Sem acesso ao microfone: só o som da aba será gravado.");
          }
        }
        stream = destino.stream;
        // Se parar o compartilhamento pelo navegador, encerra a gravação
        tela.getVideoTracks()[0]?.addEventListener("ended", () => void encerrar());
      }
    } catch (e) {
      const nome = e instanceof Error ? e.name : "";
      setErro(
        nome === "NotAllowedError"
          ? "O navegador não deu permissão. Toque no cadeado ao lado do endereço e libere o microfone (ou o compartilhamento de tela)."
          : modo === "aba"
            ? "Não foi possível gravar a aba. Use o Chrome ou o Edge no computador."
            : "Não foi possível usar o microfone deste aparelho.",
      );
      return;
    }

    const gravacao: GravacaoLocal = {
      clientId: novoClientId(),
      titulo: titulo.trim() || `${TIPOS_REUNIAO[tipo as keyof typeof TIPOS_REUNIAO]} de ${new Date(data).toLocaleDateString("pt-BR")}`,
      tipo,
      data: new Date(data).toISOString(),
      origem: modo === "celular" ? "CELULAR" : "ABA_NAVEGADOR",
      encerrada: false,
      finalizadaNoServidor: false,
      criadaEm: Date.now(),
    };
    await salvarGravacao(gravacao);
    ativa.current = iniciarParte({ gravacao, stream, fontes, contexto, ordem: 1, inicio: Date.now(), mime }, 1);
    setParte(1);
    setTempo(0);
    setGravando(true);
    setGravandoId(gravacao.clientId);
    if (modo === "celular") await pedirTelaLigada();
    await atualizarLista();
  };

  const descartar = async (clientId: string) => {
    await apagarGravacao(clientId);
    await atualizarLista();
  };

  const encerrarAntiga = async (g: GravacaoLocal) => {
    await salvarGravacao({ ...g, encerrada: true });
    await enviar();
  };

  return (
    <div className="space-y-6">
      {!gravando ? (
        <div className="cartao space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <label className="rotulo" htmlFor="titulo">Título</label>
              <input id="titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ex.: 32ª Reunião Ordinária" className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="tipo">Tipo</label>
              <select id="tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="campo">
                {Object.entries(TIPOS_REUNIAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="rotulo" htmlFor="data">Data e hora</label>
              <input id="data" type="datetime-local" value={data} onChange={(e) => setData(e.target.value)} className="campo" />
            </div>
          </div>
          {modo === "aba" && (
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" checked={comMicrofone} onChange={(e) => setComMicrofone(e.target.checked)} className="mt-1" />
              <span>Gravar também o meu microfone (a sua voz não sai pelo som da aba)</span>
            </label>
          )}
          <button onClick={comecar} className="botao w-full py-4 text-base sm:w-auto">
            {modo === "celular" ? "🎙️ Começar a gravar" : "🖥️ Escolher a aba da reunião e gravar"}
          </button>
          {modo === "aba" && (
            <p className="text-xs text-slate-500">
              Funciona no Chrome e no Edge do computador. Na janela que abrir, escolha a aba do Meet, Zoom ou Teams e deixe marcado “Compartilhar áudio da guia”.
            </p>
          )}
        </div>
      ) : (
        <div className="cartao space-y-4 border-red-200 bg-red-50/40 text-center">
          <p className="flex items-center justify-center gap-2 text-sm font-semibold text-red-700">
            <span className="inline-block h-3 w-3 animate-pulse rounded-full bg-red-600" /> Gravando
          </p>
          <p className="text-5xl font-semibold tabular-nums">{formatarDuracao(tempo)}</p>
          <p className="text-sm text-slate-600">
            Parte {parte} · {online ? "com internet: as partes vão sendo enviadas" : "sem internet: tudo fica guardado no aparelho e é enviado quando a conexão voltar"}
          </p>
          {modo === "celular" && <p className="text-xs text-slate-500">Deixe a tela ligada e o celular perto de quem fala. Não feche esta página.</p>}
          <button onClick={() => void encerrar()} className="botao bg-red-700 px-8 py-4 text-base hover:bg-red-800">
            ⏹ Encerrar gravação
          </button>
        </div>
      )}

      {erro && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">{erro}</p>}

      {locais.length > 0 && (
        <div className="cartao space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Gravações neste aparelho</h2>
            <span className={`text-xs ${online ? "text-emerald-700" : "text-amber-700"}`}>{online ? "● Com internet" : "● Sem internet"}</span>
          </div>
          <ul className="divide-y divide-slate-100 text-sm">
            {locais.map((g) => {
              const atual = gravandoId === g.clientId;
              return (
                <li key={g.clientId} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                  <span className="font-medium">{g.titulo}</span>
                  <span className="text-slate-600">
                    {atual
                      ? "gravando agora"
                      : g.finalizadaNoServidor
                        ? "✓ enviada"
                        : g.encerrada
                          ? `${g.pendentes} parte(s) aguardando envio`
                          : "interrompida (a página fechou durante a gravação)"}
                  </span>
                  {g.erro && !g.finalizadaNoServidor && <span className="text-xs text-red-700">{g.erro}</span>}
                  <span className="ml-auto flex gap-3">
                    {g.reuniaoId && g.finalizadaNoServidor && <Link href={`/reunioes/${g.reuniaoId}`} className="text-marca hover:underline">Abrir</Link>}
                    {!atual && !g.encerrada && <button onClick={() => void encerrarAntiga(g)} className="text-marca hover:underline">Encerrar e enviar</button>}
                    {!atual && g.encerrada && !g.finalizadaNoServidor && <button onClick={() => void enviar()} className="text-marca hover:underline">Enviar agora</button>}
                    {!atual && g.finalizadaNoServidor && <button onClick={() => void descartar(g.clientId)} className="text-slate-500 hover:underline">Tirar da lista</button>}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
