import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash, createVerify } from "node:crypto";
import forge from "node-forge";
import { assinarPdf, extrairUltimaAssinatura, gerarPdfProposicao, pdfTemAssinatura } from "@/lib/assinatura/pdf";
import { assinarHashSimulado } from "@/lib/assinatura/simulador";
import { lerSignatario, mascararCpf, montarPkcs7DeHash } from "@/lib/assinatura/cms";
import { assinarHashGovbr, ENDERECOS_PADRAO, ErroGovbr, trocarCodigo, urlAutorizacao, type ConfigGovbr } from "@/lib/assinatura/govbr";

const dados = {
  camara: { nome: "Câmara Municipal de Exemplo", municipio: "Exemplo", uf: "MG" },
  identificacao: "Indicação nº 12/2026",
  autor: "José da Conceição (PT)",
  ementa: "Indica a recuperação da Rua São João, no bairro Ação.",
  texto: "Senhor Presidente,\n\nIndica ao Executivo, com emoji 🚀 e “aspas”, que...\n\n" + "Texto longo. ".repeat(600),
  situacao: "Rascunho",
  geradoEm: new Date("2026-12-10T12:00:00Z"),
};

/** Confere a assinatura como um validador faria: hash dos trechos do ByteRange = messageDigest, e RSA válida. */
function conferir(pdf: Buffer) {
  const t = pdf.toString("latin1");
  const [a, b, c, d] = t.match(/\/ByteRange\s*\[\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)/)!.slice(1).map(Number);
  const trechos = Buffer.concat([pdf.subarray(a, a + b), pdf.subarray(c, c + d)]);
  expect(c + d).toBe(pdf.length); // o documento inteiro fica coberto
  const p7 = extrairUltimaAssinatura(pdf)!;
  const msg = forge.pkcs7.messageFromAsn1(forge.asn1.fromDer(forge.util.createBuffer(p7.toString("binary")), false)) as unknown as {
    rawCapture: { authenticatedAttributes: forge.asn1.Asn1[]; signature: string };
    certificates: forge.pki.Certificate[];
  };
  const attrs = msg.rawCapture.authenticatedAttributes;
  const md = attrs.find((x) => forge.asn1.derToOid((x.value as forge.asn1.Asn1[])[0].value as string) === "1.2.840.113549.1.9.4")!;
  const digest = ((md.value as forge.asn1.Asn1[])[1].value as forge.asn1.Asn1[])[0].value as string;
  expect(Buffer.from(digest, "binary").equals(createHash("sha256").update(trechos).digest())).toBe(true);
  const set = forge.asn1.create(forge.asn1.Class.UNIVERSAL, forge.asn1.Type.SET, true, attrs);
  const v = createVerify("sha256");
  v.update(Buffer.from(forge.asn1.toDer(set).getBytes(), "binary"));
  const pem = forge.pki.publicKeyToPem(msg.certificates[0].publicKey);
  expect(v.verify(pem, Buffer.from(msg.rawCapture.signature, "binary"))).toBe(true);
}

describe("PDF da proposição", () => {
  it("gera PDF com acentos, sem quebrar com emoji, em mais de uma página", async () => {
    const pdf = await gerarPdfProposicao(dados);
    const texto = Buffer.from(pdf).toString("latin1");
    expect(texto.startsWith("%PDF-")).toBe(true);
    expect((texto.match(/\/Type \/Page\b/g) ?? []).length).toBeGreaterThan(1);
    expect(pdfTemAssinatura(pdf)).toBe(false);
  });
});

describe("assinatura embutida no PDF", () => {
  it("assina no modo simulação com assinatura válida", async () => {
    const pdf = await gerarPdfProposicao(dados);
    const assinado = await assinarPdf(pdf, async (h) => assinarHashSimulado(h, "José da Conceição"), { nome: "José", motivo: "Teste", local: "Exemplo - MG" });
    expect(pdfTemAssinatura(assinado)).toBe(true);
    conferir(assinado);
    expect(lerSignatario(extrairUltimaAssinatura(assinado)!)).toEqual({ nome: "JOSE DA CONCEICAO (SIMULACAO)", cpf: null });
  }, 30000);

  it("lê nome e CPF no formato do certificado do Gov.br", () => {
    const par = forge.pki.rsa.generateKeyPair(1024);
    const cert = forge.pki.createCertificate();
    cert.publicKey = par.publicKey;
    cert.serialNumber = "0a";
    cert.setSubject([{ name: "commonName", value: "MARIA DA SILVA:12345678901" }]);
    cert.setIssuer([{ name: "commonName", value: "AC Final do Governo Federal do Brasil v1" }]);
    cert.sign(par.privateKey, forge.md.sha256.create());
    const p7 = montarPkcs7DeHash(createHash("sha256").update("x").digest(), par.privateKey, cert);
    expect(lerSignatario(p7)).toEqual({ nome: "MARIA DA SILVA", cpf: "12345678901" });
    expect(mascararCpf("12345678901")).toBe("***.456.789-**");
    expect(mascararCpf(null)).toBeNull();
  }, 30000);
});

describe("cliente da API do Gov.br", () => {
  const cfg: ConfigGovbr = { ambiente: "HOMOLOGACAO", clientId: "abc", clientSecret: "seg", ...{ urlOauth: ENDERECOS_PADRAO.HOMOLOGACAO.oauth, urlApi: ENDERECOS_PADRAO.HOMOLOGACAO.api } };
  afterEach(() => vi.unstubAllGlobals());

  it("monta o link de autorização com scope sign", () => {
    const u = new URL(urlAutorizacao(cfg, { redirectUri: "https://camara.mg.gov.br/assinatura/govbr/retorno", state: "s1", nonce: "n1" }));
    expect(u.origin + u.pathname).toBe("https://cas.staging.iti.br/oauth2.0/authorize");
    expect(Object.fromEntries(u.searchParams)).toMatchObject({ response_type: "code", scope: "sign", client_id: "abc", state: "s1", nonce: "n1" });
  });

  it("troca o code pelo token e assina o hash, como no manual do ITI", async () => {
    const chamadas: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      chamadas.push({ url, init });
      if (url.endsWith("/token")) return new Response(JSON.stringify({ access_token: "tok", token_type: "bearer", expires_in: 600 }));
      return new Response(new Uint8Array([1, 2, 3]));
    });
    const token = await trocarCodigo(cfg, "code1", "https://r");
    expect(token).toBe("tok");
    const corpo = new URLSearchParams(String(chamadas[0].init.body));
    expect(Object.fromEntries(corpo)).toEqual({ code: "code1", client_id: "abc", grant_type: "authorization_code", client_secret: "seg", redirect_uri: "https://r" });
    const hash = createHash("sha256").update("pdf").digest();
    const p7 = await assinarHashGovbr(cfg, token, hash);
    expect([...p7]).toEqual([1, 2, 3]);
    expect(chamadas[1].url).toBe("https://assinatura-api.staging.iti.br/externo/v2/assinarPKCS7");
    expect(JSON.parse(String(chamadas[1].init.body))).toEqual({ hashBase64: hash.toString("base64") });
    expect((chamadas[1].init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("explica o erro 403 (conta bronze)", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 403 }));
    await expect(assinarHashGovbr(cfg, "t", Buffer.alloc(32))).rejects.toThrow(ErroGovbr);
    await expect(assinarHashGovbr(cfg, "t", Buffer.alloc(32))).rejects.toThrow(/prata ou ouro/);
  });
});
