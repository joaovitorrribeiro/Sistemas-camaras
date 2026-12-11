import { describe, expect, it } from "vitest";
import { ACESSOS_PADRAO, acessosDoFormulario, acessosDoPerfil } from "../src/lib/acessos";
import {
  filtroProposicoes,
  podeConfigurarBase,
  podeCriarEmenda,
  podeGerenciarUsuarios,
  podeMontarPauta,
  podeUsarIaNoEditor,
  podeVerPauta,
  veTodasEmendas,
} from "../src/lib/permissoes";

describe("Acessos por perfil", () => {
  it("padrões: vereador vê pauta e atas, usa IA, cria emendas; não monta pauta nem configura", () => {
    const v = { perfil: "VEREADOR" as const, vereadorId: "v1" };
    expect(podeVerPauta(v)).toBe(true);
    expect(podeUsarIaNoEditor(v)).toBe(true);
    expect(podeCriarEmenda(v)).toBe(true);
    expect(podeMontarPauta(v)).toBe(false);
    expect(podeConfigurarBase(v)).toBe(false);
    expect(veTodasEmendas(v)).toBe(false);
  });

  it("o que o administrador marcar vale por cima do padrão, e o resto fica no padrão", () => {
    const acessos = acessosDoPerfil("VEREADOR", { VEREADOR: { PAUTA_MONTAR: true, IA_EDITOR: false } });
    const v = { perfil: "VEREADOR" as const, vereadorId: "v1", acessos };
    expect(podeMontarPauta(v)).toBe(true);
    expect(podeUsarIaNoEditor(v)).toBe(false);
    expect(podeVerPauta(v)).toBe(true);
  });

  it("administrador tem sempre tudo e é o único que cadastra usuários", () => {
    const tudoDesligado = acessosDoPerfil("ADMIN", { ADMIN: { BASE_CAMARA: false } });
    expect(tudoDesligado.BASE_CAMARA).toBe(true);
    expect(podeGerenciarUsuarios({ perfil: "ADMIN", vereadorId: null })).toBe(true);
    expect(podeGerenciarUsuarios({ perfil: "SECRETARIA", vereadorId: null, acessos: ACESSOS_PADRAO.ADMIN })).toBe(false);
  });

  it("gabinete com 'ver de todos' deixa de filtrar proposições pelo vereador", () => {
    const v = { perfil: "ASSESSOR" as const, vereadorId: "v1" };
    expect(filtroProposicoes(v)).toEqual({ autorId: "v1" });
    const comTodas = { ...v, acessos: acessosDoPerfil("ASSESSOR", { ASSESSOR: { PROPOSICOES_TODAS: true } }) };
    expect(filtroProposicoes(comTodas)).toEqual({});
  });

  it("lê o formulário da tabela", () => {
    const form = new FormData();
    form.set("VEREADOR:PAUTA_VER", "on");
    const r = acessosDoFormulario(form);
    expect(r.VEREADOR.PAUTA_VER).toBe(true);
    expect(r.VEREADOR.IA_EDITOR).toBe(false);
    expect(r.SECRETARIA.BASE_CAMARA).toBe(false);
  });
});
