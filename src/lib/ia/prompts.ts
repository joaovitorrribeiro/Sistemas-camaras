import { TIPOS_DOCUMENTO_REFERENCIA, nomeDoTipo, type TipoDocumentoReferenciaChave, type TipoProposicaoChave } from "../rotulos";

export type AcaoIa = "REDIGIR" | "CORRIGIR" | "ANALISAR" | "EMENTA" | "PAUTA";

export const ACOES_IA: Record<AcaoIa, { rotulo: string; descricao: string; nivel: "simples" | "avancado"; maxTokens: number }> = {
  REDIGIR: { rotulo: "Redigir", descricao: "Escreve o documento a partir da sua ideia, no modelo da Câmara", nivel: "avancado", maxTokens: 8000 },
  CORRIGIR: { rotulo: "Corrigir", descricao: "Corrige português e padroniza no modelo, sem mudar o conteúdo", nivel: "simples", maxTokens: 8000 },
  ANALISAR: { rotulo: "Analisar", descricao: "Confere Regimento, Lei Orgânica, competência e técnica legislativa", nivel: "avancado", maxTokens: 6000 },
  EMENTA: { rotulo: "Gerar ementa", descricao: "Resume o objeto em uma frase", nivel: "simples", maxTokens: 400 },
  PAUTA: { rotulo: "Criar pauta", descricao: "Monta a pauta da sessão com as proposições escolhidas", nivel: "simples", maxTokens: 6000 },
};

/** Limite técnico do texto enviado pelo usuário (controle de custo). */
export const LIMITE_CARACTERES_ENTRADA = 60_000;

export interface CamaraParaPrompt {
  nome: string;
  municipio: string;
  uf: string;
}

export interface DocumentoParaPrompt {
  tipo: TipoDocumentoReferenciaChave;
  titulo: string;
  conteudo: string;
}

/** Instruções fixas: iguais para todas as Câmaras, para aproveitar o cache. */
export const INSTRUCOES_FIXAS = `Você é o assistente legislativo de uma Câmara Municipal de Minas Gerais. Você ajuda vereadores, assessores e servidores a redigir, revisar e organizar documentos do processo legislativo municipal: indicações, requerimentos, moções, projetos de lei, de resolução e de decreto legislativo, pareceres e pautas de sessão.

Como trabalhar:
- Atue só em assuntos do processo legislativo e da administração da Câmara. Se o pedido fugir disso, diga em uma frase que não pode ajudar com esse assunto.
- Quando a Câmara tiver enviado Regimento Interno, Lei Orgânica ou outras normas, siga essas regras e cite o artigo quando se apoiar nele. Se a norma da Câmara não tratar do ponto, diga isso em vez de supor.
- Siga a técnica legislativa da Lei Complementar nº 95/1998 nos atos normativos.
- Nunca invente fatos, datas, valores, nomes, números de leis ou artigos. Onde faltar uma informação, deixe um marcador no formato [PREENCHER: o que falta].
- Escreva em português formal, claro e direto, como num documento oficial.
- O texto que você produz é uma minuta: um servidor ou vereador revisa e assina.`;

export function blocoBaseDaCamara(camara: CamaraParaPrompt, documentos: DocumentoParaPrompt[]): string {
  const docs = documentos.length
    ? documentos
        .map(
          (d) =>
            `<documento tipo="${TIPOS_DOCUMENTO_REFERENCIA[d.tipo]}" titulo="${d.titulo.replace(/"/g, "'")}">\n${d.conteudo.trim()}\n</documento>`,
        )
        .join("\n\n")
    : "(A Câmara ainda não cadastrou documentos de referência. Siga as regras gerais e avise quando a resposta depender do Regimento Interno.)";
  return `Câmara atendida: ${camara.nome}, município de ${camara.municipio}/${camara.uf}.\n\nNormas e documentos de referência desta Câmara:\n\n${docs}`;
}

export interface ModeloParaPrompt {
  estrutura: string;
  instrucoes?: string | null;
}

function blocoModelo(tipo: string, modelo: ModeloParaPrompt) {
  return `<modelo_oficial tipo="${tipo.replace(/"/g, "'")}">\n${modelo.estrutura}\n</modelo_oficial>${
    modelo.instrucoes ? `\n<regras_da_camara>\n${modelo.instrucoes}\n</regras_da_camara>` : ""
  }`;
}

export const SEPARADOR_ALTERACOES = "=== ALTERAÇÕES ===";

