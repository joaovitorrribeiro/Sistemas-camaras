"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeGerenciarReunioes } from "@/lib/permissoes";
import { gerarAta, transcreverReuniao, type Resultado } from "@/lib/reunioes/processar";
import {
  TIPOS_REUNIAO,
  codigoDoMeet,
  custoRoboUsd,
  linkDeReuniaoValido,
  montarTranscricao,
  transcricaoSimulada,
  type Pendencia,
  type TipoReuniaoChave,
} from "@/lib/reunioes/comum";
import { RESULTADOS_PAUTA, situacaoDepois, type ResultadoPautaChave } from "@/lib/pauta-ciclo";
import { buscarTranscricaoMeet, configMeet, configRobo, consultarRobo, enviarRobo, nomesDosVereadores, registrarUsoServico } from "@/lib/reunioes/servicos";

async function exigirGestor() {
  const sessao = await exigirSessao();
  if (!podeGerenciarReunioes(sessao)) throw new Error("Sem permissão");
  return sessao;
}

async function daCamara(id: string, camaraId: string) {
  const r = await prisma.reuniao.findFirst({ where: { id, camaraId } });
  if (!r) throw new Error("Reunião não encontrada");
  return r;
}

function lerDados(form: FormData) {
  const titulo = String(form.get("titulo") ?? "").trim().slice(0, 200);
  const tipoBruto = String(form.get("tipo") ?? "");
  const tipo = (tipoBruto in TIPOS_REUNIAO ? tipoBruto : "ORDINARIA") as TipoReuniaoChave;
  // Campo datetime-local vem sem fuso: é o horário de Brasília (MG não tem horário de verão)
  const bruto = String(form.get("data") ?? "");
  const d = new Date(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(bruto) ? `${bruto}:00-03:00` : bruto);
  return { titulo, tipo, data: Number.isNaN(d.getTime()) ? new Date() : d };
}

export async function transcrever(id: string): Promise<Resultado> {
  const sessao = await exigirGestor();
  const r = await transcreverReuniao(sessao, id);
  revalidatePath(`/reunioes/${id}`);
  return r;
}

export async function gerarAtaDaReuniao(id: string): Promise<Resultado> {
  const sessao = await exigirGestor();
  const r = await gerarAta(sessao, id);
  revalidatePath(`/reunioes/${id}`);
  return r;
}

export async function salvarAta(id: string, form: FormData) {
  const sessao = await exigirGestor();
  const r = await daCamara(id, sessao.camaraId);
  if (r.situacao === "ATA_FINALIZADA") return; // ata finalizada não se edita
  const ata = String(form.get("ata") ?? "");
  const pautaProxima = String(form.get("pautaProxima") ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  await prisma.reuniao.update({ where: { id }, data: { ata, pautaProxima } });
  revalidatePath(`/reunioes/${id}`);
}

export async function salvarDados(id: string, form: FormData) {
  const sessao = await exigirGestor();
  await daCamara(id, sessao.camaraId);
  const d = lerDados(form);
  await prisma.reuniao.update({ where: { id }, data: { ...d, titulo: d.titulo || "Reunião sem título" } });
  revalidatePath(`/reunioes/${id}`);
}

export async function alternarPendencia(id: string, indice: number) {
  const sessao = await exigirGestor();
  const r = await daCamara(id, sessao.camaraId);
  const lista = (Array.isArray(r.pendencias) ? r.pendencias : []) as unknown as Pendencia[];
  if (!lista[indice]) return;
  const finalizar = !lista[indice].concluida;
  lista[indice] = finalizar
    ? { ...lista[indice], concluida: true, concluidaEm: new Date().toISOString(), concluidaPor: sessao.nome }
    : { ...lista[indice], concluida: false, concluidaEm: undefined, concluidaPor: undefined };
  await prisma.reuniao.update({ where: { id }, data: { pendencias: lista as unknown as object[] } });
  revalidatePath(`/reunioes/${id}`);
  revalidatePath("/reunioes");
}

export async function excluirReuniao(id: string) {
  const sessao = await exigirGestor();
  await daCamara(id, sessao.camaraId);
  await prisma.reuniao.delete({ where: { id } });
  revalidatePath("/reunioes");
  redirect("/reunioes");
}

export interface EstadoForm {
  erro?: string;
}

/** Google Meet: busca a transcrição feita pelo próprio Meet depois que a reunião acabou. */
export async function importarDoMeet(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const sessao = await exigirGestor();
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });
  const cfg = configMeet(camara);
  if (cfg.modo === "DESATIVADA") return { erro: "A busca no Google Meet está desligada em Base da Câmara." };
  const codigo = codigoDoMeet(String(form.get("link") ?? ""));
  if (!codigo) return { erro: "Cole o link do Meet (meet.google.com/abc-defg-hij) ou só o código." };
  const dados = lerDados(form);

  let transcricao: string;
  let duracao: number;
  let data = dados.data;
  if (cfg.modo === "SIMULACAO") {
    const vereadores = await nomesDosVereadores(sessao.camaraId);
    duracao = 75 * 60;
    transcricao = `[Transcrição de exemplo: a busca no Google Meet está em modo simulação]\n${montarTranscricao([{ deslocamento: 0, segmentos: transcricaoSimulada({ vereadores, duracaoSegundos: duracao }) }])}`;
  } else {
    try {
      const r = await buscarTranscricaoMeet(cfg, codigo);
      duracao = r.duracao;
      data = r.inicio;
      transcricao = `Participantes conectados: ${r.participantes.join(", ")}\n\n${montarTranscricao([{ deslocamento: 0, segmentos: r.segmentos }])}`;
      await registrarUsoServico({ sessao, acao: "MEET_IMPORTACAO", modelo: "google-meet", sucesso: true, custoUsd: 0, entrada: `Meet ${codigo}` });
    } catch (e) {
      return { erro: e instanceof Error ? e.message : "Falha ao buscar no Google Meet." };
    }
  }
  const r = await prisma.reuniao.create({
    data: {
      camaraId: sessao.camaraId,
      titulo: dados.titulo || "Reunião online",
      tipo: dados.tipo,
      data,
      origem: "GOOGLE_MEET",
      situacao: "TRANSCRITA",
      criadaPorId: sessao.usuarioId,
      duracaoSegundos: duracao,
      linkReuniao: `https://meet.google.com/${codigo}`,
      transcricao,
    },
  });
  redirect(`/reunioes/${r.id}`);
}

