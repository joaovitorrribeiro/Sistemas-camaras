// Guarda a gravação no próprio aparelho (IndexedDB) e envia ao servidor quando houver internet.
// Só roda no navegador.

export interface GravacaoLocal {
  clientId: string;
  titulo: string;
  tipo: string;
  data: string; // ISO
  origem: "CELULAR" | "ABA_NAVEGADOR";
  encerrada: boolean;
  finalizadaNoServidor: boolean;
  reuniaoId?: string;
  criadaEm: number;
  erro?: string;
}

export interface ParteLocal {
  clientId: string;
  ordem: number;
  mime: string;
  duracao: number;
  fechada: boolean;
  enviada: boolean;
}

interface PedacoLocal {
  clientId: string;
  ordem: number;
  seq: number;
  blob: Blob;
}

const BANCO = "v5-reunioes";
let bancoAberto: Promise<IDBDatabase> | null = null;

function abrir(): Promise<IDBDatabase> {
  bancoAberto ??= new Promise((ok, falha) => {
    const req = indexedDB.open(BANCO, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      db.createObjectStore("gravacoes", { keyPath: "clientId" });
      db.createObjectStore("partes", { keyPath: ["clientId", "ordem"] });
      const pedacos = db.createObjectStore("pedacos", { autoIncrement: true });
      pedacos.createIndex("parte", ["clientId", "ordem"]);
    };
    req.onsuccess = () => ok(req.result);
    req.onerror = () => falha(req.error);
  });
  return bancoAberto;
}

function pedido<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((ok, falha) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => falha(r.error);
  });
}

async function loja(nome: "gravacoes" | "partes" | "pedacos", modo: IDBTransactionMode = "readonly") {
  return (await abrir()).transaction(nome, modo).objectStore(nome);
}

export function novoClientId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function salvarGravacao(g: GravacaoLocal) {
  await pedido((await loja("gravacoes", "readwrite")).put(g));
}

export async function lerGravacoes(): Promise<GravacaoLocal[]> {
  const todas = await pedido((await loja("gravacoes")).getAll() as IDBRequest<GravacaoLocal[]>);
  return todas.sort((a, b) => b.criadaEm - a.criadaEm);
}

export async function lerPartes(clientId: string): Promise<ParteLocal[]> {
  const range = IDBKeyRange.bound([clientId, 0], [clientId, Number.MAX_SAFE_INTEGER]);
  return pedido((await loja("partes")).getAll(range) as IDBRequest<ParteLocal[]>);
}

export async function salvarParte(p: ParteLocal) {
  await pedido((await loja("partes", "readwrite")).put(p));
}

export async function atualizarParte(clientId: string, ordem: number, mudar: Partial<ParteLocal>) {
  const l = await loja("partes", "readwrite");
  const atual = (await pedido(l.get([clientId, ordem]))) as ParteLocal | undefined;
  if (atual) await pedido(l.put({ ...atual, ...mudar }));
}

export async function guardarPedaco(clientId: string, ordem: number, seq: number, blob: Blob) {
  await pedido((await loja("pedacos", "readwrite")).add({ clientId, ordem, seq, blob } satisfies PedacoLocal));
}

async function juntarPedacos(clientId: string, ordem: number, mime: string): Promise<Blob> {
  const indice = (await loja("pedacos")).index("parte");
  const pedacos = (await pedido(indice.getAll([clientId, ordem]))) as PedacoLocal[];
  pedacos.sort((a, b) => a.seq - b.seq);
  return new Blob(pedacos.map((p) => p.blob), { type: mime });
}

async function apagarPedacos(clientId: string, ordem: number) {
  const indice = (await loja("pedacos", "readwrite")).index("parte");
  const chaves = await pedido(indice.getAllKeys([clientId, ordem]));
  const l = await loja("pedacos", "readwrite");
  await Promise.all(chaves.map((k) => pedido(l.delete(k))));
}

/** Apaga do aparelho uma gravação já enviada (ou descartada). */
export async function apagarGravacao(clientId: string) {
  for (const p of await lerPartes(clientId)) {
    await apagarPedacos(clientId, p.ordem);
    await pedido((await loja("partes", "readwrite")).delete([clientId, p.ordem]));
  }
  await pedido((await loja("gravacoes", "readwrite")).delete(clientId));
}

