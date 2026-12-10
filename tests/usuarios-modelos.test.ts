import { describe, expect, it } from "vitest";
import { erroSenha, gerarSenhaProvisoria, validarUsuario, type UsuarioExistente } from "@/lib/usuarios";
import { erroNomeModeloProprio } from "@/lib/modelos";
import { identificacaoProposicao, lerValorDoTipo, nomeDoTipo, valorDoTipo } from "@/lib/rotulos";
import { maiorSequencial, montarCodigo, sequencialDoCodigo } from "@/lib/emendas";
import { erroNumeroManual, proximoNumero } from "@/lib/protocolo";

const usuarios: UsuarioExistente[] = [
  { id: "a1", email: "admin@x.br", perfil: "ADMIN", vereadorId: null, ativo: true },
  { id: "v1", email: "ana@x.br", perfil: "VEREADOR", vereadorId: "ver1", ativo: true },
];
const ctx = { usuarios, vereadoresIds: ["ver1", "ver2"] };
const base = { nome: "Fulano de Tal", email: "fulano@x.br", perfil: "SECRETARIA", vereadorId: "" };

describe("cadastro de usuários", () => {
  it("aceita um usuário válido", () => {
    expect(validarUsuario(base, ctx)).toEqual({});
  });
  it("exige vereador para assessor e vereador", () => {
    expect(validarUsuario({ ...base, perfil: "ASSESSOR" }, ctx).vereadorId).toMatch(/ligados a um vereador/);
    expect(validarUsuario({ ...base, perfil: "ASSESSOR", vereadorId: "ver1" }, ctx)).toEqual({});
    expect(validarUsuario({ ...base, perfil: "ASSESSOR", vereadorId: "de-outra-camara" }, ctx).vereadorId).toBeDefined();
  });
  it("um usuário vereador por vereador", () => {
    expect(validarUsuario({ ...base, perfil: "VEREADOR", vereadorId: "ver1" }, ctx).vereadorId).toMatch(/já tem um usuário/);
    expect(validarUsuario({ ...base, perfil: "VEREADOR", vereadorId: "ver2" }, ctx)).toEqual({});
  });
  it("não repete e-mail", () => {
    expect(validarUsuario({ ...base, email: "ANA@x.br" }, ctx).email).toMatch(/Já existe/);
    expect(validarUsuario({ ...base, email: "ana@x.br" }, { ...ctx, editandoId: "v1" }).email).toBeUndefined();
    expect(validarUsuario(base, { ...ctx, emailEmOutraCamara: true }).email).toMatch(/Já existe/);
  });
  it("a Câmara não fica sem administrador", () => {
    expect(validarUsuario({ ...base, email: "admin@x.br" }, { ...ctx, editandoId: "a1" }).perfil).toMatch(/administrador/);
  });
  it("senha", () => {
    expect(erroSenha("curta", "curta")).toMatch(/8 caracteres/);
    expect(erroSenha("senhaboa1", "senhaboa2")).toMatch(/não são iguais/);
    expect(erroSenha("senhaboa1", "senhaboa1")).toBeNull();
    const s = gerarSenhaProvisoria();
    expect(s).toHaveLength(10);
    expect(s).not.toMatch(/[0O1lI]/);
  });
});

describe("modelos próprios da Câmara", () => {
  it("valida o nome", () => {
    expect(erroNomeModeloProprio("Ofício", [])).toBeNull();
    expect(erroNomeModeloProprio("of", [])).toMatch(/3 letras/);
    expect(erroNomeModeloProprio("indicacao", [])).toMatch(/tipo do sistema/);
    expect(erroNomeModeloProprio("OFICIO", ["Ofício"])).toMatch(/Já existe/);
  });
  it("nome e valor do tipo", () => {
    expect(nomeDoTipo("INDICACAO")).toBe("Indicação");
    expect(nomeDoTipo("OUTRO", "Ofício")).toBe("Ofício");
    expect(lerValorDoTipo(valorDoTipo("OUTRO", "Parecer jurídico"))).toEqual({ tipo: "OUTRO", nomeTipo: "Parecer jurídico" });
    expect(lerValorDoTipo("MOCAO")).toEqual({ tipo: "MOCAO", nomeTipo: "" });
    expect(lerValorDoTipo("OUTRO:")).toBeNull();
    expect(lerValorDoTipo("QUALQUER")).toBeNull();
    expect(identificacaoProposicao({ tipo: "OUTRO", nomeTipo: "Ofício", numero: 3, ano: 2026 })).toBe("Ofício nº 3/2026");
  });
});

describe("numeração das emendas", () => {
  it("lê o número do código e continua a sequência", () => {
    expect(sequencialDoCodigo(montarCodigo(2026, 7))).toBe(7);
    expect(maiorSequencial(["EMD-2026-0002", "EMD-2026-0010"])).toBe(10);
    expect(maiorSequencial([])).toBeNull();
    expect(proximoNumero(maiorSequencial(["EMD-2026-0002"]), 40)).toBe(41);
  });
  it("valida o número manual", () => {
    const t = { oQue: "da emenda", onde: "em 2027" };
    expect(erroNumeroManual("", [], t)).toMatch(/número da emenda/);
    expect(erroNumeroManual("5", [5], t)).toMatch(/em uso em 2027/);
    expect(erroNumeroManual("6", [5], t)).toBeNull();
  });
});
