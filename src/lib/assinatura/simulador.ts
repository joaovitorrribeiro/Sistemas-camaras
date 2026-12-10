// Assinatura SIMULADA, para testar o fluxo antes de a Câmara ter credenciais do Gov.br.
// Usa um certificado de teste gerado na hora: o PDF fica com assinatura digital tecnicamente válida,
// mas sem valor jurídico (o certificado não é do Gov.br nem da ICP-Brasil).
import forge from "node-forge";
import { montarPkcs7DeHash } from "./cms";

const { pki } = forge;

interface Ac {
  chave: forge.pki.rsa.PrivateKey;
  cert: forge.pki.Certificate;
}

// Guardado no processo: gerar chave RSA leva alguns segundos
const g = globalThis as unknown as { __acSimulada?: Ac };

function nome(cn: string) {
  return [
    { name: "commonName", value: cn },
    { name: "organizationName", value: "SIMULACAO - SEM VALOR JURIDICO" },
    { name: "countryName", value: "BR" },
  ];
}

function acDeTeste(): Ac {
  if (g.__acSimulada) return g.__acSimulada;
  const par = pki.rsa.generateKeyPair(2048);
  const cert = pki.createCertificate();
  cert.publicKey = par.publicKey;
  cert.serialNumber = "01";
  cert.validity.notBefore = new Date(Date.now() - 86400000);
  cert.validity.notAfter = new Date(Date.now() + 10 * 365 * 86400000);
  cert.setSubject(nome("AC de Teste do Simulador"));
  cert.setIssuer(nome("AC de Teste do Simulador"));
  cert.setExtensions([{ name: "basicConstraints", cA: true }]);
  cert.sign(par.privateKey, forge.md.sha256.create());
  g.__acSimulada = { chave: par.privateKey, cert };
  return g.__acSimulada;
}

/** Faz o papel da API do Gov.br (assinarPKCS7) com um certificado de teste em nome do usuário. */
export function assinarHashSimulado(hashSha256: Buffer, nomeUsuario: string): Buffer {
  const ac = acDeTeste();
  const par = pki.rsa.generateKeyPair(1024);
  const cert = pki.createCertificate();
  cert.publicKey = par.publicKey;
  cert.serialNumber = forge.util.bytesToHex(forge.random.getBytesSync(8)).replace(/^[89a-f]/, "1");
  cert.validity.notBefore = new Date(Date.now() - 60000);
  cert.validity.notAfter = new Date(Date.now() + 365 * 86400000);
  const cn = `${nomeUsuario.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase()} (SIMULACAO)`;
  cert.setSubject(nome(cn));
  cert.setIssuer(ac.cert.subject.attributes);
  cert.setExtensions([{ name: "keyUsage", digitalSignature: true, nonRepudiation: true }]);
  cert.sign(ac.chave, forge.md.sha256.create());
  return montarPkcs7DeHash(hashSha256, par.privateKey, cert);
}
