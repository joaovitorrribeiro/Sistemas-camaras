import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../db";
import type { Sessao } from "../sessao";
import { modeloDoNivel, situacaoCota } from "../ia/executar";
import { custoEstimadoUsd } from "../ia/precos";
import { blocoBaseDaCamara } from "../ia/prompts";
import { identificacaoProposicao } from "../rotulos";
import {
  ESQUEMA_ATA,
  INSTRUCOES_ATA,
  LIMITE_CARACTERES_TRANSCRICAO,
  MODELO_ATA_PADRAO,
  ataDemonstracao,
  custoTranscricaoUsd,
  dicaDeVocabulario,
  lerResultadoAta,
  mensagemAta,
  montarTranscricao,
  transcricaoSimulada,
  type Segmento,
} from "./comum";
import { configTranscricao, nomesDosVereadores, registrarUsoServico, transcreverArquivo } from "./servicos";

export type Resultado = { ok: true; aviso?: string } | { ok: false; erro: string };

let cliente: Anthropic | null = null;
function obterCliente() {
  cliente ??= new Anthropic();
  return cliente;
}

async function reuniaoDaSessao(sessao: Sessao, id: string) {
  return prisma.reuniao.findFirst({ where: { id, camaraId: sessao.camaraId } });
}

/**
 * Transcreve todas as partes do áudio, na ordem, e junta num texto só com marca de tempo.
 * No modo simulação, usa uma transcrição de exemplo (sem custo).
 */
export async function transcreverReuniao(sessao: Sessao, id: string): Promise<Resultado> {
  const reuniao = await reuniaoDaSessao(sessao, id);
  if (!reuniao) return { ok: false, erro: "Reunião não encontrada." };
  if (reuniao.situacao === "ATA_FINALIZADA") return { ok: false, erro: "A ata desta reunião já foi finalizada." };
  const partes = await prisma.reuniaoParte.findMany({ where: { reuniaoId: id }, orderBy: { ordem: "asc" } });
  if (partes.length === 0) return { ok: false, erro: "Esta reunião ainda não tem áudio enviado." };

  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });
  const cfg = configTranscricao(camara);
  const vereadores = await nomesDosVereadores(sessao.camaraId);
  const duracaoInformada = partes.reduce((s, p) => s + (p.duracaoSegundos ?? 0), 0);

  if (cfg.modo === "SIMULACAO") {
    const texto = montarTranscricao([{ deslocamento: 0, segmentos: transcricaoSimulada({ vereadores, duracaoSegundos: duracaoInformada }) }]);
    await prisma.reuniao.update({
      where: { id },
      data: { transcricao: process.env.IA_DEMO === "1" ? texto : `[Transcrição de exemplo: o serviço de transcrição está em modo simulação]\n${texto}`, situacao: "TRANSCRITA", erro: null, duracaoSegundos: duracaoInformada || reuniao.duracaoSegundos },
    });
    if (process.env.IA_DEMO === "1") { await new Promise((r) => setTimeout(r, 2500)); return { ok: true }; }
    return { ok: true, aviso: "Transcrição de exemplo (modo simulação). Para transcrever o áudio de verdade, configure o serviço em Base da Câmara." };
  }

  if (!cfg.chave) return { ok: false, erro: "Informe a chave do serviço de transcrição em Base da Câmara." };
  const cota = await situacaoCota(sessao);
  if (!cota.permitido) return { ok: false, erro: cota.motivo! };

  const dica = dicaDeVocabulario(camara, vereadores);
  const blocos: { deslocamento: number; segmentos: Segmento[] }[] = [];
  let deslocamento = 0;
  let segundosCobrados = 0;
  try {
    for (const parte of partes) {
      const r = await transcreverArquivo({ url: cfg.url, chave: cfg.chave, modelo: cfg.modelo, arquivo: parte, dica });
      const duracao = r.duracao ?? parte.duracaoSegundos ?? 0;
      await prisma.reuniaoParte.update({ where: { id: parte.id }, data: { transcricao: r.segmentos.map((s) => s.texto).join(" ").trim(), duracaoSegundos: Math.round(duracao) } });
      blocos.push({ deslocamento, segmentos: r.segmentos });
      deslocamento += duracao;
      segundosCobrados += duracao;
    }
  } catch (e) {
    const erro = e instanceof Error ? e.message : "Falha na transcrição.";
    await registrarUsoServico({ sessao, acao: "TRANSCRICAO", modelo: cfg.modelo, sucesso: false, custoUsd: custoTranscricaoUsd(segundosCobrados, cfg.custoMinuto), entrada: `Reunião: ${reuniao.titulo}` });
    await prisma.reuniao.update({ where: { id }, data: { erro } });
    return { ok: false, erro };
  }

  await registrarUsoServico({
    sessao,
    acao: "TRANSCRICAO",
    modelo: cfg.modelo,
    sucesso: true,
    custoUsd: custoTranscricaoUsd(segundosCobrados, cfg.custoMinuto),
    entrada: `Reunião: ${reuniao.titulo} (${partes.length} parte(s), ${Math.round(segundosCobrados / 60)} min)`,
  });
  await prisma.reuniao.update({
    where: { id },
    data: { transcricao: montarTranscricao(blocos), situacao: "TRANSCRITA", erro: null, duracaoSegundos: Math.round(segundosCobrados) },
  });
  return { ok: true };
}

