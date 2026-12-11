import { describe, expect, it } from "vitest";
import { avaliarTeto, prazoRelatorioPendente } from "@/lib/alertas-emendas";
import { casarComEmendas, interpretarPlanilha, totaisPorEmenda, type EmendaParaCasar } from "@/lib/execucao";
import { casarAutor, interpretarHistorico } from "@/lib/historico-emendas";
import { declaracaoSemEmendas, exercicioEscolhido, exerciciosDoPainel, lerFiltros, queryDosFiltros } from "@/lib/transparencia";
import { camposPublicos, valorDaCelula } from "@/lib/campos-publicos";
import { esquemaEmenda } from "@/lib/validacao-emenda";
import { formatarDocumento } from "@/lib/cnpj";
import { funcaoDaEmenda } from "@/lib/rotulos";
import { municipioRecebedor } from "@/lib/emendas";

describe("teto das emendas (% da RCL) e mínimo da saúde", () => {
  const emendas = [
    { valor: 600_000, area: "SAUDE" as const, situacao: "APROVADA" as const },
    { valor: 500_000, area: "EDUCACAO" as const, situacao: "APROVADA" as const },
    { valor: 900_000, area: "SAUDE" as const, situacao: "REJEITADA" as const }, // rejeitada não conta
    { valor: 100_000, area: "OUTRA" as const, funcaoGoverno: "10", situacao: "PROPOSTA" as const }, // saúde pela função
  ];
  it("soma só o que conta e compara com 1,55% da RCL", () => {
    const t = avaliarTeto(emendas, { rcl: 70_000_000, percentualTeto: 1.55, percentualSaude: 50 });
    expect(t.total).toBe(1_200_000);
    expect(t.teto).toBe(1_085_000);
    expect(t.passou).toBe(true);
    expect(t.saude).toBe(700_000);
    expect(t.saudeAbaixo).toBe(false);
  });
  it("sem RCL não calcula teto; saúde abaixo do mínimo avisa", () => {
    const t = avaliarTeto([emendas[1], emendas[0]].map((e, i) => (i === 1 ? { ...e, valor: 100 } : e)), { rcl: null, percentualTeto: 1.55, percentualSaude: 50 });
    expect(t.teto).toBeNull();
    expect(t.passou).toBe(false);
    expect(t.saudeAbaixo).toBe(true);
  });
});

describe("prazo do relatório de gestão (30/06 do ano seguinte)", () => {
  const e = { dataRecurso: new Date("2026-03-10T12:00:00Z"), relatorioGestaoUrl: null };
  it("avisa nos 60 dias antes e depois de vencer", () => {
    expect(prazoRelatorioPendente(e, new Date("2027-03-01"))).toBeNull();
    expect(prazoRelatorioPendente(e, new Date("2027-06-01"))?.vencido).toBe(false);
    expect(prazoRelatorioPendente(e, new Date("2027-07-02"))?.vencido).toBe(true);
  });
  it("relatório publicado ou sem recurso não avisa", () => {
    expect(prazoRelatorioPendente({ ...e, relatorioGestaoUrl: "https://x" }, new Date("2027-07-02"))).toBeNull();
    expect(prazoRelatorioPendente({ dataRecurso: null, relatorioGestaoUrl: null })).toBeNull();
  });
});

