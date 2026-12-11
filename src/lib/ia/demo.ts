import { SEPARADOR_ALTERACOES, type AcaoIa } from "./prompts";

/**
 * MODO DEMONSTRAÇÃO (só para gravar o vídeo de apresentação).
 * Ligado com IA_DEMO=1: os botões de IA respondem com textos simulados, sem chamar a API.
 * Não vai para produção.
 */

const hoje = () => new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
const ano = () => new Date().getFullYear();

function entre(msg: string, tag: string) {
  const m = msg.match(new RegExp(`<${tag}>\\n?([\\s\\S]*?)\\n?</${tag}>`));
  return m ? m[1].trim() : "";
}

function autorDe(msg: string) {
  return msg.match(/^Autor: (.+)$/m)?.[1]?.trim() ?? "[Nome do vereador]";
}

function redigir(msg: string) {
  const ideia = entre(msg, "ideia_do_autor");
  const autor = autorDe(msg);
  const feminino = /^(Ana|Daniela|Maria|Fernanda|Juliana|Patr|Mariana|Beatriz)/i.test(autor);
  const vereador = feminino ? "A Vereadora" : "O Vereador";
  if (/redutor|quebra|lombada|escola/i.test(ideia)) {
    return `INDICAÇÃO Nº ___/${ano()}

Senhor Presidente,

${vereador} que esta subscreve, na forma regimental (art. 110 do Regimento Interno), INDICA ao Excelentíssimo Senhor Prefeito Municipal que determine ao setor competente a instalação de redutores de velocidade (lombadas) e de sinalização de travessia escolar na Rua José Bento, em frente à Escola Municipal Dona Rita, no Bairro Santa Luzia.

JUSTIFICATIVA

A Rua José Bento é usada como via de ligação entre o Bairro Santa Luzia e o Centro e registra tráfego intenso nos horários de entrada e saída dos alunos. Pais, professores e moradores relatam que os veículos passam em alta velocidade em frente à escola, e já houve ao menos dois atropelamentos com feridos leves neste ano.

A instalação de lombadas, acompanhada de faixa de pedestres e placas de "área escolar", reduz a velocidade no trecho e protege cerca de 400 crianças que estudam na unidade, além dos moradores que circulam a pé pela região.

Certa da atenção de Vossa Excelência, esperamos o atendimento desta indicação, que traz mais segurança à comunidade escolar.

Sala das Sessões, ${hoje()}.

${autor}
${feminino ? "Vereadora" : "Vereador"}`;
  }
  return `INDICAÇÃO Nº ___/${ano()}

Senhor Presidente,

${vereador} que esta subscreve, na forma regimental (art. 110 do Regimento Interno), INDICA ao Excelentíssimo Senhor Prefeito Municipal que determine ao setor competente as providências necessárias para: ${ideia.replace(/\.$/, "")}.

JUSTIFICATIVA

A medida atende a uma demanda antiga da comunidade, que relata transtornos no dia a dia e riscos à segurança dos moradores. A providência indicada é simples, de baixo custo e traz benefício direto à população da região.

Sala das Sessões, ${hoje()}.

${autor}
${feminino ? "Vereadora" : "Vereador"}`;
}

function corrigir(msg: string) {
  const texto = entre(msg, "texto_atual");
  if (/autismo/i.test(texto)) {
    const autor = texto.trim().split("\n").slice(-2, -1)[0] || "Eduardo Lima";
    return `PROJETO DE LEI Nº ___/${ano()}

Institui a Semana Municipal de Conscientização sobre o Autismo.

A CÂMARA MUNICIPAL DE VALE VERDE aprova:

Art. 1º Fica instituída a Semana Municipal de Conscientização sobre o Autismo, a ser realizada anualmente na primeira semana de abril.

Art. 2º Durante a Semana, poderão ser realizadas campanhas educativas nas escolas e em espaços públicos do Município.

Art. 3º Esta Lei entra em vigor na data de sua publicação.

Sala das Sessões, ${hoje()}.

${autor}
Vereador

${SEPARADOR_ALTERACOES}
- Ementa com iniciais maiúsculas e acentuação corrigida ("conscientização", "instituída").
- "CAMARA" corrigido para "CÂMARA".
- Artigos numerados no padrão da LC 95/1998: "Art. 1º", "Art. 2º", "Art. 3º", sem hífen.
- Art. 1º: incluído "anualmente", para a data se repetir todo ano.
- Art. 2º: "deverá" trocado por "poderão ser realizadas", para não impor obrigação ao Executivo (evita vício de iniciativa, art. 130 do Regimento).
- Incluído o fecho "Sala das Sessões" com a data, como no modelo da Câmara.`;
  }
  const limpo = texto
    .replace(/\bnao\b/g, "não")
    .replace(/\bvoce\b/g, "você")
    .replace(/\bpublica\b/g, "pública")
    .replace(/\bCAMARA\b/g, "CÂMARA")
    .replace(/[ \t]+$/gm, "");
  return `${limpo}

${SEPARADOR_ALTERACOES}
- Acentuação e pontuação revisadas.
- Texto conferido com o modelo oficial da Câmara: estrutura mantida.`;
}

