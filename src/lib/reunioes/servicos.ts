import "server-only";
import type { Camara } from "@/generated/prisma/client";
import { prisma } from "../db";
import type { Sessao } from "../sessao";
import { decifrar } from "../assinatura/segredo";
import { num } from "../emendas";
import { PADROES, type Segmento } from "./comum";

/** Registra no painel de consumo um uso que não é do Claude (transcrição, robô), com o custo estimado. */
export function registrarUsoServico(d: {
  sessao: Sessao;
  acao: "TRANSCRICAO" | "ROBO_REUNIAO" | "MEET_IMPORTACAO";
  modelo: string;
  sucesso: boolean;
  custoUsd: number;
  entrada: string;
  resultado?: string | null;
}) {
  return prisma.usoIa.create({
    data: {
      camaraId: d.sessao.camaraId,
      usuarioId: d.sessao.usuarioId,
      acao: d.acao,
      modelo: d.modelo,
      sucesso: d.sucesso,
      custoEstimadoUsd: d.custoUsd,
      entrada: d.entrada,
      resultado: d.resultado ?? null,
    },
  });
}

export async function nomesDosVereadores(camaraId: string) {
  const v = await prisma.vereador.findMany({ where: { camaraId, ativo: true }, orderBy: { nome: "asc" }, select: { nome: true, partido: true } });
  return v.map((x) => x.nome);
}

// ================= Transcrição (API compatível com a da OpenAI) =================

export function configTranscricao(c: Camara) {
  const chave = c.transcricaoChave ? decifrar(c.transcricaoChave) : null;
  return {
    modo: c.transcricaoModo,
    chave: chave ?? process.env.OPENAI_API_KEY ?? null,
    url: (c.transcricaoUrl || PADROES.transcricaoUrl).replace(/\/+$/, ""),
    modelo: c.transcricaoModelo || PADROES.transcricaoModelo,
    custoMinuto: num(c.transcricaoCustoMinutoUsd) ?? PADROES.transcricaoCustoMinutoUsd,
  };
}

/** Envia um arquivo de áudio para o serviço e devolve os trechos com o tempo de cada um. */
export async function transcreverArquivo(p: {
  url: string;
  chave: string;
  modelo: string;
  arquivo: { nome: string; tipoMime: string; conteudo: Uint8Array };
  dica: string;
}): Promise<{ segmentos: Segmento[]; duracao: number | null }> {
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(p.arquivo.conteudo)], { type: p.arquivo.tipoMime }), p.arquivo.nome);
  form.append("model", p.modelo);
  form.append("language", "pt");
  form.append("prompt", p.dica);
  // whisper-1 devolve os trechos com tempo; os modelos novos (gpt-4o-*) só aceitam json
  const detalhado = /whisper/i.test(p.modelo);
  form.append("response_format", detalhado ? "verbose_json" : "json");
  const r = await fetch(`${p.url}/audio/transcriptions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${p.chave}` },
    body: form,
    signal: AbortSignal.timeout(10 * 60 * 1000),
  });
  if (!r.ok) {
    const corpo = await r.text().catch(() => "");
    if (r.status === 401) throw new Error("Chave do serviço de transcrição inválida. Confira em Base da Câmara.");
    if (r.status === 413) throw new Error("O arquivo passa do limite do serviço de transcrição (25 MB).");
    throw new Error(`O serviço de transcrição recusou o áudio (erro ${r.status}). ${corpo.slice(0, 200)}`);
  }
  const j = (await r.json()) as { text?: string; duration?: number; segments?: { start: number; text: string }[] };
  const segmentos = j.segments?.length
    ? j.segments.map((s) => ({ inicio: s.start, texto: s.text }))
    : [{ inicio: 0, texto: j.text ?? "" }];
  return { segmentos, duracao: typeof j.duration === "number" ? j.duration : null };
}

// ================= Google Meet =================

const GOOGLE_AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN = "https://oauth2.googleapis.com/token";
const MEET_API = "https://meet.googleapis.com/v2";
export const ESCOPOS_MEET = ["openid", "email", "https://www.googleapis.com/auth/meetings.space.readonly"];

export function configMeet(c: Camara) {
  return {
    modo: c.meetModo,
    clientId: c.meetClientId,
    clientSecret: c.meetClientSecret ? decifrar(c.meetClientSecret) : null,
    refreshToken: c.meetRefreshToken ? decifrar(c.meetRefreshToken) : null,
    email: c.meetContaEmail,
  };
}