/** Robô participante: entra na reunião pelo link, grava e transcreve; o resultado chega quando a reunião acabar. */
export async function chamarRobo(_: EstadoForm, form: FormData): Promise<EstadoForm> {
  const sessao = await exigirGestor();
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });
  const cfg = configRobo(camara);
  if (cfg.modo === "DESATIVADA") return { erro: "O robô de reunião está desligado em Base da Câmara." };
  const link = String(form.get("link") ?? "").trim();
  if (!linkDeReuniaoValido(link)) return { erro: "Cole o link completo da reunião (Google Meet, Zoom, Teams ou Webex), começando com https://." };
  const dados = lerDados(form);
  const r = await prisma.reuniao.create({
    data: {
      camaraId: sessao.camaraId,
      titulo: dados.titulo || "Reunião online",
      tipo: dados.tipo,
      data: dados.data,
      origem: "ROBO",
      situacao: "AGUARDANDO_ROBO",
      criadaPorId: sessao.usuarioId,
      linkReuniao: link,
    },
  });
  try {
    const roboId = cfg.modo === "SIMULACAO" ? `simulado-${randomBytes(6).toString("hex")}` : await enviarRobo(cfg, link, r.id);
    await prisma.reuniao.update({ where: { id: r.id }, data: { roboId } });
  } catch (e) {
    await prisma.reuniao.delete({ where: { id: r.id } });
    return { erro: e instanceof Error ? e.message : "Falha ao chamar o robô." };
  }
  redirect(`/reunioes/${r.id}`);
}

export async function verificarRobo(id: string): Promise<Resultado> {
  const sessao = await exigirGestor();
  const reuniao = await daCamara(id, sessao.camaraId);
  if (reuniao.origem !== "ROBO" || !reuniao.roboId) return { ok: false, erro: "Esta reunião não usa o robô." };
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });
  const cfg = configRobo(camara);

  let segmentosTexto: string;
  let duracao: number;
  if (reuniao.roboId.startsWith("simulado-")) {
    const vereadores = await nomesDosVereadores(sessao.camaraId);
    duracao = 60 * 60;
    segmentosTexto = `[Transcrição de exemplo: o robô está em modo simulação]\n${montarTranscricao([{ deslocamento: 0, segmentos: transcricaoSimulada({ vereadores, duracaoSegundos: duracao }) }])}`;
  } else {
    try {
      const r = await consultarRobo(cfg, reuniao.roboId);
      if (!r.pronto) return { ok: true, aviso: `A reunião ainda não terminou ou a transcrição está sendo preparada (situação do robô: ${r.situacao}). Confira de novo em alguns minutos.` };
      duracao = r.duracao;
      segmentosTexto = montarTranscricao([{ deslocamento: 0, segmentos: r.segmentos }]);
      await registrarUsoServico({ sessao, acao: "ROBO_REUNIAO", modelo: "recall.ai", sucesso: true, custoUsd: custoRoboUsd(duracao, cfg.custoHora), entrada: `Reunião: ${reuniao.titulo} (${Math.round(duracao / 60)} min)` });
    } catch (e) {
      return { ok: false, erro: e instanceof Error ? e.message : "Falha ao consultar o robô." };
    }
  }
  await prisma.reuniao.update({ where: { id }, data: { transcricao: segmentosTexto, duracaoSegundos: duracao, situacao: "TRANSCRITA", erro: null } });
  revalidatePath(`/reunioes/${id}`);
  return { ok: true };
}

