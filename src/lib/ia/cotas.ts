import type { PerfilChave } from "../rotulos";

/** Ações de IA por mês, por usuário, conforme o perfil (valores do estudo de custo; ajustáveis por Câmara). */
export const COTAS_PADRAO: Record<PerfilChave, number> = {
  VEREADOR: 150,
  ASSESSOR: 300,
  SECRETARIA: 1000,
  JURIDICO: 500,
  ADMIN: 200,
};

/** Teto de ações da Câmara inteira por mês. */
export const TETO_PADRAO_CAMARA = 4000;

export const ALERTAS_TETO = [70, 90] as const;

export function cotaDoPerfil(perfil: PerfilChave, personalizadas?: unknown): number {
  const mapa = (personalizadas && typeof personalizadas === "object" ? personalizadas : {}) as Record<string, unknown>;
  const v = mapa[perfil];
  return typeof v === "number" && v >= 0 ? v : COTAS_PADRAO[perfil];
}

export interface SituacaoCota {
  permitido: boolean;
  motivo?: string;
  usadasUsuario: number;
  cotaUsuario: number;
  usadasCamara: number;
  tetoCamara: number;
  /** Maior alerta atingido pela Câmara (70 ou 90), se houver. */
  alertaCamara: number | null;
}

export function avaliarCota(p: {
  usadasUsuario: number;
  cotaUsuario: number;
  usadasCamara: number;
  tetoCamara: number;
}): SituacaoCota {
  const pct = p.tetoCamara > 0 ? (p.usadasCamara / p.tetoCamara) * 100 : 100;
  const alertaCamara = [...ALERTAS_TETO].reverse().find((a) => pct >= a) ?? null;
  const base = { ...p, alertaCamara };
  if (p.usadasCamara >= p.tetoCamara) {
    return { ...base, permitido: false, motivo: "A Câmara atingiu o limite mensal de uso da IA. Fale com o administrador." };
  }
  if (p.usadasUsuario >= p.cotaUsuario) {
    return { ...base, permitido: false, motivo: "Você atingiu sua cota mensal de uso da IA. Fale com o administrador." };
  }
  return { ...base, permitido: true };
}

/** Primeiro instante do mês corrente no fuso de Brasília. */
export function inicioDoMes(agora: Date = new Date()): Date {
  const brasilia = new Date(agora.getTime() - 3 * 60 * 60 * 1000);
  return new Date(Date.UTC(brasilia.getUTCFullYear(), brasilia.getUTCMonth(), 1, 3, 0, 0));
}
