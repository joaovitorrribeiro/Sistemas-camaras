// Cliente da API de assinatura eletrônica avançada do Gov.br (ITI).
// Fluxo (manual de integração do ITI): OAuth 2.0 com scope "sign" -> code -> access_token (vale 10 min,
// uma assinatura) -> POST assinarPKCS7 com o SHA-256 em base64 -> pacote PKCS#7 binário.
// Manual: https://manual-integracao-assinatura-eletronica.servicos.gov.br/
export type AmbienteGovbr = "HOMOLOGACAO" | "PRODUCAO";

export const ENDERECOS_PADRAO: Record<AmbienteGovbr, { oauth: string; api: string }> = {
  // Homologação: endereços do manual do ITI
  HOMOLOGACAO: { oauth: "https://cas.staging.iti.br/oauth2.0", api: "https://assinatura-api.staging.iti.br/externo/v2" },
  // Produção: o ITI confirma os endereços ao liberar as credenciais; dá para trocar na tela de configurações
  PRODUCAO: { oauth: "https://cas.iti.br/oauth2.0", api: "https://assinatura-api.iti.br/externo/v2" },
};

export interface ConfigGovbr {
  ambiente: AmbienteGovbr;
  clientId: string;
  clientSecret: string;
  urlOauth: string;
  urlApi: string;
}

const semBarraFinal = (u: string) => u.replace(/\/+$/, "");

export function urlAutorizacao(c: ConfigGovbr, p: { redirectUri: string; state: string; nonce: string }): string {
  const q = new URLSearchParams({
    response_type: "code",
    redirect_uri: p.redirectUri,
    scope: "sign",
    client_id: c.clientId,
    nonce: p.nonce,
    state: p.state,
  });
  return `${semBarraFinal(c.urlOauth)}/authorize?${q}`;
}

export class ErroGovbr extends Error {}

async function lerErro(r: Response): Promise<string> {
  const t = (await r.text().catch(() => "")).slice(0, 300);
  return `${r.status}${t ? `: ${t}` : ""}`;
}

/** Troca o code pelo access_token. */
export async function trocarCodigo(c: ConfigGovbr, code: string, redirectUri: string): Promise<string> {
  const r = await fetch(`${semBarraFinal(c.urlOauth)}/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: c.clientId,
      grant_type: "authorization_code",
      client_secret: c.clientSecret,
      redirect_uri: redirectUri,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) {
    if (r.status === 401) throw new ErroGovbr("O Gov.br recusou as credenciais da Câmara (client_id/secret ou endereço de retorno). Confira em Configurações.");
    throw new ErroGovbr(`O Gov.br não liberou a assinatura (${await lerErro(r)}). Tente de novo.`);
  }
  const json = (await r.json()) as { access_token?: string };
  if (!json.access_token) throw new ErroGovbr("O Gov.br respondeu sem o token de acesso.");
  return json.access_token;
}

/** Pede a assinatura do hash SHA-256 e devolve o pacote PKCS#7 (binário). */
export async function assinarHashGovbr(c: ConfigGovbr, token: string, hashSha256: Buffer): Promise<Buffer> {
  const r = await fetch(`${semBarraFinal(c.urlApi)}/assinarPKCS7`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ hashBase64: hashSha256.toString("base64") }),
    signal: AbortSignal.timeout(30000),
  });
  if (r.status === 403) {
    throw new ErroGovbr("O Gov.br não permitiu a assinatura: a conta precisa ser nível prata ou ouro (e o CPF estar regular).");
  }
  if (!r.ok) throw new ErroGovbr(`O Gov.br não assinou o documento (${await lerErro(r)}).`);
  return Buffer.from(await r.arrayBuffer());
}