/** Gera a ata no modelo da Câmara, com presenças, votações, encaminhamentos, pauta da próxima e pendências. */
export async function gerarAta(sessao: Sessao, id: string): Promise<Resultado> {
  const reuniao = await reuniaoDaSessao(sessao, id);
  if (!reuniao) return { ok: false, erro: "Reunião não encontrada." };
  if (reuniao.situacao === "ATA_FINALIZADA") return { ok: false, erro: "A ata desta reunião já foi finalizada." };
  if (!reuniao.transcricao?.trim()) return { ok: false, erro: "Transcreva a reunião antes de gerar a ata." };
  if (reuniao.transcricao.length > LIMITE_CARACTERES_TRANSCRICAO) {
    return { ok: false, erro: "A transcrição é longa demais para uma ata só (mais de 5 horas). Divida a reunião em partes." };
  }

  const [camara, vereadores, documentos, itensPauta] = await Promise.all([
    prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } }),
    nomesDosVereadores(sessao.camaraId),
    prisma.documentoReferencia.findMany({ where: { camaraId: sessao.camaraId, ativo: true }, orderBy: [{ tipo: "asc" }, { criadoEm: "asc" }] }),
    // Pauta ligada a esta reunião: a IA usa as identificações exatas nas votações
    prisma.itemPauta.findMany({ where: { pauta: { reuniaoId: id, camaraId: sessao.camaraId } }, orderBy: [{ pautaId: "asc" }, { ordem: "asc" }], include: { proposicao: true } }),
  ]);

  const salvar = (r: NonNullable<ReturnType<typeof lerResultadoAta>>, demonstracao: boolean) =>
    prisma.reuniao.update({
      where: { id },
      data: {
        ata: r.ata,
        presencas: r.presencas as object[],
        votacoes: r.votacoes as object[],
        encaminhamentos: r.encaminhamentos as object[],
        pautaProxima: r.pautaProxima,
        pendencias: r.pendencias as object[],
        ataDemonstracao: demonstracao,
        ataGeradaEm: new Date(),
        situacao: "ATA_GERADA",
        erro: null,
      },
    });

  if (!process.env.ANTHROPIC_API_KEY) {
    await salvar(ataDemonstracao({ camara, titulo: reuniao.titulo, data: reuniao.data, vereadores, pauta: itensPauta.map((i) => ({ identificacao: identificacaoProposicao(i.proposicao), ementa: i.proposicao.ementa })) }), process.env.IA_DEMO !== "1");
    if (process.env.IA_DEMO === "1") { await new Promise((r) => setTimeout(r, 2500)); return { ok: true }; }
    return { ok: true, aviso: "Ata de demonstração: a IA está sem chave (ANTHROPIC_API_KEY), então o texto não veio da gravação." };
  }

  const cota = await situacaoCota(sessao);
  if (!cota.permitido) return { ok: false, erro: cota.motivo! };

  const modelo = modeloDoNivel("avancado");
  const entrada = `Ata: ${reuniao.titulo}`;
  const registrar = (d: { sucesso: boolean; modelo: string; uso?: Anthropic.Beta.BetaUsage; resultado: string | null }) => {
    const tokens = {
      entrada: d.uso?.input_tokens ?? 0,
      saida: d.uso?.output_tokens ?? 0,
      cacheLeitura: d.uso?.cache_read_input_tokens ?? 0,
      cacheEscrita: d.uso?.cache_creation_input_tokens ?? 0,
    };
    return prisma.usoIa.create({
      data: {
        camaraId: sessao.camaraId,
        usuarioId: sessao.usuarioId,
        acao: "ATA",
        modelo: d.modelo,
        sucesso: d.sucesso,
        tokensEntrada: tokens.entrada,
        tokensSaida: tokens.saida,
        tokensCacheLeitura: tokens.cacheLeitura,
        tokensCacheEscrita: tokens.cacheEscrita,
        custoEstimadoUsd: custoEstimadoUsd(d.modelo, tokens),
        entrada,
        resultado: d.resultado,
      },
    });
  };

  try {
    // Streaming: uma ata longa pode levar alguns minutos para sair
    const resposta = await obterCliente()
      .beta.messages.stream({
        model: modelo,
        max_tokens: 32000,
        system: [
          { type: "text", text: INSTRUCOES_ATA },
          { type: "text", text: blocoBaseDaCamara(camara, documentos), cache_control: { type: "ephemeral" } },
        ],
        messages: [
          {
            role: "user",
            content: mensagemAta({
              titulo: reuniao.titulo,
              tipo: reuniao.tipo,
              data: reuniao.data,
              vereadores,
              modelo: camara.modeloAta || MODELO_ATA_PADRAO,
              instrucoes: camara.instrucoesAta,
              transcricao: reuniao.transcricao,
              pauta: itensPauta.map((i) => `${identificacaoProposicao(i.proposicao)} · ${i.proposicao.ementa}`),
            }),
          },
        ],
        output_config: { effort: "medium", format: { type: "json_schema", schema: { ...ESQUEMA_ATA } } },
      })
      .finalMessage();

    const texto = resposta.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    if (resposta.stop_reason === "refusal") {
      await registrar({ sucesso: false, modelo: resposta.model, uso: resposta.usage, resultado: null });
      return { ok: false, erro: "A IA não pôde gerar esta ata. Confira a transcrição ou fale com o suporte." };
    }
    const lido = resposta.stop_reason === "max_tokens" ? null : lerResultadoAta(texto);
    if (!lido) {
      await registrar({ sucesso: false, modelo: resposta.model, uso: resposta.usage, resultado: null });
      return { ok: false, erro: "A resposta da IA veio incompleta. Tente gerar de novo." };
    }
    await registrar({ sucesso: true, modelo: resposta.model, uso: resposta.usage, resultado: lido.ata.slice(0, 2000) });
    await salvar(lido, false);
    return { ok: true };
  } catch (e) {
    await registrar({ sucesso: false, modelo, resultado: null });
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, erro: "Chave da API inválida. Confira ANTHROPIC_API_KEY." };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, erro: "Muitos pedidos ao mesmo tempo. Tente de novo em instantes." };
    if (e instanceof Anthropic.APIError) {
      console.error("Erro da API do Claude (ata)", e.status, e.message);
      return { ok: false, erro: `A IA está indisponível agora (erro ${e.status ?? "de conexão"}). Tente de novo.` };
    }
    throw e;
  }
}
