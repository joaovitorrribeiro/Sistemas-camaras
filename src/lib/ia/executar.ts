import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { prisma } from "../db";
import type { Sessao } from "../sessao";
import { avaliarCota, cotaDoPerfil, inicioDoMes, TETO_PADRAO_CAMARA, type SituacaoCota } from "./cotas";
import { custoEstimadoUsd } from "./precos";
import { respostaDemo, tokensDemo } from "./demo";
import { ACOES_IA, INSTRUCOES_FIXAS, LIMITE_CARACTERES_ENTRADA, blocoBaseDaCamara, type AcaoIa } from "./prompts";

/**
 * Modelos por nível de tarefa, como no estudo de custo: Haiku para tarefas simples
 * (corrigir, ementa, pauta) e Sonnet para redigir e analisar. Ajustáveis no .env.
 */
export function modeloDoNivel(nivel: "simples" | "avancado"): string {
  return nivel === "simples"
    ? process.env.IA_MODELO_SIMPLES || "claude-haiku-5-5"
    : process.env.IA_MODELO_AVANCADO || "claude-sonnet-5-5";
}

// Modelos que aceitam o fallback automático do servidor quando o pedido é recusado
const ACEITA_FALLBACK = new Set(["claude-sonnet-5-5", "claude-opus-5-5", "claude-fable-5-2"]);

let cliente: Anthropic | null = null;
function obterCliente() {
  // Lê ANTHROPIC_API_KEY do ambiente
  cliente ??= new Anthropic();
  return cliente;
}

export type ResultadoIa = { ok: true; texto: string; usoId: string; cota: SituacaoCota } | { ok: false; erro: string };

export async function situacaoCota(sessao: Sessao): Promise<SituacaoCota> {
  const inicio = inicioDoMes();
  const [camara, usadasUsuario, usadasCamara] = await Promise.all([
    prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } }),
    prisma.usoIa.count({ where: { usuarioId: sessao.usuarioId, sucesso: true, criadoEm: { gte: inicio } } }),
    prisma.usoIa.count({ where: { camaraId: sessao.camaraId, sucesso: true, criadoEm: { gte: inicio } } }),
  ]);
  return avaliarCota({
    usadasUsuario,
    cotaUsuario: cotaDoPerfil(sessao.perfil, camara.cotasPorPerfil),
    usadasCamara,
    tetoCamara: camara.tetoMensalAcoesIa ?? TETO_PADRAO_CAMARA,
  });
}

/**
 * Executa uma ação de IA para a Câmara da sessão: confere a cota, monta o prompt com a
 * base da Câmara (em cache), chama a API e registra o uso para auditoria e custo.
 */
