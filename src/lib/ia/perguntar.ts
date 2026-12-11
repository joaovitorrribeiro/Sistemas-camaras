import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../db";
import type { Sessao } from "../sessao";
import { modeloDoNivel, situacaoCota } from "./executar";
import { custoEstimadoUsd } from "./precos";
import { blocoBaseDaCamara } from "./prompts";
import type { SituacaoCota } from "./cotas";
import {
  ESQUEMA_CLASSIFICACAO,
  INSTRUCOES_CLASSIFICADOR,
  INSTRUCOES_PERGUNTE,
  MENSAGEM_FORA_DO_TEMA,
  erroPergunta,
  lerClassificacao,
  mensagemClassificador,
  prepararHistorico,
  respostaForaDoTema,
} from "./pergunte";

const ACEITA_FALLBACK = new Set(["claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-2"]);

import { respostaPerguntaDemo } from "./demo";

let cliente: Anthropic | null = null;
function obterCliente() {
  cliente ??= new Anthropic();
  return cliente;
}

export type ResultadoPergunta =
  | { ok: true; texto: string; foraDoTema: boolean; cota: SituacaoCota }
  | { ok: false; erro: string };

type Uso = Anthropic.Beta.BetaUsage | undefined;

function tokens(uso: Uso) {
  return {
    entrada: uso?.input_tokens ?? 0,
    saida: uso?.output_tokens ?? 0,
    cacheLeitura: uso?.cache_read_input_tokens ?? 0,
    cacheEscrita: uso?.cache_creation_input_tokens ?? 0,
  };
}

function somar(a: ReturnType<typeof tokens>, b: ReturnType<typeof tokens>) {
  return {
    entrada: a.entrada + b.entrada,
    saida: a.saida + b.saida,
    cacheLeitura: a.cacheLeitura + b.cacheLeitura,
    cacheEscrita: a.cacheEscrita + b.cacheEscrita,
  };
}

/**
 * Responde uma pergunta do "Pergunte à IA". Confere a cota, passa a pergunta pelo filtro
 * de tema (Haiku) e só então chama o modelo que responde (Sonnet), com a base da Câmara.
 * Cada pergunta conta uma ação na cota, inclusive as recusadas (o filtro também custa).
 */
