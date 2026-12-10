import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Cifra o client_secret do Gov.br no banco com uma chave derivada do SESSION_SECRET (AES-256-GCM).
function chave() {
  const segredo = process.env.SESSION_SECRET;
  if (!segredo) throw new Error("Defina SESSION_SECRET no .env.");
  return createHash("sha256").update(`govbr:${segredo}`).digest();
}

export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), dados.toString("base64")].join(":");
}

export function decifrar(guardado: string): string | null {
  const [versao, iv, tag, dados] = guardado.split(":");
  if (versao !== "v1" || !iv || !tag || !dados) return null;
  try {
    const d = createDecipheriv("aes-256-gcm", chave(), Buffer.from(iv, "base64"));
    d.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([d.update(Buffer.from(dados, "base64")), d.final()]).toString("utf8");
  } catch {
    return null; // SESSION_SECRET mudou: é preciso informar o segredo de novo
  }
}