describe("planilha da Prefeitura por empenho", () => {
  const emendas: EmendaParaCasar[] = [
    { id: "e1", codigo: "EMD-2026-0001", numeroLoa: "1", objeto: "Ambulância", valor: 100_000, atual: { empenhado: null, liquidado: null, pago: null } },
    { id: "e2", codigo: "EMD-2026-0002", numeroLoa: "2", objeto: "Escola", valor: 50_000, atual: { empenhado: null, liquidado: null, pago: null } },
  ];
  const planilha = [
    ["codigo", "numero_empenho", "data_empenho", "credor", "cpf_cnpj", "descricao", "empenhado", "liquidado", "pago"],
    ["EMD-2026-0001", "101/2026", "10/03/2026", "Auto Ltda", "11.222.333/0001-81", "Ambulância tipo A", "60000,00", "60000,00", "60000,00"],
    ["EMD-2026-0001", "102/2026", "2026-04-01", "Equip SA", "", "Equipamentos", "30000,00", "", ""],
    ["EMD-2026-0002", "", "", "", "", "", "", "", ""], // emenda ainda sem execução: ignorada
    ["EMD-2026-0002", "201/2026", "", "", "", "", "10000", "", ""], // sem credor
  ];
  it("lê uma linha por empenho e soma por emenda", () => {
    const lida = interpretarPlanilha(planilha);
    expect(lida.erro).toBeUndefined();
    expect(lida.linhas).toHaveLength(3);
    expect(lida.linhas[0].empenho).toMatchObject({ numero: "101/2026", data: "2026-03-10", credorDocumento: "11222333000181" });
    expect(lida.linhas[2].erro).toMatch(/credor/);
    const previa = casarComEmendas(lida.linhas, emendas);
    expect(previa.filter((l) => !l.erro)).toHaveLength(2);
    expect(totaisPorEmenda(previa).get("e1")).toEqual({ empenhado: 90_000, liquidado: 60_000, pago: 60_000 });
  });
  it("aponta empenho repetido e soma acima do valor", () => {
    const linhas = interpretarPlanilha([
      planilha[0],
      ["EMD-2026-0002", "1", "", "A", "", "", "40000", "", ""],
      ["EMD-2026-0002", "1", "", "A", "", "", "5000", "", ""],
      ["EMD-2026-0002", "2", "", "B", "", "", "20000", "", ""],
    ]).linhas;
    const previa = casarComEmendas(linhas, emendas);
    expect(previa[1].erro).toMatch(/repetido/);
    expect(previa[0].erro).toMatch(/Soma dos empenhos/);
  });
  it("planilha sem coluna de empenho continua no modo de totais", () => {
    const lida = interpretarPlanilha([["codigo", "empenhado"], ["EMD-2026-0001", "100"]]);
    expect(lida.linhas[0].empenho).toBeUndefined();
  });
});

describe("emendas de anos anteriores", () => {
  it("lê a planilha, reconhece listas e valida a execução", () => {
    const r = interpretarHistorico(
      [
        ["exercicio", "autor", "partido", "numero_emenda", "objeto", "valor", "tipo", "area", "situacao", "pago"],
        ["2024", "José da Silva", "PT", "3", "Reforma da praça central", "80.000,00", "coletiva", "saude", "", "80000"],
        ["2025", "Ana", "", "", "Compra de van", "abc", "", "", "", ""],
      ],
      2026,
    );
    expect(r.linhas[0]).toMatchObject({ exercicio: 2024, tipo: "COLETIVA", area: "SAUDE", situacao: "CONCLUIDA", valor: 80000 });
    expect(r.linhas[0].erro).toMatch(/incoerente/); // pago sem empenhado
    expect(r.linhas[1].erro).toMatch(/Valor/);
  });
  it("casa o autor sem acento e sem maiúsculas", () => {
    expect(casarAutor("jose da silva", [{ id: "v1", nome: "José da Silva" }])).toBe("v1");
    expect(casarAutor("Maria", [{ id: "v1", nome: "José da Silva" }])).toBeNull();
  });
});