export async function executarIa(p: {
  sessao: Sessao;
  acao: AcaoIa;
  mensagem: string;
  entradaUsuario: string;
  proposicaoId?: string;
}): Promise<ResultadoIa> {
  const { sessao, acao } = p;
  const demo = process.env.IA_DEMO === "1";
  if (!demo && !process.env.ANTHROPIC_API_KEY) {
    return { ok: false, erro: "A IA não está configurada: defina ANTHROPIC_API_KEY no arquivo .env do servidor." };
  }
  if (p.entradaUsuario.length > LIMITE_CARACTERES_ENTRADA) {
    return { ok: false, erro: `O texto passa do limite de ${LIMITE_CARACTERES_ENTRADA.toLocaleString("pt-BR")} caracteres por ação.` };
  }

  const cota = await situacaoCota(sessao);
  if (!cota.permitido) return { ok: false, erro: cota.motivo! };

  const [camara, documentos] = await Promise.all([
    prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } }),
    // Ordem fixa para o prefixo em cache não mudar entre chamadas
    prisma.documentoReferencia.findMany({
      where: { camaraId: sessao.camaraId, ativo: true },
      orderBy: [{ tipo: "asc" }, { criadoEm: "asc" }],
    }),
  ]);

  const config = ACOES_IA[acao];
  const modelo = modeloDoNivel(config.nivel);
  const system: Anthropic.Beta.BetaTextBlockParam[] = [
    { type: "text", text: INSTRUCOES_FIXAS },
    // Base da Câmara em cache: é igual em todas as chamadas da mesma Câmara
    { type: "text", text: blocoBaseDaCamara(camara, documentos), cache_control: { type: "ephemeral" } },
  ];

  const registrar = (dados: {
    sucesso: boolean;
    modelo: string;
    resultado: string | null;
    uso?: Anthropic.Beta.BetaUsage;
  }) => {
    const tokens = {
      entrada: dados.uso?.input_tokens ?? 0,
      saida: dados.uso?.output_tokens ?? 0,
      cacheLeitura: dados.uso?.cache_read_input_tokens ?? 0,
      cacheEscrita: dados.uso?.cache_creation_input_tokens ?? 0,
    };
    return prisma.usoIa.create({
      data: {
        camaraId: sessao.camaraId,
        usuarioId: sessao.usuarioId,
        proposicaoId: p.proposicaoId,
        acao,
        modelo: dados.modelo,
        sucesso: dados.sucesso,
        tokensEntrada: tokens.entrada,
        tokensSaida: tokens.saida,
        tokensCacheLeitura: tokens.cacheLeitura,
        tokensCacheEscrita: tokens.cacheEscrita,
        custoEstimadoUsd: custoEstimadoUsd(dados.modelo, tokens),
        entrada: p.entradaUsuario,
        resultado: dados.resultado,
      },
    });
  };

  if (demo) {
    // Modo demonstração (vídeo): resposta simulada, com tempo de espera parecido com o real
    await new Promise((r) => setTimeout(r, 1800 + Math.random() * 900));
    const texto = respostaDemo(acao, p.mensagem);
    const uso = await registrar({ sucesso: true, modelo, resultado: texto, uso: tokensDemo(acao, p.mensagem, texto) as Anthropic.Beta.BetaUsage });
    return { ok: true, texto, usoId: uso.id, cota: { ...cota, usadasUsuario: cota.usadasUsuario + 1, usadasCamara: cota.usadasCamara + 1 } };
  }

  try {
    const resposta = await obterCliente().beta.messages.create({
      model: modelo,
      max_tokens: config.maxTokens,
      system,
      messages: [{ role: "user", content: p.mensagem }],
      output_config: { effort: config.nivel === "simples" ? "low" : "medium" },
      ...(ACEITA_FALLBACK.has(modelo)
        ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }
        : {}),
    });

    if (resposta.stop_reason === "refusal") {
      await registrar({ sucesso: false, modelo: resposta.model, resultado: null, uso: resposta.usage });
      return { ok: false, erro: "A IA não pôde atender este pedido. Reformule o texto ou fale com o suporte." };
    }

    const texto = resposta.content
      .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
    const incompleto = resposta.stop_reason === "max_tokens";

    const uso = await registrar({ sucesso: true, modelo: resposta.model, resultado: texto, uso: resposta.usage });
    return {
      ok: true,
      texto: incompleto ? `${texto}\n\n[Resposta interrompida por tamanho. Peça de novo em partes menores.]` : texto,
      usoId: uso.id,
      cota: { ...cota, usadasUsuario: cota.usadasUsuario + 1, usadasCamara: cota.usadasCamara + 1 },
    };
  } catch (e) {
    await registrar({ sucesso: false, modelo, resultado: null });
    if (e instanceof Anthropic.AuthenticationError) return { ok: false, erro: "Chave da API inválida. Confira ANTHROPIC_API_KEY." };
    if (e instanceof Anthropic.RateLimitError) return { ok: false, erro: "Muitos pedidos ao mesmo tempo. Tente de novo em instantes." };
    if (e instanceof Anthropic.APIError) {
      console.error("Erro da API do Claude", e.status, e.message);
      return { ok: false, erro: `A IA está indisponível agora (erro ${e.status ?? "de conexão"}). Tente de novo.` };
    }
    throw e;
  }
}
