import type { PerfilChave } from "./rotulos";

/**
 * Acessos por perfil: o administrador da Câmara escolhe o que cada perfil pode fazer.
 * O administrador tem sempre tudo (para ninguém ficar trancado fora do sistema), e o
 * cadastro de usuários continua só dele.
 */
export const ACESSOS = {
  PROPOSICOES_CRIAR: { grupo: "Proposições", titulo: "Criar e editar proposições", dica: "Vereador e assessor: só as do próprio gabinete" },
  PROPOSICOES_TODAS: { grupo: "Proposições", titulo: "Ver proposições de todos os vereadores", dica: "Sem isto, o gabinete vê só as suas" },
  PROPOSICOES_GERENCIAR: { grupo: "Proposições", titulo: "Gerenciar proposições de qualquer autor", dica: "Editar, protocolar e assinar pelo gabinete" },
  IA_EDITOR: { grupo: "IA", titulo: "Botões de IA no editor", dica: "Corrigir, ementa, redigir, analisar" },
  PERGUNTE: { grupo: "IA", titulo: "Pergunte à IA", dica: "Chat de dúvidas de administração pública" },
  PAUTA_VER: { grupo: "Pauta e reuniões", titulo: "Ver pautas guardadas", dica: "Somente leitura" },
  PAUTA_MONTAR: { grupo: "Pauta e reuniões", titulo: "Montar pauta e conferir resultados", dica: "" },
  REUNIOES_VER: { grupo: "Pauta e reuniões", titulo: "Ver reuniões e atas", dica: "Somente leitura" },
  REUNIOES_GERENCIAR: { grupo: "Pauta e reuniões", titulo: "Gravar reuniões e gerar atas", dica: "" },
  EMENDAS_CRIAR: { grupo: "Emendas", titulo: "Cadastrar emendas", dica: "Vereador e assessor: só as do próprio gabinete, antes da aprovação" },
  EMENDAS_TODAS: { grupo: "Emendas", titulo: "Ver emendas de todos os vereadores", dica: "Sem isto, o gabinete vê só as suas" },
  EMENDAS_GERENCIAR: { grupo: "Emendas", titulo: "Gerenciar emendas", dica: "Mudar situação, lançar execução, importar planilhas" },
  VEREADORES: { grupo: "Cadastros", titulo: "Cadastro de vereadores", dica: "" },
  BASE_CAMARA: { grupo: "Cadastros", titulo: "Base da Câmara (configurações)", dica: "Documentos da IA, protocolo, portal, reuniões" },
} as const;

export type Acesso = keyof typeof ACESSOS;
export type MapaAcessos = Record<Acesso, boolean>;

/** Perfis cujos acessos o administrador escolhe (o ADMIN tem tudo). */
export const PERFIS_CONFIGURAVEIS = ["SECRETARIA", "JURIDICO", "VEREADOR", "ASSESSOR"] as const satisfies readonly PerfilChave[];
export type PerfilConfiguravel = (typeof PERFIS_CONFIGURAVEIS)[number];

const todos = (v: boolean) => Object.fromEntries(Object.keys(ACESSOS).map((k) => [k, v])) as MapaAcessos;
const so = (lista: Acesso[]) => ({ ...todos(false), ...Object.fromEntries(lista.map((k) => [k, true])) }) as MapaAcessos;

const GABINETE: Acesso[] = ["PROPOSICOES_CRIAR", "IA_EDITOR", "PERGUNTE", "PAUTA_VER", "REUNIOES_VER", "EMENDAS_CRIAR"];

/** Padrões já marcados (o que vale enquanto o administrador não mudar). */
export const ACESSOS_PADRAO: Record<PerfilChave, MapaAcessos> = {
  ADMIN: todos(true),
  // Secretaria: tudo, menos o cadastro de usuários (que não está nesta tabela)
  SECRETARIA: todos(true),
  // Jurídico: leitura de tudo e a IA para analisar
  JURIDICO: so(["PROPOSICOES_TODAS", "IA_EDITOR", "PERGUNTE", "PAUTA_VER", "REUNIOES_VER", "EMENDAS_TODAS"]),
  VEREADOR: so(GABINETE),
  ASSESSOR: so(GABINETE),
};

/** Acessos do perfil na Câmara: o que o administrador marcou, completando com o padrão. */
export function acessosDoPerfil(perfil: PerfilChave, personalizados?: unknown): MapaAcessos {
  const padrao = ACESSOS_PADRAO[perfil];
  if (perfil === "ADMIN") return padrao;
  const doPerfil = (personalizados as Record<string, Record<string, unknown>> | null | undefined)?.[perfil];
  if (!doPerfil || typeof doPerfil !== "object") return padrao;
  const r = { ...padrao };
  for (const k of Object.keys(ACESSOS) as Acesso[]) if (typeof doPerfil[k] === "boolean") r[k] = doPerfil[k] as boolean;
  return r;
}

/** Lê o formulário da tabela (campos "PERFIL:ACESSO" marcados) e devolve o que gravar. */
export function acessosDoFormulario(form: { has(nome: string): boolean }): Record<PerfilConfiguravel, MapaAcessos> {
  const r = {} as Record<PerfilConfiguravel, MapaAcessos>;
  for (const perfil of PERFIS_CONFIGURAVEIS) {
    r[perfil] = todos(false);
    for (const k of Object.keys(ACESSOS) as Acesso[]) r[perfil][k] = form.has(`${perfil}:${k}`);
  }
  return r;
}