describe("painel público no padrão PNTP", () => {
  it("série histórica: ano atual e 3 anteriores sempre listados", () => {
    expect(exerciciosDoPainel([2027, 2026], 2026, 3)).toEqual([2027, 2026, 2025, 2024, 2023]);
    expect(exerciciosDoPainel([2026], 2026, 0)).toEqual([2026]);
    expect(exercicioEscolhido(undefined, [2026, 2025], [2025])).toBe(2025);
    expect(exercicioEscolhido("2026", [2026, 2025], [2025])).toBe(2026);
    expect(exercicioEscolhido("1999", [2026], [])).toBe(2026);
  });
  it("filtros e query", () => {
    const f = lerFiltros({ autor: "v1", tipo: " ", objeto: "escola", outro: "x" });
    expect(f).toEqual({ autor: "v1", tipo: undefined, objeto: "escola" });
    expect(queryDosFiltros(2026, f)).toBe("exercicio=2026&autor=v1&objeto=escola");
  });
  it("declaração explícita", () => {
    expect(declaracaoSemEmendas("Câmara Municipal de X", 2025)).toContain("não houve emendas");
  });
  it("campos públicos seguem as opções da Câmara", () => {
    const e = {
      codigo: "EMD-2026-0001", exercicio: 2026, situacao: "APROVADA", area: "SAUDE", vereador: { nome: "Ana" }, partidoNaEpoca: "PSD",
      unidadeParlamentar: null, numeroLoa: "1", atoAprovacao: "LOA", leiAprovacao: "Lei 10/2025", objeto: "Ambulância", acaoOrcamentaria: null,
      orgaoExecutor: null, localidade: null, regiao: null, cronograma: null, instrumentos: null, processoAdministrativo: null,
      planoTrabalhoUrl: "/arquivos/1", relatorioGestaoUrl: null, beneficiarioNome: null, beneficiarioCnpj: null, naturezaJuridica: null,
      municipioRecebedor: null, municipioRecebedorCnpj: null, dataRecurso: null, gestorResponsavel: null, gnd: null, banco: null,
      agencia: null, conta: null, anuenciaSus: "NAO_SE_APLICA", tipo: "INDIVIDUAL", origem: "MUNICIPAL", formaRepasse: null,
      funcaoGoverno: null, dataInicioPrevista: null, dataFimPrevista: null, declaracaoNaoVinculoEm: null, execucaoAtualizadaEm: null,
      execucaoFonte: null, valorN: 1000, repassadoN: null, empenhadoN: 0, liquidadoN: 0, pagoN: 0,
    } as const;
    const base = { municipio: "Vale Verde", uf: "MG", cnpjMunicipio: "11222333000181", declaracaoNaoVinculo: false };
    const completo = camposPublicos(e, { ...base, camposPntp: true, execucao: true }, (l) => (l ? "https://x" + l : l));
    const chaves = completo.map((c) => c.chave);
    expect(chaves).toEqual(expect.arrayContaining(["tipo", "origem", "funcao_governo", "valor_repassado", "empenhado", "cnpj_municipio"]));
    expect(completo.find((c) => c.chave === "funcao_governo")?.texto).toBe("10 - Saúde");
    expect(completo.find((c) => c.chave === "municipio_recebedor")?.texto).toBe("Vale Verde/MG");
    expect(valorDaCelula(completo.find((c) => c.chave === "plano_trabalho")!)).toBe("https://x/arquivos/1");
    const enxuto = camposPublicos(e, { ...base, camposPntp: false, execucao: false }).map((c) => c.chave);
    expect(enxuto).not.toContain("tipo");
    expect(enxuto).not.toContain("empenhado");
    expect(enxuto).not.toContain("declaracao_nao_vinculo");
  });
});

describe("cadastro: campos novos", () => {
  const minimo = { exercicio: "2026", vereadorId: "v1", area: "SAUDE", objeto: "Aquisição de ambulância", valor: "100.000,00" };
  it("aceita os campos do PNTP e da IN", () => {
    const r = esquemaEmenda.safeParse({
      ...minimo, tipo: "COLETIVA", origem: "MUNICIPAL", formaRepasse: "FUNDO_A_FUNDO", funcaoGoverno: "10", valorRepassado: "50.000,00",
      dataInicioPrevista: "2026-03-01", dataFimPrevista: "2026-10-31", naturezaJuridica: "OSC", municipioRecebedorCnpj: "11.222.333/0001-81",
    });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.valorRepassado).toBe(50000);
  });
  it("recusa término antes do início, repasse acima do previsto e CNPJ inválido", () => {
    const r = esquemaEmenda.safeParse({ ...minimo, dataInicioPrevista: "2026-10-01", dataFimPrevista: "2026-03-01", valorRepassado: "200.000,00", municipioRecebedorCnpj: "123" });
    expect(r.success).toBe(false);
    if (!r.success) {
      const campos = r.error.issues.map((i) => i.path[0]);
      expect(campos).toContain("municipioRecebedorCnpj");
    }
    const r2 = esquemaEmenda.safeParse({ ...minimo, dataInicioPrevista: "2026-10-01", dataFimPrevista: "2026-03-01" });
    expect(r2.success).toBe(false);
  });
  it("utilitários", () => {
    expect(formatarDocumento("12345678901")).toBe("***.456.789-**");
    expect(formatarDocumento("11222333000181")).toBe("11.222.333/0001-81");
    expect(funcaoDaEmenda({ area: "OUTRA" })).toBe("Não informada");
    expect(municipioRecebedor({ municipioRecebedor: null }, { municipio: "X", uf: "MG", cnpjMunicipio: null })).toEqual({ nome: "X/MG", cnpj: null });
  });
});