/** Monta a mensagem do usuário para cada ação de proposição. */
export function mensagemProposicao(p: {
  acao: Exclude<AcaoIa, "PAUTA">;
  tipo: TipoProposicaoChave;
  /** Nome do tipo criado pela Câmara, quando tipo = OUTRO */
  nomeTipo?: string;
  modelo: ModeloParaPrompt;
  autor: string;
  texto: string;
  ideia?: string;
}): string {
  const tipo = nomeDoTipo(p.tipo, p.nomeTipo);
  const texto = `<texto_atual>\n${p.texto.trim() || "(vazio)"}\n</texto_atual>`;
  switch (p.acao) {
    case "REDIGIR":
      return `${blocoModelo(tipo, p.modelo)}

Autor: ${p.autor}
<ideia_do_autor>
${p.ideia?.trim() ?? ""}
</ideia_do_autor>

${p.texto.trim() ? texto + "\n\n" : ""}Redija o documento (${tipo}) completo a partir da ideia do autor, seguindo exatamente a estrutura do modelo oficial e as regras da Câmara. Inclua a justificativa. Responda somente com o texto do documento, sem comentários antes ou depois.`;
    case "CORRIGIR":
      return `${blocoModelo(tipo, p.modelo)}

${texto}

Corrija o texto acima: ortografia, gramática, concordância, pontuação e padronização com o modelo oficial e, nos atos normativos, com a técnica legislativa. Não mude o mérito, os pedidos nem os dados informados.

Responda neste formato, sem nada antes:
1. O texto corrigido completo.
2. Uma linha só com: ${SEPARADOR_ALTERACOES}
3. Uma lista curta, com hífen, das alterações principais. Se não houver nada a corrigir, escreva "- Nenhuma alteração necessária."`;
    case "ANALISAR":
      return `${blocoModelo(tipo, p.modelo)}

Autor: ${p.autor}
${texto}

Analise este documento (${tipo}) antes do protocolo. Organize a resposta nestas seções, em Markdown:
## Resumo
Uma ou duas frases sobre o que o documento pede ou institui.
## Pontos de atenção
Itens que podem impedir a tramitação ou a aprovação: competência do município, vício de iniciativa, conflito com o Regimento Interno ou a Lei Orgânica (cite o artigo), despesa sem indicação de recurso. Se não houver, diga que não encontrou.
## Técnica legislativa e redação
Problemas de estrutura, numeração, clareza ou padrão do modelo.
## Sugestões
Ajustes concretos, em lista.
Seja objetivo. Indique o grau de certeza quando a conclusão depender de norma que não foi enviada.`;
    case "EMENTA":
      return `${texto}

Escreva a ementa deste documento (${tipo}): uma frase que diga o objeto, começando por verbo no presente (por exemplo "Dispõe sobre", "Institui", "Indica", "Requer"). Responda só com a ementa, sem aspas.`;
  }
}

export function mensagemPauta(p: {
  sessao: string;
  data: string;
  proposicoes: { identificacao: string; autor: string; ementa: string; tipo: TipoProposicaoChave; nomeTipo?: string }[];
  observacoes?: string;
}): string {
  const itens = p.proposicoes
    .map((x, i) => `${i + 1}. ${x.identificacao} | Autor: ${x.autor} | Tipo: ${nomeDoTipo(x.tipo, x.nomeTipo)} | Ementa: ${x.ementa || "(sem ementa)"}`)
    .join("\n");
  return `Monte a pauta da ${p.sessao}, marcada para ${p.data}.

Proposições a incluir:
${itens}

${p.observacoes?.trim() ? `Observações da secretaria: ${p.observacoes.trim()}\n\n` : ""}Organize a pauta conforme a ordem dos trabalhos do Regimento Interno da Câmara (por exemplo: abertura, leitura da ata, Expediente com leitura de indicações, requerimentos e moções, Ordem do Dia com os projetos, explicações pessoais e encerramento). Se o Regimento não foi enviado, use essa ordem usual e avise em uma linha no fim. Dentro de cada parte, agrupe por tipo e mantenha a numeração das proposições. Não inclua proposições que não estão na lista. Responda só com o texto da pauta.`;
}

/** Separa o texto corrigido da lista de alterações. */
export function separarCorrecao(resposta: string): { texto: string; alteracoes: string } {
  const i = resposta.indexOf(SEPARADOR_ALTERACOES);
  if (i < 0) return { texto: resposta.trim(), alteracoes: "" };
  return { texto: resposta.slice(0, i).trim(), alteracoes: resposta.slice(i + SEPARADOR_ALTERACOES.length).trim() };
}