export function urlAutorizacaoGoogle(p: { clientId: string; redirectUri: string; state: string }) {
  const q = new URLSearchParams({
    client_id: p.clientId,
    redirect_uri: p.redirectUri,
    response_type: "code",
    scope: ESCOPOS_MEET.join(" "),
    access_type: "offline",
    prompt: "consent",
    state: p.state,
  });
  return `${GOOGLE_AUTH}?${q}`;
}

export async function trocarCodigoGoogle(p: { clientId: string; clientSecret: string; redirectUri: string; code: string }) {
  const r = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: p.clientId, client_secret: p.clientSecret, redirect_uri: p.redirectUri, code: p.code, grant_type: "authorization_code" }),
  });
  if (!r.ok) throw new Error(`O Google recusou a conexão (erro ${r.status}).`);
  const j = (await r.json()) as { refresh_token?: string; id_token?: string };
  let email: string | null = null;
  if (j.id_token) {
    try {
      email = JSON.parse(Buffer.from(j.id_token.split(".")[1], "base64url").toString("utf8")).email ?? null;
    } catch {
      email = null;
    }
  }
  return { refreshToken: j.refresh_token ?? null, email };
}

async function tokenDeAcessoGoogle(cfg: ReturnType<typeof configMeet>) {
  if (!cfg.clientId || !cfg.clientSecret || !cfg.refreshToken) throw new Error("Conecte a conta Google da Câmara em Base da Câmara.");
  const r = await fetch(GOOGLE_TOKEN, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: cfg.clientId, client_secret: cfg.clientSecret, refresh_token: cfg.refreshToken, grant_type: "refresh_token" }),
  });
  if (!r.ok) throw new Error("A conexão com o Google expirou. Conecte a conta de novo em Base da Câmara.");
  return ((await r.json()) as { access_token: string }).access_token;
}

async function meetGet<T>(token: string, caminho: string, params: Record<string, string> = {}): Promise<T> {
  const q = new URLSearchParams(params);
  const r = await fetch(`${MEET_API}/${caminho}${q.size ? `?${q}` : ""}`, { headers: { Authorization: `Bearer ${token}` } });
  if (r.status === 403) throw new Error("O Google negou acesso. A conta precisa ser do Google Workspace e ter organizado a reunião.");
  if (!r.ok) throw new Error(`Erro ao consultar o Google Meet (${r.status}).`);
  return (await r.json()) as T;
}

async function meetTodos<T>(token: string, caminho: string, chave: string): Promise<T[]> {
  const itens: T[] = [];
  let pageToken = "";
  for (let i = 0; i < 200; i++) {
    const j = await meetGet<Record<string, unknown>>(token, caminho, { pageSize: "100", ...(pageToken ? { pageToken } : {}) });
    itens.push(...((j[chave] as T[]) ?? []));
    pageToken = (j.nextPageToken as string) ?? "";
    if (!pageToken) break;
  }
  return itens;
}

interface ParticipanteMeet {
  name: string;
  signedinUser?: { displayName?: string };
  anonymousUser?: { displayName?: string };
  phoneUser?: { displayName?: string };
}

/** Busca a última reunião encerrada com esse código e devolve a transcrição feita pelo próprio Meet. */
export async function buscarTranscricaoMeet(cfg: ReturnType<typeof configMeet>, codigo: string) {
  const token = await tokenDeAcessoGoogle(cfg);
  const lista = await meetGet<{ conferenceRecords?: { name: string; startTime: string; endTime?: string }[] }>(token, "conferenceRecords", {
    filter: `space.meeting_code = "${codigo}"`,
  });
  const reuniao = (lista.conferenceRecords ?? []).filter((c) => c.endTime).sort((a, b) => b.startTime.localeCompare(a.startTime))[0];
  if (!reuniao) throw new Error("Nenhuma reunião encerrada com esse código foi encontrada nesta conta Google.");

  const participantes = await meetTodos<ParticipanteMeet>(token, `${reuniao.name}/participants`, "participants");
  const nomeDe = new Map(
    participantes.map((p) => [p.name, p.signedinUser?.displayName || p.anonymousUser?.displayName || p.phoneUser?.displayName || "Participante"]),
  );
  const transcricoes = await meetTodos<{ name: string }>(token, `${reuniao.name}/transcripts`, "transcripts");
  if (transcricoes.length === 0) {
    throw new Error("Essa reunião não teve a transcrição do Meet ligada. Na próxima, ligue “Transcrição” no Meet ou grave pela aba do navegador.");
  }
  const inicio = new Date(reuniao.startTime).getTime();
  const segmentos: Segmento[] = [];
  for (const t of transcricoes) {
    const entradas = await meetTodos<{ participant: string; text: string; startTime: string }>(token, `${t.name}/entries`, "transcriptEntries");
    for (const e of entradas) {
      segmentos.push({ inicio: (new Date(e.startTime).getTime() - inicio) / 1000, texto: e.text, falante: nomeDe.get(e.participant) });
    }
  }
  segmentos.sort((a, b) => a.inicio - b.inicio);
  const duracao = reuniao.endTime ? Math.round((new Date(reuniao.endTime).getTime() - inicio) / 1000) : 0;
  return { segmentos, duracao, inicio: new Date(reuniao.startTime), participantes: [...new Set(nomeDe.values())] };
}

