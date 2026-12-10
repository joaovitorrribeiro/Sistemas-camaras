// Pacotes de assinatura PKCS#7/CMS: montar (simulador) e ler o signatário (Gov.br, simulador ou PDF enviado).
import forge from "node-forge";

const { asn1, pki } = forge;
const OID = {
  data: "1.2.840.113549.1.7.1",
  signedData: "1.2.840.113549.1.7.2",
  sha256: "2.16.840.1.101.3.4.2.1",
  rsaEncryption: "1.2.840.113549.1.1.1",
  contentType: "1.2.840.113549.1.9.3",
  messageDigest: "1.2.840.113549.1.9.4",
  signingTime: "1.2.840.113549.1.9.5",
};

const oid = (o: string) => asn1.create(asn1.Class.UNIVERSAL, asn1.Type.OID, false, asn1.oidToDer(o).getBytes());
const seq = (v: forge.asn1.Asn1[]) => asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SEQUENCE, true, v);
const set = (v: forge.asn1.Asn1[]) => asn1.create(asn1.Class.UNIVERSAL, asn1.Type.SET, true, v);
const int = (n: number) => asn1.create(asn1.Class.UNIVERSAL, asn1.Type.INTEGER, false, asn1.integerToDer(n).getBytes());
const nul = () => asn1.create(asn1.Class.UNIVERSAL, asn1.Type.NULL, false, "");
const octets = (b: string) => asn1.create(asn1.Class.UNIVERSAL, asn1.Type.OCTETSTRING, false, b);
const algoritmo = (o: string) => seq([oid(o), nul()]);
const atributo = (o: string, valor: forge.asn1.Asn1) => seq([oid(o), set([valor])]);

/**
 * Monta um CMS SignedData "destacado" sobre um hash SHA-256 já calculado:
 * é o mesmo formato que a API do Gov.br (assinarPKCS7) devolve.
 */
export function montarPkcs7DeHash(hashSha256: Buffer, chave: forge.pki.rsa.PrivateKey, certificado: forge.pki.Certificate, quando = new Date()): Buffer {
  const atributos = [
    atributo(OID.contentType, oid(OID.data)),
    atributo(OID.signingTime, asn1.create(asn1.Class.UNIVERSAL, asn1.Type.UTCTIME, false, asn1.dateToUtcTime(quando))),
    atributo(OID.messageDigest, octets(hashSha256.toString("binary"))),
  ];
  // A assinatura RSA é feita sobre os atributos codificados como SET
  const md = forge.md.sha256.create();
  md.update(asn1.toDer(set(atributos)).getBytes());
  const assinatura = chave.sign(md);

  const certAsn1 = pki.certificateToAsn1(certificado);
  const emissorESerie = seq([pki.distinguishedNameToAsn1(certificado.issuer), asn1.create(asn1.Class.UNIVERSAL, asn1.Type.INTEGER, false, forge.util.hexToBytes(certificado.serialNumber))]);
  const signerInfo = seq([
    int(1),
    emissorESerie,
    algoritmo(OID.sha256),
    asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, atributos),
    algoritmo(OID.rsaEncryption),
    octets(assinatura),
  ]);
  const signedData = seq([
    int(1),
    set([algoritmo(OID.sha256)]),
    seq([oid(OID.data)]),
    asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, [certAsn1]),
    set([signerInfo]),
  ]);
  const contentInfo = seq([oid(OID.signedData), asn1.create(asn1.Class.CONTEXT_SPECIFIC, 0, true, [signedData])]);
  return Buffer.from(asn1.toDer(contentInfo).getBytes(), "binary");
}

export interface Signatario {
  nome: string;
  cpf: string | null;
}

/**
 * Lê o nome (e o CPF, quando houver) do certificado do signatário dentro do pacote PKCS#7.
 * O certificado do Gov.br traz o nome no CN, no formato "NOME COMPLETO:CPF".
 */
export function lerSignatario(pkcs7: Buffer): Signatario | null {
  try {
    const der = cortarDer(pkcs7);
    const msg = forge.pkcs7.messageFromAsn1(asn1.fromDer(forge.util.createBuffer(der.toString("binary")), false)) as forge.pkcs7.PkcsSignedData;
    const certs = msg.certificates ?? [];
    if (certs.length === 0) return null;
    // O certificado do usuário é o que não emitiu nenhum outro da cadeia
    const emissores = new Set(certs.map((c) => c.issuer.hash));
    const folha = certs.find((c) => !emissores.has(c.subject.hash)) ?? certs[0];
    const cn = String(folha.subject.getField("CN")?.value ?? "").trim();
    if (!cn) return null;
    const m = cn.match(/^(.*?)[:\s]+(\d{11})$/);
    return m ? { nome: m[1].trim(), cpf: m[2] } : { nome: cn, cpf: null };
  } catch {
    return null;
  }
}

/** O espaço reservado no PDF sobra com zeros depois do pacote: corta no tamanho declarado no DER. */
export function cortarDer(b: Buffer): Buffer {
  if (b.length < 2 || b[0] !== 0x30) return b;
  const l = b[1];
  if (l < 0x80) return b.subarray(0, 2 + l);
  const n = l & 0x7f;
  if (n === 0 || n > 4 || b.length < 2 + n) return b;
  let tamanho = 0;
  for (let i = 0; i < n; i++) tamanho = tamanho * 256 + b[2 + i];
  return b.subarray(0, Math.min(b.length, 2 + n + tamanho));
}

/** Mascara o CPF para exibição: ***.456.789-** */
export function mascararCpf(cpf: string | null | undefined): string | null {
  if (!cpf || !/^\d{11}$/.test(cpf)) return null;
  return `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
}