function analisar(msg: string) {
  const texto = entre(msg, "texto_atual");
  if (/autismo/i.test(texto)) {
    const obrigaExecutivo = /dever[áa]\s+realizar/i.test(texto);
    return `## Resumo
O projeto institui a Semana Municipal de Conscientização sobre o Autismo, na primeira semana de abril, com campanhas nas escolas.

## Pontos de atenção
${obrigaExecutivo ? `- Possível vício de iniciativa (art. 2º): ao dizer que "o Poder Executivo deverá realizar campanhas", o projeto cria atribuição para órgão do Executivo, matéria de iniciativa privativa do Prefeito (art. 130 do Regimento Interno). Recomenda-se redação autorizativa ("poderão ser realizadas").\n` : ""}- Instituir data comemorativa é de competência do Município e de iniciativa parlamentar: não há impedimento para o art. 1º.
- O projeto não gera despesa obrigatória, desde que o art. 2º seja ajustado.

## Técnica legislativa e redação
- Numeração dos artigos fora do padrão da LC 95/1998: use "Art. 1º", "Art. 2º" e "Art. 3º", sem hífen.
- Ementa e texto com erros de acentuação ("conscientizacao", "instituida", "CAMARA").
- Falta o fecho "Sala das Sessões" com a data, previsto no modelo da Câmara.
- Falta a justificativa, recomendada para orientar o Plenário.

## Sugestões
- Reescrever o art. 2º de forma autorizativa.
- Incluir "anualmente" no art. 1º.
- Use o botão Corrigir para padronizar a redação e a numeração.
- Acrescentar justificativa citando o Abril Azul e dados locais da rede de ensino.

Grau de certeza: alto quanto à técnica legislativa; médio quanto ao vício de iniciativa, que depende também da Lei Orgânica (não cadastrada na Base da Câmara).`;
  }
  return `## Resumo
A indicação sugere ao Prefeito uma providência de interesse local, descrita no texto.

## Pontos de atenção
- Não encontrei impedimentos: indicação é sugestão ao Executivo e não depende de deliberação do Plenário (art. 110, parágrafo único, do Regimento Interno).
- Será lida no Expediente da próxima sessão (art. 160, I).

## Técnica legislativa e redação
- Estrutura conforme o modelo oficial da Câmara.
- Linguagem formal e objetiva.

## Sugestões
- Se possível, cite o número de moradores atendidos ou ocorrências registradas para reforçar a justificativa.
- Gere a ementa antes de protocolar.`;
}

function ementa(msg: string) {
  const texto = entre(msg, "texto_atual");
  if (/redutor|lombada/i.test(texto)) return "Indica a instalação de redutores de velocidade e sinalização de travessia escolar na Rua José Bento, em frente à Escola Municipal Dona Rita, no Bairro Santa Luzia.";
  if (/autismo/i.test(texto)) return "Institui a Semana Municipal de Conscientização sobre o Autismo.";
  const primeira = texto.split("\n").find((l) => /INDICA|REQUER|aprova/.test(l)) ?? "";
  return primeira ? `Indica ${primeira.split(/INDICA[^q]*que /)[1]?.replace(/\.$/, "") ?? "providência ao Executivo"}.` : "Dispõe sobre matéria de interesse local.";
}