// ================= Robô participante (Recall.ai) =================

export function configRobo(c: Camara) {
  return {
    modo: c.roboModo,
    regiao: c.roboRegiao || PADROES.roboRegiao,
    chave: c.roboChave ? decifrar(c.roboChave) : null,
    nome: c.roboNome || PADROES.roboNome,
    custoHora: num(c.roboCustoHoraUsd) ?? PADROES.roboCustoHoraUsd,
  };
}

function urlRecall(regiao: string, caminho: string) {
  if (!/^[a-z0-9-]+$/.test(regiao)) throw new Error("Região do robô inválida.");
  return `https://${regiao}.recall.ai/api/v1/${caminho}`;
}

export async function enviarRobo(cfg: ReturnType<typeof configRobo>, link: string, reuniaoId: string): Promise<string> {
  if (!cfg.chave) throw new Error("Informe a chave do serviço do robô em Base da Câmara.");
  const r = await fetch(urlRecall(cfg.regiao, "bot"), {
    method: "POST",
    headers: { Authorization: `Token ${cfg.chave}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      meeting_url: link,
      bot_name: cfg.nome,
      metadata: { reuniao: reuniaoId },
      recording_config: { transcript: { provider: { recallai_streaming: { language_code: "pt" } } } },
    }),
  });
  if (r.status === 401) throw new Error("Chave do serviço do robô inválida.");
  if (r.status === 507) throw new Error("O serviço do robô está sem vaga agora. Tente de novo em alguns minutos.");
  if (!r.ok) throw new Error(`O serviço do robô recusou o pedido (erro ${r.status}).`);
  return ((await r.json()) as { id: string }).id;
}

interface BotRecall {
  status_changes?: { code: string }[];
  recordings?: {
    started_at?: string;
    completed_at?: string;
    media_shortcuts?: { transcript?: { data?: { download_url?: string } } };
  }[];
}

/** Consulta o robô: devolve null enquanto a reunião não acabou, ou a transcrição quando ficar pronta. */
export async function consultarRobo(cfg: ReturnType<typeof configRobo>, roboId: string) {
  if (!cfg.chave) throw new Error("Informe a chave do serviço do robô em Base da Câmara.");
  const r = await fetch(urlRecall(cfg.regiao, `bot/${encodeURIComponent(roboId)}`), { headers: { Authorization: `Token ${cfg.chave}` } });
  if (!r.ok) throw new Error(`Erro ao consultar o robô (${r.status}).`);
  const bot = (await r.json()) as BotRecall;
  const ultimo = bot.status_changes?.at(-1)?.code;
  if (ultimo === "fatal") throw new Error("O robô não conseguiu entrar ou gravar a reunião. Confira o link e se a reunião aceita convidados.");
  const gravacao = bot.recordings?.[0];
  const url = gravacao?.media_shortcuts?.transcript?.data?.download_url;
  if (ultimo !== "done" || !url) return { pronto: false as const, situacao: ultimo ?? "aguardando" };

  const t = await fetch(url);
  if (!t.ok) throw new Error("Não foi possível baixar a transcrição do robô.");
  const blocos = (await t.json()) as { participant?: { name?: string }; words?: { text: string; start_timestamp?: { relative?: number } }[] }[];
  const segmentos: Segmento[] = blocos.map((b) => ({
    inicio: b.words?.[0]?.start_timestamp?.relative ?? 0,
    texto: (b.words ?? []).map((w) => w.text).join(" "),
    falante: b.participant?.name,
  }));
  const duracao =
    gravacao?.started_at && gravacao?.completed_at
      ? Math.round((new Date(gravacao.completed_at).getTime() - new Date(gravacao.started_at).getTime()) / 1000)
      : 0;
  return { pronto: true as const, segmentos, duracao };
}