export function extensaoDoMime(mime: string) {
  if (mime.includes("mp4")) return "m4a";
  if (mime.includes("ogg")) return "ogg";
  if (mime.includes("wav")) return "wav";
  return "webm";
}

/** Envia uma parte (ou só o pedido de finalizar). Lança erro com a mensagem do servidor. */
export async function enviarAoServidor(dados: {
  clientId: string;
  titulo: string;
  tipo: string;
  data: string;
  origem: string;
  parte?: { ordem: number; arquivo: Blob; nome: string; duracao: number };
  finalizar?: boolean;
}): Promise<{ id: string }> {
  const form = new FormData();
  form.append("clientId", dados.clientId);
  form.append("titulo", dados.titulo);
  form.append("tipo", dados.tipo);
  form.append("data", dados.data);
  form.append("origem", dados.origem);
  if (dados.parte) {
    form.append("ordem", String(dados.parte.ordem));
    form.append("duracao", String(Math.round(dados.parte.duracao)));
    form.append("arquivo", dados.parte.arquivo, dados.parte.nome);
  }
  if (dados.finalizar) form.append("finalizar", "1");
  const r = await fetch("/reunioes/envio", { method: "POST", body: form });
  const j = (await r.json().catch(() => ({}))) as { id?: string; erro?: string };
  if (!r.ok || !j.id) throw new Error(j.erro ?? `Falha no envio (erro ${r.status}).`);
  return { id: j.id };
}

let enviando: Promise<void> | null = null;
let deNovo: { clientId: string; ordem: number } | null | undefined = undefined;

/**
 * Envia tudo o que está guardado no aparelho e ainda não foi para o servidor.
 * A parte que está sendo gravada agora (clientId + ordem em `gravandoAgora`) fica para depois.
 */
export function enviarPendentes(gravandoAgora?: { clientId: string; ordem: number } | null): Promise<void> {
  // Já há um envio em andamento: roda mais uma vez quando ele acabar, com a situação mais nova
  if (enviando) {
    const primeiro = deNovo === undefined;
    deNovo = gravandoAgora ?? null;
    return primeiro
      ? enviando.then(() => {
          const g = deNovo;
          deNovo = undefined;
          return enviarPendentes(g);
        })
      : enviando;
  }
  const rodada = (async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    for (const g of await lerGravacoes()) {
      if (g.finalizadaNoServidor) continue;
      let tudoEnviado = true;
      for (const p of (await lerPartes(g.clientId)).sort((a, b) => a.ordem - b.ordem)) {
        if (p.enviada) continue;
        const ehAtual = gravandoAgora?.clientId === g.clientId && gravandoAgora.ordem === p.ordem;
        if (ehAtual || (!p.fechada && !g.encerrada && gravandoAgora?.clientId === g.clientId)) {
          tudoEnviado = false;
          continue;
        }
        const arquivo = await juntarPedacos(g.clientId, p.ordem, p.mime);
        if (arquivo.size === 0) {
          await atualizarParte(g.clientId, p.ordem, { enviada: true });
          continue;
        }
        try {
          const { id } = await enviarAoServidor({
            ...g,
            parte: { ordem: p.ordem, arquivo, nome: `parte-${String(p.ordem).padStart(3, "0")}.${extensaoDoMime(p.mime)}`, duracao: p.duracao },
          });
          await atualizarParte(g.clientId, p.ordem, { enviada: true, fechada: true });
          await apagarPedacos(g.clientId, p.ordem);
          await salvarGravacao({ ...g, reuniaoId: id, erro: undefined });
          g.reuniaoId = id;
        } catch (e) {
          await salvarGravacao({ ...g, erro: e instanceof Error ? e.message : "Falha no envio." });
          tudoEnviado = false;
          break;
        }
      }
      if (g.encerrada && tudoEnviado) {
        try {
          const { id } = await enviarAoServidor({ ...g, finalizar: true });
          await salvarGravacao({ ...g, reuniaoId: id, finalizadaNoServidor: true, erro: undefined });
        } catch (e) {
          await salvarGravacao({ ...g, erro: e instanceof Error ? e.message : "Falha ao concluir o envio." });
        }
      }
    }
  })();
  // Libera para a próxima rodada só quando esta terminar (mesmo sem internet, quando ela termina na hora)
  const atual: Promise<void> = rodada.finally(() => {
    if (enviando === atual) enviando = null;
  });
  enviando = atual;
  return atual;
}