export async function perguntarIa(p: { sessao: Sessao; pergunta: string; historico: unknown }): Promise<ResultadoPergunta> {
  const { sessao } = p;
  const pergunta = p.pergunta.trim();
  const demo = process.env.IA_DEMO === "1";
  if (!demo && !process.env.ANTHROPIC_API_KEY) {
    return { ok: false, erro: "A IA não está configurada: defina ANTHROPIC_API_KEY no arquivo .env do servidor." };
  }
  const erro = erroPergunta(pergunta);
  if (erro) return { ok: false, erro };

  const cota = await situacaoCota(sessao);
  if (!cota.permitido) return { ok: false, erro: cota.motivo! };

  const historico = prepararHistorico(p.historico);
  const modeloFiltro = modeloDoNivel("simples");
  const modeloResposta = modeloDoNivel("avancado");

  const registrar = (d: { acao: string; modelo: string; sucesso: boolean; resultado: string | null; uso: ReturnType<typeof tokens>; custo: number }) =>
    prisma.usoIa.create({
      data: {
        camaraId: sessao.camaraId,
        usuarioId: sessao.usuarioId,
        acao: d.acao,
        modelo: d.modelo,
        sucesso: d.sucesso,
        tokensEntrada: d.uso.entrada,
        tokensSaida: d.uso.saida,
        tokensCacheLeitura: d.uso.cacheLeitura,
        tokensCacheEscrita: d.uso.cacheEscrita,
        custoEstimadoUsd: d.custo,
        entrada: pergunta,
        resultado: d.resultado,
      },
    });

  const cotaDepois = { ...cota, usadasUsuario: cota.usadasUsuario + 1, usadasCamara: cota.usadasCamara + 1 };
  if (demo) {
    // Modo demonstração (vídeo): resposta simulada
    await new Promise((r) => setTimeout(r, 2200 + Math.random() * 800));
    const texto = respostaPerguntaDemo(pergunta);
    const uso = { entrada: 3100, saida: Math.round(texto.length / 3.5), cacheLeitura: 2600, cacheEscrita: 0 };
    await registrar({ acao: "PERGUNTA", modelo: modeloResposta, sucesso: true, resultado: texto, uso, custo: 0.006 });
    return { ok: true, texto, foraDoTema: false, cota: cotaDepois };
  }

  let usoFiltro = tokens(undefined);
  let custoFiltro = 0;

  try {
    // 1ª barreira: o filtro de tema
    const filtro = await obterCliente().beta.messages.create({
      model: modeloFiltro,
      max_tokens: 1024,
      system: INSTRUCOES_CLASSIFICADOR,
      messages: [{ role: "user", content: mensagemClassificador(historico, pergunta) }],
      output_config: { effort: "low", format: { type: "json_schema", schema: { ...ESQUEMA_CLASSIFICACAO } } },
    });
    usoFiltro = tokens(filtro.usage);
    custoFiltro = custoEstimadoUsd(filtro.model, usoFiltro);
    const textoFiltro = filtro.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("");
    // Recusa ou resposta fora do formato contam como fora do tema
    const classificacao =
      filtro.stop_reason === "end_turn" ? lerClassificacao(textoFiltro) : { dentroDoTema: false, assunto: "" };

    if (!classificacao.dentroDoTema) {
      await registrar({
        acao: "PERGUNTA_FORA_TEMA",
        modelo: filtro.model,
        sucesso: true,
        resultado: classificacao.assunto ? `[fora do tema: ${classificacao.assunto}]` : "[fora do tema]",
        uso: usoFiltro,
        custo: custoFiltro,
      });
      return { ok: true, texto: MENSAGEM_FORA_DO_TEMA, foraDoTema: true, cota: cotaDepois };
    }

    // 2ª barreira: o modelo que responde também recusa fora do tema
    const documentos = await prisma.documentoReferencia.findMany({
      where: { camaraId: sessao.camaraId, ativo: true },
      orderBy: [{ tipo: "asc" }, { criadoEm: "asc" }],
    });
    const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });

    const mensagens: Anthropic.Beta.BetaMessageParam[] = [
      ...historico.map((m) => ({ role: m.papel === "usuario" ? ("user" as const) : ("assistant" as const), content: m.texto })),
      { role: "user", content: pergunta },
    ];

    const resposta = await obterCliente().beta.messages.create({
      model: modeloResposta,
      max_tokens: 4000,
      system: [
        { type: "text", text: INSTRUCOES_PERGUNTE },
        // Base da Câmara em cache: igual em todas as perguntas da mesma Câmara
        { type: "text", text: blocoBaseDaCamara(camara, documentos), cache_control: { type: "ephemeral" } },
      ],
      messages: mensagens,
      output_config: { effort: "medium" },
      ...(ACEITA_FALLBACK.has(modeloResposta)
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    });

    const uso = somar(usoFiltro, tokens(resposta.usage));
    const custo = custoFiltro + custoEstimadoUsd(resposta.model, tokens(resposta.usage));

    if (resposta.stop_reason === "refusal") {
      await registrar({ acao: "PERGUNTA", modelo: resposta.model, sucesso: false, resultado: null, uso, custo });
      return { ok: false, erro: "A IA não pôde atender esta pergunta. Reformule ou fale com o suporte." };
    }

    let texto = resposta.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();

    if (respostaForaDoTema(texto)) {
      await registrar({ acao: "PERGUNTA_FORA_TEMA", modelo: resposta.model, sucesso: true, resultado: "[fora do tema: recusado na resposta]", uso, custo });
      return { ok: true, texto: MENSAGEM_FORA_DO_TEMA, foraDoTema: true, cota: cotaDepois };
    }

    if (resposta.stop_reason === "max_tokens") texto += "\n\n[Resposta interrompida por tamanho. Peça mais detalhes em uma nova pergunta.]";
    await registrar({ acao: "PERGUNTA", modelo: resposta.model, sucesso: true, resultado: texto, uso, custo });
    return { ok: true, texto, foraDoTema: false, cota: cotaDepois };
  } catch (e) {
    await registrar({ acao: "PERGUNTA", modelo: modeloResposta, sucesso: false, resultado: null, uso: usoFiltro, custo: custoFiltro });
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, erro: "Chave da API inválida. Confira ANTHROPIC_API_KEY." };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, erro: "Muitos pedidos ao mesmo tempo. Tente de novo em instantes." };
    if (e instanceof Anthropic.APIError) {
      console.error("Erro da API do Claude (Pergunte à IA)", e.status, e.message);
      return { ok: false, erro: `A IA está indisponível agora (erro ${e.status ?? "de conexão"}). Tente de novo.` };
    }
    throw e;
  }
}