function pauta(msg: string) {
  const cab = msg.match(/^Monte a pauta da (.+), marcada para (.+)\.$/m);
  const sessao = cab?.[1] ?? "Reunião Ordinária";
  const data = cab?.[2] ?? hoje();
  const obs = msg.match(/^Observações da secretaria: (.+)$/m)?.[1];
  const itens = [...msg.matchAll(/^\d+\. (.+?) \| Autor: (.+?) \| Tipo: (.+?) \| Ementa: (.+)$/gm)].map((m) => ({
    id: m[1],
    autor: m[2],
    tipo: m[3],
    ementa: m[4],
  }));
  const grupo = (re: RegExp) => itens.filter((i) => re.test(i.tipo));
  const linhas = (lista: typeof itens) =>
    lista.length ? lista.map((i, n) => `   ${n + 1}. ${i.id} – Autor(a): ${i.autor}\n      ${i.ementa}`).join("\n") : "   Não há.";
  const projetos = grupo(/Projeto/i);

  return `CÂMARA MUNICIPAL DE VALE VERDE – MG
PAUTA DA ${sessao.toUpperCase()}
${data}, às 19h

I – ABERTURA
   Verificação de quórum e abertura da sessão pelo Presidente.${obs ? `\n   ${obs.replace(/^incluir /i, "").replace(/^./, (c) => c.toUpperCase())}.` : ""}

II – EXPEDIENTE (art. 160, I, do Regimento Interno)
   1. Leitura e votação da ata da sessão anterior.
   2. Leitura das correspondências recebidas.

   Indicações (leitura e encaminhamento, art. 110, parágrafo único):
${linhas(grupo(/Indica/i))}

   Requerimentos:
${linhas(grupo(/Requerimento/i))}

   Moções:
${linhas(grupo(/Moção|Mocao/i))}

III – ORDEM DO DIA (art. 160, II)
${projetos.length ? linhas(projetos) : "   Não há projetos para discussão e votação."}

IV – EXPLICAÇÕES PESSOAIS (art. 160, III)

V – ENCERRAMENTO

Observação: publicar esta pauta com antecedência mínima de 48 horas (art. 161 do Regimento Interno).`;
}

export function respostaDemo(acao: AcaoIa, mensagem: string): string {
  switch (acao) {
    case "REDIGIR":
      return redigir(mensagem);
    case "CORRIGIR":
      return corrigir(mensagem);
    case "ANALISAR":
      return analisar(mensagem);
    case "EMENTA":
      return ementa(mensagem);
    case "PAUTA":
      return pauta(mensagem);
  }
}

/** Tokens plausíveis para o painel de custo mostrar números reais de uso. */
export function tokensDemo(acao: AcaoIa, mensagem: string, resposta: string) {
  const entrada = Math.round(mensagem.length / 3.5);
  return {
    input_tokens: entrada,
    output_tokens: Math.round(resposta.length / 3.5),
    cache_read_input_tokens: acao === "PAUTA" ? 2100 : 2600,
    cache_creation_input_tokens: 0,
  };
}

/** Respostas simuladas do "Pergunte à IA" (vídeo de demonstração). */
export function respostaPerguntaDemo(pergunta: string): string {
  if (/dispensa/i.test(pergunta)) {
    return `Pela Lei nº 14.133/2021 (art. 75), a dispensa de licitação por valor tem dois limites, atualizados todo ano por decreto federal:

- Obras e serviços de engenharia e manutenção de veículos (inciso I): limite próprio, maior, fixado no mesmo decreto.
- Compras e outros serviços (inciso II): até R$ 65.492,11 em 2026.

Pontos de atenção para a Câmara:
1. O limite vale para o somatório do que for gasto no exercício com objetos da mesma natureza, para evitar fracionamento (art. 75, § 1º).
2. A contratação precisa de processo com estimativa de preço, justificativa e parecer, e deve ser divulgada no PNCP.
3. A preferência é fazer a dispensa eletrônica, com aviso público de pelo menos 3 dias úteis (art. 75, § 3º).

Confira sempre o decreto de atualização do ano antes de contratar.`;
  }
  if (/quórum|quorum|Lei Orgânica/i.test(pergunta)) {
    return `A emenda à Lei Orgânica é votada em dois turnos, com intervalo mínimo de 10 dias, e só é aprovada com o voto de dois terços dos membros da Câmara em cada turno (art. 29 da Constituição Federal).

Na Câmara de Vale Verde, com 12 vereadores, isso significa pelo menos 8 votos favoráveis em cada turno. A emenda é promulgada pela Mesa da Câmara, sem sanção do Prefeito.`;
  }
  return `Boa pergunta. De forma resumida:

- A indicação sugere uma medida ao Executivo e não depende de votação do Plenário (art. 110 do Regimento Interno).
- O requerimento é um pedido formal, por exemplo de informações ao Prefeito, e em regra depende de deliberação do Plenário (art. 115).

Se quiser, posso redigir um modelo de cada um no padrão da Câmara.`;
}
