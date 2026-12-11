// Gravação de reuniões: rótulos, regras e textos que valem no servidor, no navegador e nos testes.

export const TIPOS_REUNIAO = {
  ORDINARIA: "Reunião ordinária",
  EXTRAORDINARIA: "Reunião extraordinária",
  SOLENE: "Reunião solene",
  COMISSAO: "Reunião de comissão",
  AUDIENCIA_PUBLICA: "Audiência pública",
  OUTRA: "Outra reunião",
} as const;
export type TipoReuniaoChave = keyof typeof TIPOS_REUNIAO;

export const ORIGENS_REUNIAO = {
  CELULAR: "Gravada no celular",
  UPLOAD: "Arquivo enviado",
  ABA_NAVEGADOR: "Aba da reunião online",
  GOOGLE_MEET: "Google Meet",
  ROBO: "Robô na reunião",
} as const;
export type OrigemReuniaoChave = keyof typeof ORIGENS_REUNIAO;

export const SITUACOES_REUNIAO = {
  RECEBENDO: "Recebendo o áudio",
  AGUARDANDO_TRANSCRICAO: "Pronta para transcrever",
  AGUARDANDO_ROBO: "Robô na reunião",
  TRANSCRITA: "Transcrita",
  ATA_GERADA: "Ata em revisão",
  ATA_FINALIZADA: "Ata finalizada",
} as const;
export type SituacaoReuniaoChave = keyof typeof SITUACOES_REUNIAO;

/** Limite dos serviços de transcrição (Whisper/OpenAI) por arquivo. */
export const LIMITE_PARTE_BYTES = 25 * 1024 * 1024;
/** O gravador fecha uma parte a cada 10 minutos (cerca de 2,5 MB em 32 kbps). */
export const MINUTOS_POR_PARTE = 10;
/** Transcrição máxima enviada para a IA gerar a ata (cerca de 5 horas de reunião). */
export const LIMITE_CARACTERES_TRANSCRICAO = 400_000;

export const PADROES = {
  transcricaoUrl: "https://api.openai.com/v1",
  transcricaoModelo: "whisper-1",
  transcricaoCustoMinutoUsd: 0.006,
  roboRegiao: "us-east-1",
  roboNome: "Secretaria (gravação da ata)",
  // Recall.ai: gravação (US$ 0,50/h) + transcrição (US$ 0,15/h); confira a tabela do contrato
  roboCustoHoraUsd: 0.65,
};