// ----- Ata finalizada -----

/** A secretaria aprova a ata: ela fica travada (sem editar, transcrever ou gerar de novo). */
export async function finalizarAta(id: string) {
  const sessao = await exigirGestor();
  const r = await daCamara(id, sessao.camaraId);
  if (r.situacao !== "ATA_GERADA" || !r.ata?.trim()) return;
  await prisma.reuniao.update({ where: { id }, data: { situacao: "ATA_FINALIZADA", ataFinalizadaEm: new Date(), ataFinalizadaPor: sessao.nome } });
  revalidatePath(`/reunioes/${id}`);
  revalidatePath("/reunioes");
}

/** Só o administrador reabre uma ata finalizada (para corrigir um erro). */
export async function reabrirAta(id: string) {
  const sessao = await exigirGestor();
  if (sessao.perfil !== "ADMIN") throw new Error("Só o administrador reabre uma ata finalizada.");
  const r = await daCamara(id, sessao.camaraId);
  if (r.situacao !== "ATA_FINALIZADA") return;
  await prisma.reuniao.update({ where: { id }, data: { situacao: "ATA_GERADA", ataFinalizadaEm: null, ataFinalizadaPor: null } });
  revalidatePath(`/reunioes/${id}`);
  revalidatePath("/reunioes");
}

// ----- Ciclo da pauta -----

export async function vincularPauta(reuniaoId: string, form: FormData) {
  const sessao = await exigirGestor();
  await daCamara(reuniaoId, sessao.camaraId);
  const pautaId = String(form.get("pautaId") ?? "");
  const pauta = await prisma.pauta.findFirst({ where: { id: pautaId, camaraId: sessao.camaraId } });
  if (!pauta) return;
  await prisma.pauta.update({ where: { id: pauta.id }, data: { reuniaoId } });
  revalidatePath(`/reunioes/${reuniaoId}`);
  revalidatePath("/pauta");
}

export async function desvincularPauta(reuniaoId: string, pautaId: string) {
  const sessao = await exigirGestor();
  await daCamara(reuniaoId, sessao.camaraId);
  await prisma.pauta.updateMany({ where: { id: pautaId, camaraId: sessao.camaraId, reuniaoId, conferidaEm: null }, data: { reuniaoId: null } });
  revalidatePath(`/reunioes/${reuniaoId}`);
  revalidatePath("/pauta");
}

/**
 * A secretaria confere o resultado de cada proposição da pauta (sugerido pela ata ou escolhido à mão)
 * e só então ele vale: aprovada e rejeitada mudam a situação; adiada volta para a fila (protocolada).
 * Item deixado em branco continua "em pauta".
 */
export async function conferirResultados(reuniaoId: string, pautaId: string, form: FormData) {
  const sessao = await exigirGestor();
  await daCamara(reuniaoId, sessao.camaraId);
  const pauta = await prisma.pauta.findFirst({ where: { id: pautaId, camaraId: sessao.camaraId, reuniaoId }, include: { itens: { include: { proposicao: true } } } });
  if (!pauta) return;
  await prisma.$transaction(async (tx) => {
    for (const item of pauta.itens) {
      const bruto = String(form.get(`resultado_${item.id}`) ?? "");
      const resultado = bruto in RESULTADOS_PAUTA ? (bruto as ResultadoPautaChave) : null;
      if (resultado === item.resultado) continue;
      // Só mexe na proposição se ela ainda está nesta pauta (em pauta) ou se o resultado anterior veio desta pauta
      const podeMudar = item.proposicao.situacao === "EM_PAUTA" || item.resultado !== null;
      if (!podeMudar) continue;
      await tx.itemPauta.update({ where: { id: item.id }, data: { resultado } });
      await tx.proposicao.update({ where: { id: item.proposicaoId }, data: { situacao: resultado ? situacaoDepois(resultado) : "EM_PAUTA" } });
    }
    await tx.pauta.update({ where: { id: pauta.id }, data: { conferidaEm: new Date(), conferidaPor: sessao.nome } });
  });
  revalidatePath(`/reunioes/${reuniaoId}`);
  revalidatePath("/pauta");
  revalidatePath("/proposicoes");
}