export function tipoMimeAceito(tipo: string, nome = ""): boolean {
  if (/^(audio|video)\//.test(tipo)) return true;
  // Alguns celulares mandam o áudio sem tipo: confere pela extensão
  return /\.(mp3|m4a|mp4|wav|webm|ogg|oga|opus|aac|amr|mpeg|mpga|mov|3gp|flac)$/i.test(nome);
}

export function formatarDuracao(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(seg).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function custoTranscricaoUsd(segundos: number, custoMinuto: number): number {
  return Math.round((segundos / 60) * custoMinuto * 1_000_000) / 1_000_000;
}

export function custoRoboUsd(segundos: number, custoHora: number): number {
  return Math.round((segundos / 3600) * custoHora * 1_000_000) / 1_000_000;
}

/** Aceita o link do Meet ou só o código (abc-defg-hij). */
export function codigoDoMeet(entrada: string): string | null {
  const m = entrada.trim().toLowerCase().match(/(?:meet\.google\.com\/)?([a-z]{3}-[a-z]{4}-[a-z]{3})\b/);
  return m ? m[1] : null;
}

export function linkDeReuniaoValido(link: string): boolean {
  try {
    const u = new URL(link.trim());
    return u.protocol === "https:" && /(^|\.)(meet\.google\.com|zoom\.us|teams\.microsoft\.com|teams\.live\.com|webex\.com)$/.test(u.hostname);
  } catch {
    return false;
  }
}

// ----- Ata -----

export const MODELO_ATA_PADRAO = `ATA DA [Nª] REUNIÃO [ORDINÁRIA/EXTRAORDINÁRIA] DA [SESSÃO LEGISLATIVA] DA CÂMARA MUNICIPAL DE [MUNICÍPIO]

Aos [dia] dias do mês de [mês] de [ano], às [hora], no Plenário da Câmara Municipal de [MUNICÍPIO], reuniu-se a Câmara sob a presidência do(a) Vereador(a) [PRESIDENTE], secretariada pelo(a) Vereador(a) [SECRETÁRIO(A)].

1. ABERTURA E VERIFICAÇÃO DE QUÓRUM
Presentes os(as) Vereadores(as): [lista]. Ausentes: [lista, com justificativa quando houver].

2. LEITURA E VOTAÇÃO DA ATA ANTERIOR

3. EXPEDIENTE
Leitura das correspondências e das proposições apresentadas.

4. ORDEM DO DIA
Para cada matéria: identificação, autor, discussão (quem falou e o resumo da fala) e resultado da votação (votos favoráveis, contrários e abstenções).

5. EXPLICAÇÕES PESSOAIS / PALAVRA LIVRE

6. ENCERRAMENTO
Nada mais havendo a tratar, o(a) Presidente encerrou a reunião às [hora], convocando os(as) Vereadores(as) para a próxima reunião em [data]. E, para constar, eu, [SECRETÁRIO(A)], lavrei a presente ata que, lida e aprovada, será assinada.`;

export interface Presenca {
  nome: string;
  situacao: "presente" | "ausente" | "ausencia_justificada";
}
export interface Votacao {
  materia: string;
  resultado: string;
  votos: string;
}
export interface Encaminhamento {
  descricao: string;
  responsavel: string;
}
export interface Pendencia {
  descricao: string;
  responsavel: string;
  prazo: string;
  /** Finalizada: quem marcou e quando (ISO) */
  concluida?: boolean;
  concluidaEm?: string;
  concluidaPor?: string;
}
export interface ResultadoAta {
  ata: string;
  presencas: Presenca[];
  votacoes: Votacao[];
  encaminhamentos: Encaminhamento[];
  pautaProxima: string[];
  pendencias: Pendencia[];
}

export const ROTULO_PRESENCA: Record<Presenca["situacao"], string> = {
  presente: "Presente",
  ausente: "Ausente",
  ausencia_justificada: "Ausência justificada",
};

const texto = { type: "string" } as const;
function objeto(props: Record<string, unknown>) {
  return { type: "object", properties: props, required: Object.keys(props), additionalProperties: false } as const;
}

/** Formato de saída exigido da IA (structured outputs). */
export const ESQUEMA_ATA = objeto({
  ata: texto,
  presencas: { type: "array", items: objeto({ nome: texto, situacao: { type: "string", enum: ["presente", "ausente", "ausencia_justificada"] } }) },
  votacoes: { type: "array", items: objeto({ materia: texto, resultado: texto, votos: texto }) },
  encaminhamentos: { type: "array", items: objeto({ descricao: texto, responsavel: texto }) },
  pautaProxima: { type: "array", items: texto },
  pendencias: { type: "array", items: objeto({ descricao: texto, responsavel: texto, prazo: texto }) },
});

function lista<T>(v: unknown, montar: (o: Record<string, unknown>) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  return v.flatMap((i) => {
    const r = i && typeof i === "object" ? montar(i as Record<string, unknown>) : null;
    return r ? [r] : [];
  });
}
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** Lê a resposta da IA (JSON). Campos faltando viram listas vazias; sem texto de ata, devolve null. */
export function lerResultadoAta(bruto: string): ResultadoAta | null {
  let o: Record<string, unknown>;
  try {
    o = JSON.parse(bruto);
  } catch {
    return null;
  }
  const ata = str(o?.ata);
  if (!ata) return null;
  return {
    ata,
    presencas: lista(o.presencas, (p) => {
      const situacao = ["presente", "ausente", "ausencia_justificada"].includes(str(p.situacao)) ? (str(p.situacao) as Presenca["situacao"]) : "presente";
      return str(p.nome) ? { nome: str(p.nome), situacao } : null;
    }),
    votacoes: lista(o.votacoes, (v) => (str(v.materia) ? { materia: str(v.materia), resultado: str(v.resultado), votos: str(v.votos) } : null)),
    encaminhamentos: lista(o.encaminhamentos, (e) => (str(e.descricao) ? { descricao: str(e.descricao), responsavel: str(e.responsavel) } : null)),
    pautaProxima: Array.isArray(o.pautaProxima) ? o.pautaProxima.map(str).filter(Boolean) : [],
    pendencias: lista(o.pendencias, (p) =>
      str(p.descricao) ? { descricao: str(p.descricao), responsavel: str(p.responsavel), prazo: str(p.prazo), concluida: false } : null,
    ),
  };
}

export const INSTRUCOES_ATA = `Você é o secretário legislativo de uma Câmara Municipal de Minas Gerais e redige a ata oficial de uma reunião a partir da transcrição automática do áudio.

Como trabalhar:
- Siga o modelo de ata e as regras de redação da Câmara que vierem na mensagem. Onde o modelo tiver marcadores, preencha com o que a transcrição mostra.
- A transcrição é automática: pode ter erros de palavras, nomes trocados e falas sem identificação de quem fala. Deduza quem fala pelo contexto (o presidente anuncia quem tem a palavra) e use a lista de vereadores da Câmara para corrigir a grafia dos nomes.
- Registre fielmente: presenças e ausências na chamada, matérias discutidas, quem falou e o resumo objetivo de cada fala, resultado de cada votação com a contagem de votos, requerimentos e encaminhamentos.
- Nunca invente fatos, votos, números, nomes ou horários. Onde a transcrição não deixar claro, escreva [CONFERIR: o que falta] no texto da ata.
- Linguagem formal de ata, em terceira pessoa, no passado, em parágrafos corridos por item do modelo.
- Além da ata, devolva as listas: presenças (todos os vereadores mencionados na chamada), votações, encaminhamentos (providências decididas e quem cuida), pauta da próxima reunião (assuntos adiados, convocados ou anunciados para a próxima) e pendências (o que alguém ficou de fazer, com responsável e prazo quando dito; senão, deixe o campo vazio).
- Responda só no formato JSON pedido.`;

export function mensagemAta(p: {
  titulo: string;
  tipo: TipoReuniaoChave;
  data: Date;
  vereadores: string[];
  modelo: string;
  instrucoes: string | null;
  transcricao: string;
  /** Proposições da pauta ligada a esta reunião (identificação · ementa) */
  pauta?: string[];
}): string {
  const quando = p.data.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "full", timeStyle: "short" });
  return [
    `<reuniao>\nTítulo: ${p.titulo}\nTipo: ${TIPOS_REUNIAO[p.tipo]}\nData e hora de início informadas: ${quando}\n</reuniao>`,
    `<vereadores_da_camara>\n${p.vereadores.join("\n") || "(lista não cadastrada)"}\n</vereadores_da_camara>`,
    `<modelo_de_ata>\n${p.modelo.trim()}\n</modelo_de_ata>`,
    p.pauta?.length
      ? `<pauta_da_reuniao>\n${p.pauta.join("\n")}\n</pauta_da_reuniao>\nNas votações, escreva a matéria com a identificação exatamente como está na pauta (ex.: "Projeto de Lei nº 12/2026"). Se uma proposição da pauta não foi votada, registre-a nas votações com resultado "Adiada" ou "Retirada de pauta", conforme a transcrição.`
      : "",
    p.instrucoes?.trim() ? `<regras_de_redacao>\n${p.instrucoes.trim()}\n</regras_de_redacao>` : "",
    `<transcricao>\n${p.transcricao.trim()}\n</transcricao>`,
    "Redija a ata desta reunião no modelo da Câmara e devolva as listas pedidas.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

// ----- Transcrição -----

export interface Segmento {
  inicio: number; // segundos desde o começo da parte
  texto: string;
  falante?: string;
}

/** Junta os segmentos de todas as partes num texto com marca de tempo, contando o tempo desde o início da reunião. */
export function montarTranscricao(partes: { deslocamento: number; segmentos: Segmento[] }[]): string {
  const linhas: string[] = [];
  for (const parte of partes) {
    for (const s of parte.segmentos) {
      const t = s.texto.trim();
      if (!t) continue;
      linhas.push(`[${formatarDuracao(parte.deslocamento + s.inicio)}] ${s.falante ? `${s.falante}: ` : ""}${t}`);
    }
  }
  return linhas.join("\n");
}

/** Dica de vocabulário para o serviço de transcrição: nomes certos saem escritos certos. */
export function dicaDeVocabulario(camara: { nome: string; municipio: string }, vereadores: string[]): string {
  return `Reunião da ${camara.nome}, ${camara.municipio}. Vereadores: ${vereadores.join(", ")}. Senhor Presidente, pela ordem, Ordem do Dia, Projeto de Lei, Requerimento, Indicação.`.slice(0, 800);
}

/**
 * Transcrição de exemplo, usada no modo simulação (sem serviço de transcrição configurado).
 * Usa os vereadores da própria Câmara para a ata de teste fazer sentido.
 */
export function transcricaoSimulada(p: { vereadores: string[]; duracaoSegundos: number }): Segmento[] {
  const v = p.vereadores.length >= 4 ? p.vereadores : ["Ana Paula Ferreira", "Carlos Henrique Souza", "Daniela Rocha", "Eduardo Lima"];
  const [presidente, secretario, autor, opositor] = v;
  const ausente = v[v.length - 1];
  const presentes = v.filter((n) => n !== ausente);
  const falas: string[] = [
    `${presidente}: Boa noite a todos. Havendo número regimental, declaro aberta a reunião ordinária. Peço ao secretário que faça a chamada.`,
    `${secretario}: ${presentes.map((n) => `Vereador ${n}, presente.`).join(" ")} Vereador ${ausente} ausente, encaminhou justificativa por motivo de saúde.`,
    `${presidente}: Com ${presentes.length} vereadores presentes, há quórum. Coloco em votação a ata da reunião anterior. Os que aprovam permaneçam como estão. Aprovada por unanimidade.`,
    `${secretario}: No expediente, ofício da Prefeitura informando o início das obras de recapeamento da Rua das Flores, e a Indicação de autoria do vereador ${autor} pedindo a instalação de iluminação na praça do Bairro São José.`,
    `${presidente}: Passamos à Ordem do Dia. Em discussão o Projeto de Lei número 12 de 2026, que institui a Semana Municipal de Prevenção às Enchentes, de autoria do vereador ${autor}.`,
    `${autor}: Senhor Presidente, esse projeto nasceu das enchentes do último verão. A ideia é fazer campanhas nas escolas e limpar os bueiros antes do período de chuva.`,
    `${opositor}: Pela ordem. Eu concordo com o mérito, mas quero registrar que o projeto não diz de onde sai o dinheiro das campanhas. Vou votar contra por isso.`,
    `${presidente}: Encerrada a discussão. Em votação. Votaram a favor ${presentes.length - 1} vereadores, votou contra o vereador ${opositor}. Aprovado o Projeto de Lei 12 de 2026 em primeiro turno.`,
    `${presidente}: Em discussão o Requerimento número 30 de 2026, do vereador ${secretario}, que pede à Prefeitura informações sobre a fila de exames na Policlínica. Não havendo quem queira discutir, em votação. Aprovado por unanimidade.`,
    `${secretario}: Senhor Presidente, peço que a secretaria envie o requerimento ainda esta semana, porque o prazo de resposta da Prefeitura é de 15 dias.`,
    `${presidente}: Fica registrado. A secretaria envia o ofício até sexta-feira. O Projeto de Lei 15 de 2026, sobre o horário do comércio, fica adiado para a próxima reunião, a pedido da Comissão de Justiça, que ainda vai emitir parecer.`,
    `${opositor}: Na palavra livre, eu quero convidar todos para a audiência pública sobre o transporte escolar na zona rural, que vamos marcar para o mês que vem. Eu fico de trazer a proposta de data na próxima reunião.`,
    `${presidente}: Nada mais havendo a tratar, declaro encerrada a reunião e convoco os vereadores para a próxima reunião ordinária, na próxima segunda-feira, às 19 horas.`,
  ];
  const passo = Math.max(20, Math.floor((p.duracaoSegundos || 600) / falas.length));
  return falas.map((t, i) => ({ inicio: i * passo, texto: t }));
}

/** Ata de demonstração para quando a IA ainda não tem chave: mostra o formato do resultado sem chamar a API. */
export function ataDemonstracao(p: {
  camara: { nome: string; municipio: string };
  titulo: string;
  data: Date;
  vereadores: string[];
  /** Proposições da pauta ligada: a demonstração vota estas (aprovada, rejeitada, adiada...) */
  pauta?: { identificacao: string; ementa: string }[];
}): ResultadoAta {
  const base = ataDemonstracaoPadrao(p);
  if (!p.pauta?.length) return base;
  const resultados = ["Aprovado por unanimidade", "Rejeitado", "Adiado a pedido do autor"];
  const votacoes = p.pauta.map((item, i) => {
    const resultado = resultados[i % 3];
    return { materia: item.identificacao, resultado, votos: resultado.startsWith("Rejeitado") ? "4 favoráveis, 6 contrários" : resultado.startsWith("Aprovado") ? "Unanimidade" : "" };
  });
  const ordemDoDia = votacoes.map((v, i) => `Em discussão ${v.materia}, que trata de: ${(p.pauta![i].ementa || "[CONFERIR: ementa]").replace(/\.+$/, "")}. ${v.resultado}${v.votos ? ` (${v.votos})` : ""}.`).join("\n");
  return {
    ...base,
    ata: base.ata.replace(/4\. ORDEM DO DIA\n[\s\S]*?\n\n5\./, `4. ORDEM DO DIA\n${ordemDoDia}\n\n5.`),
    votacoes: [base.votacoes[0], ...votacoes],
    pautaProxima: [...votacoes.filter((v) => v.resultado.startsWith("Adiado")).map((v) => `${v.materia}, adiada`), ...base.pautaProxima.slice(2)],
  };
}

function ataDemonstracaoPadrao(p: { camara: { nome: string; municipio: string }; titulo: string; data: Date; vereadores: string[] }): ResultadoAta {
  const v = p.vereadores.length >= 4 ? p.vereadores : ["Ana Paula Ferreira", "Carlos Henrique Souza", "Daniela Rocha", "Eduardo Lima"];
  const [presidente, secretario, autor, opositor] = v;
  const ausente = v[v.length - 1];
  const presentes = v.filter((n) => n !== ausente);
  const dia = p.data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long", year: "numeric" });
  const hora = p.data.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return {
    ata: `ATA DA ${p.titulo.toUpperCase()} DA ${p.camara.nome.toUpperCase()}

Em ${dia}, às ${hora}, no Plenário da ${p.camara.nome}, em ${p.camara.municipio}, reuniu-se a Câmara sob a presidência do(a) Vereador(a) ${presidente}, secretariada pelo(a) Vereador(a) ${secretario}.

1. ABERTURA E VERIFICAÇÃO DE QUÓRUM
Feita a chamada, estiveram presentes os(as) Vereadores(as) ${presentes.join(", ")}. Ausente, com justificativa por motivo de saúde, o(a) Vereador(a) ${ausente}. Havendo quórum regimental, o Presidente declarou aberta a reunião.

2. LEITURA E VOTAÇÃO DA ATA ANTERIOR
A ata da reunião anterior foi aprovada por unanimidade.

3. EXPEDIENTE
Foi lido o ofício da Prefeitura que informa o início das obras de recapeamento da Rua das Flores e apresentada a Indicação de autoria do(a) Vereador(a) ${autor}, que pede a instalação de iluminação na praça do Bairro São José.

4. ORDEM DO DIA
Em discussão o Projeto de Lei nº 12/2026, de autoria do(a) Vereador(a) ${autor}, que institui a Semana Municipal de Prevenção às Enchentes. O autor defendeu campanhas nas escolas e a limpeza de bueiros antes do período de chuvas. O(A) Vereador(a) ${opositor} declarou concordar com o mérito, mas registrou a falta de indicação da fonte de recursos. Posto em votação, o projeto foi aprovado em primeiro turno por ${presentes.length - 1} votos favoráveis e 1 contrário.
Em seguida, foi aprovado por unanimidade o Requerimento nº 30/2026, do(a) Vereador(a) ${secretario}, que solicita à Prefeitura informações sobre a fila de exames na Policlínica. O Projeto de Lei nº 15/2026 foi adiado para a próxima reunião, a pedido da Comissão de Justiça.

5. PALAVRA LIVRE
O(A) Vereador(a) ${opositor} convidou os pares para audiência pública sobre o transporte escolar na zona rural, com data a ser proposta na próxima reunião.

6. ENCERRAMENTO
Nada mais havendo a tratar, o Presidente encerrou a reunião às [CONFERIR: horário de encerramento], convocando os(as) Vereadores(as) para a próxima reunião ordinária, na segunda-feira seguinte, às 19 horas. E, para constar, eu, ${secretario}, lavrei a presente ata que, lida e aprovada, será assinada.`,
    presencas: v.map((nome) => ({ nome, situacao: nome === ausente ? "ausencia_justificada" : "presente" })),
    votacoes: [
      { materia: "Ata da reunião anterior", resultado: "Aprovada", votos: "Unanimidade" },
      { materia: "Projeto de Lei nº 12/2026 (Semana de Prevenção às Enchentes), 1º turno", resultado: "Aprovado", votos: `${presentes.length - 1} favoráveis, 1 contrário (${opositor})` },
      { materia: "Requerimento nº 30/2026 (fila de exames na Policlínica)", resultado: "Aprovado", votos: "Unanimidade" },
    ],
    encaminhamentos: [
      { descricao: "Enviar à Prefeitura o ofício do Requerimento nº 30/2026", responsavel: "Secretaria" },
      { descricao: "Emitir parecer sobre o Projeto de Lei nº 15/2026", responsavel: "Comissão de Justiça" },
    ],
    pautaProxima: [
      "Projeto de Lei nº 15/2026 (horário do comércio), adiado a pedido da Comissão de Justiça",
      "Projeto de Lei nº 12/2026, 2º turno",
      `Proposta de data da audiência pública sobre transporte escolar na zona rural (${opositor})`,
    ],
    pendencias: [
      { descricao: "Enviar o ofício do Requerimento nº 30/2026", responsavel: "Secretaria", prazo: "Até sexta-feira", concluida: false },
      { descricao: "Trazer proposta de data da audiência pública", responsavel: opositor, prazo: "Próxima reunião", concluida: false },
    ],
  };
}
