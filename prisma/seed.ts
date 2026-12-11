/**
 * Dados de exemplo: uma Câmara fictícia com 11 vereadores e emendas de 2026 e 2027.
 * Rode com: npx prisma db seed
 */
import bcrypt from "bcryptjs";
import { PrismaClient } from "../src/generated/prisma/client";
import type { Area, Gnd, SituacaoEmenda } from "../src/generated/prisma/enums";
import { montarCodigo } from "../src/lib/emendas";

const prisma = new PrismaClient();

/** Gera um CNPJ válido (fictício) a partir de uma base de 12 dígitos. */
function cnpjFicticio(semente: number): string {
  const base = String(10000000 + semente * 7919).slice(0, 8) + "0001";
  const dv = (b: string, pesos: number[]) => {
    const r = b.split("").reduce((s, d, i) => s + Number(d) * pesos[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  const d1 = dv(base, [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  const d2 = dv(base + d1, [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]);
  return `${base}${d1}${d2}`;
}

const VEREADORES: [string, string][] = [
  ["Ana Paula Ferreira", "PSD"],
  ["Carlos Henrique Souza", "MDB"],
  ["Daniela Rocha", "PT"],
  ["Eduardo Lima", "PL"],
  ["Fernanda Alves", "PSDB"],
  ["Gustavo Martins", "UNIÃO"],
  ["Helena Costa", "PSB"],
  ["Igor Mendes", "REPUBLICANOS"],
  ["Juliana Pereira", "PDT"],
  ["Leonardo Ribeiro", "PP"],
  ["Mariana Duarte", "AVANTE"],
];

const REGIOES = ["Centro", "Bairro São José", "Vila Nova", "Zona Rural", "Jardim América", "Santa Luzia"];

interface Modelo {
  area: Area;
  objeto: string;
  orgao: string;
  beneficiario: string;
  gnd: Gnd;
}

const MODELOS: Modelo[] = [
  { area: "SAUDE", objeto: "Aquisição de equipamentos odontológicos para a Unidade Básica de Saúde", orgao: "Secretaria Municipal de Saúde", beneficiario: "Fundo Municipal de Saúde", gnd: "GND4_INVESTIMENTOS" },
  { area: "EDUCACAO", objeto: "Reforma da cobertura e dos banheiros da Escola Municipal", orgao: "Secretaria Municipal de Educação", beneficiario: "Prefeitura Municipal", gnd: "GND4_INVESTIMENTOS" },
  { area: "ASSISTENCIA_SOCIAL", objeto: "Repasse para custeio das oficinas do Centro de Convivência do Idoso", orgao: "Secretaria Municipal de Assistência Social", beneficiario: "Associação Amigos do Idoso", gnd: "GND3_OUTRAS_DESPESAS_CORRENTES" },
  { area: "INFRAESTRUTURA", objeto: "Pavimentação em bloquete de vias urbanas, com drenagem pluvial", orgao: "Secretaria Municipal de Obras", beneficiario: "Prefeitura Municipal", gnd: "GND4_INVESTIMENTOS" },
  { area: "ESPORTE_LAZER", objeto: "Construção de academia ao ar livre e iluminação da praça", orgao: "Secretaria Municipal de Esportes", beneficiario: "Prefeitura Municipal", gnd: "GND4_INVESTIMENTOS" },
  { area: "CULTURA", objeto: "Apoio à realização do festival cultural e aquisição de instrumentos para a banda municipal", orgao: "Secretaria Municipal de Cultura", beneficiario: "Associação Cultural Banda Lira", gnd: "GND3_OUTRAS_DESPESAS_CORRENTES" },
  { area: "AGRICULTURA", objeto: "Aquisição de implementos agrícolas para a associação de pequenos produtores rurais", orgao: "Secretaria Municipal de Agricultura", beneficiario: "Associação dos Produtores Rurais", gnd: "GND4_INVESTIMENTOS" },
  { area: "SAUDE", objeto: "Custeio de exames de média complexidade para a rede municipal de saúde", orgao: "Secretaria Municipal de Saúde", beneficiario: "Fundo Municipal de Saúde", gnd: "GND3_OUTRAS_DESPESAS_CORRENTES" },
];

const REGIMENTO_FICTICIO = `TEXTO FICTÍCIO PARA DEMONSTRAÇÃO. Substitua pelo Regimento Interno real da Câmara.

Art. 100. Proposição é toda matéria sujeita à deliberação ou à apreciação da Câmara: projetos de lei, de resolução e de decreto legislativo, indicações, requerimentos, moções e emendas.

Art. 110. Indicação é a proposição pela qual o Vereador sugere medidas de interesse público aos Poderes competentes. Parágrafo único. A indicação será lida no Expediente e encaminhada independentemente de deliberação do Plenário.

Art. 115. Requerimento é todo pedido verbal ou escrito feito ao Presidente da Câmara ou por seu intermédio. § 1º O pedido de informações ao Prefeito será escrito e dependerá de deliberação do Plenário. § 2º O Prefeito terá o prazo de 30 (trinta) dias para responder.

Art. 120. Moção é a proposição em que se sugere manifestação da Câmara sobre determinado assunto, aplaudindo, hipotecando solidariedade, apoiando, protestando ou repudiando.

Art. 130. É da competência privativa do Prefeito a iniciativa dos projetos de lei que disponham sobre criação de cargos, estrutura e atribuições das Secretarias e órgãos do Executivo e matéria orçamentária.

Art. 160. A sessão ordinária compõe-se de: I - Expediente, destinado à leitura da ata da sessão anterior, à leitura das correspondências e à leitura e encaminhamento de indicações, requerimentos e moções; II - Ordem do Dia, destinada à discussão e votação dos projetos; III - Explicações Pessoais.

Art. 161. A pauta da Ordem do Dia será publicada com antecedência mínima de 48 (quarenta e oito) horas.`;

async function main() {
  // Recomeça do zero (apenas dados de exemplo)
  await prisma.arquivo.deleteMany();
  await prisma.ultimoNumeroProtocolo.deleteMany();
  await prisma.usoIa.deleteMany();
  await prisma.proposicao.deleteMany();
  await prisma.modeloDocumento.deleteMany();
  await prisma.ultimoNumeroEmenda.deleteMany();
  await prisma.documentoReferencia.deleteMany();
  await prisma.historicoEmenda.deleteMany();
  await prisma.emenda.deleteMany();
  await prisma.usuario.deleteMany();
  await prisma.vereador.deleteMany();
  await prisma.rclEmendas.deleteMany();
  await prisma.camara.deleteMany();

  const camara = await prisma.camara.create({
    data: { nome: "Câmara Municipal de Vale Verde", municipio: "Vale Verde", slug: "vale-verde", cnpj: cnpjFicticio(1), cnpjMunicipio: cnpjFicticio(2) },
  });

  const vereadores = [];
  for (const [nome, partido] of VEREADORES) {
    vereadores.push(await prisma.vereador.create({ data: { camaraId: camara.id, nome, partido } }));
  }

  const senhaHash = await bcrypt.hash("camara123", 10);
  const usuarios = [
    { nome: "Administrador", email: "admin@valeverde.mg.leg.br", perfil: "ADMIN" as const },
    { nome: "Secretaria Legislativa", email: "secretaria@valeverde.mg.leg.br", perfil: "SECRETARIA" as const },
    { nome: "Procuradoria", email: "juridico@valeverde.mg.leg.br", perfil: "JURIDICO" as const },
    { nome: vereadores[0].nome, email: "ana.paula@valeverde.mg.leg.br", perfil: "VEREADOR" as const, vereadorId: vereadores[0].id },
    { nome: "Assessor do gabinete 2", email: "assessor.carlos@valeverde.mg.leg.br", perfil: "ASSESSOR" as const, vereadorId: vereadores[1].id },
  ];
  for (const u of usuarios) await prisma.usuario.create({ data: { ...u, camaraId: camara.id, senhaHash } });
  const secretaria = await prisma.usuario.findUniqueOrThrow({ where: { email: "secretaria@valeverde.mg.leg.br" } });

  // Exemplo de modelo próprio da Câmara (opção "Outros" em Modelos de documento)
  await prisma.modeloDocumento.create({
    data: {
      camaraId: camara.id,
      tipo: "OUTRO",
      nome: "Ofício",
      estrutura: `OFÍCIO Nº ___/[ANO]

Vale Verde, [DATA].

A Sua Excelência o(a) Senhor(a)
[NOME E CARGO DO DESTINATÁRIO]

Assunto: [ASSUNTO]

Senhor(a) [CARGO],

[Texto do ofício.]

Atenciosamente,

[NOME DO VEREADOR]
Vereador(a)`,
      instrucoes: "Tratamento formal (Vossa Excelência para Prefeito e Secretários). Um assunto por ofício.",
    },
  });

  // 2026: duas emendas por vereador, em estágios diferentes de execução
  let seq = 0;
  let total2026 = 0;
  for (let i = 0; i < vereadores.length * 2; i++) {
    const v = vereadores[i % vereadores.length];
    const m = MODELOS[i % MODELOS.length];
    const valor = 25000 + ((i * 17389) % 9) * 12500;
    const estagio = i % 5; // 0 aprovada, 1 empenhada, 2 liquidada, 3 paga, 4 incompleta
    const completa = estagio !== 4;
    const empenhado = estagio >= 1 && estagio <= 3 ? valor : 0;
    const liquidado = estagio >= 2 && estagio <= 3 ? valor * (estagio === 2 ? 0.6 : 1) : 0;
    const pago = estagio === 3 ? valor : estagio === 2 ? valor * 0.4 : 0;
    const situacao: SituacaoEmenda = estagio === 3 ? "CONCLUIDA" : empenhado > 0 ? "EM_EXECUCAO" : "APROVADA";
    seq++;
    total2026 += valor;
    const fomento = m.gnd === "GND3_OUTRAS_DESPESAS_CORRENTES";
    // Execução por empenho (PNTP 17.3): um ou dois empenhos que somam o empenhado
    const partes = empenhado > 0 ? (i % 2 === 0 ? [1] : [0.7, 0.3]) : [];
    const empenhos = partes.map((p, k) => ({
      numero: `${300 + seq * 2 + k}/2026`,
      data: new Date(Date.UTC(2026, 3 + (i % 5), 5 + k * 10, 12)),
      credorNome: fomento ? m.beneficiario : k === 0 ? "Comercial Vale Verde Ltda." : "Construtora Serra Azul Ltda.",
      credorDocumento: cnpjFicticio(500 + seq * 2 + k),
      descricao: k === 0 ? m.objeto : "Complemento do objeto da emenda",
      valorEmpenhado: Math.round(empenhado * p * 100) / 100,
      valorLiquidado: liquidado ? Math.round(liquidado * p * 100) / 100 : null,
      valorPago: pago ? Math.round(pago * p * 100) / 100 : null,
      fonte: "Planilha da Prefeitura de 05/11/2026",
      atualizadoEm: new Date("2026-11-05T13:00:00Z"),
    }));

    await prisma.emenda.create({
      data: {
        camaraId: camara.id,
        codigo: montarCodigo(2026, seq),
        exercicio: 2026,
        situacao,
        area: m.area,
        vereadorId: v.id,
        partidoNaEpoca: v.partido,
        numeroLoa: String(100 + seq),
        objeto: `${m.objeto} — ${REGIOES[i % REGIOES.length]}`,
        valor,
        orgaoExecutor: m.orgao,
        localidade: `Vale Verde — ${REGIOES[i % REGIOES.length]}`,
        regiao: REGIOES[i % REGIOES.length],
        cronograma: completa ? "Execução prevista entre março e novembro de 2026" : null,
        instrumentos: completa ? (m.gnd === "GND3_OUTRAS_DESPESAS_CORRENTES" ? "Termo de fomento" : "Execução direta") : null,
        planoTrabalhoUrl: completa ? `https://exemplo.valeverde.mg.gov.br/planos/2026-${seq}.pdf` : null,
        beneficiarioNome: m.beneficiario,
        beneficiarioCnpj: completa ? cnpjFicticio(100 + i) : null,
        dataRecurso: empenhado > 0 ? new Date(Date.UTC(2026, 2 + (i % 6), 10, 12)) : null,
        gestorResponsavel: completa ? `Secretário(a) de ${m.orgao.replace("Secretaria Municipal de ", "")}` : null,
        gnd: m.gnd,
        banco: completa ? "Banco do Brasil" : null,
        agencia: completa ? "1234-5" : null,
        conta: completa ? `${40000 + seq}-X` : null,
        anuenciaSus: m.area === "SAUDE" ? (completa ? "CONCEDIDA" : "PENDENTE") : "NAO_SE_APLICA",
        valorEmpenhado: empenhado || null,
        valorLiquidado: liquidado || null,
        valorPago: pago || null,
        execucaoAtualizadaEm: empenhado > 0 ? new Date("2026-11-05T13:00:00Z") : null,
        execucaoFonte: empenhado > 0 ? "Planilha da Prefeitura de 05/11/2026" : null,
        // IN 05/2025 (complementos) e PNTP 2026
        leiAprovacao: "Lei nº 1.480/2025 (LOA 2026)",
        acaoOrcamentaria: completa ? `2.${String(40 + (i % 9)).padStart(3, "0")} - ${m.orgao.replace("Secretaria Municipal de ", "Ações de ")}` : null,
        processoAdministrativo: completa ? `${200 + seq}/2026` : null,
        naturezaJuridica: completa ? (fomento ? "OSC" : "ADMINISTRACAO_PUBLICA") : null,
        tipo: i % 7 === 6 ? "COLETIVA" : "INDIVIDUAL",
        formaRepasse: fomento ? "TERMO_FOMENTO" : "APLICACAO_DIRETA",
        valorRepassado: pago || null,
        dataInicioPrevista: completa ? new Date(Date.UTC(2026, 2, 1, 12)) : null,
        dataFimPrevista: completa ? new Date(Date.UTC(2026, 10, 30, 12)) : null,
        declaracaoNaoVinculoEm: completa ? new Date("2026-02-10T12:00:00Z") : null,
        declaracaoNaoVinculoPor: completa ? v.nome : null,
        empenhos: { create: empenhos },
        historicos: { create: { usuarioId: secretaria.id, acao: "CRIACAO", alteracoes: {} } },
      },
    });
  }

  // RCL de 2025 para o teto das emendas de 2026 (1,55%): o exemplo usa cerca de 92% do teto
  await prisma.rclEmendas.create({
    data: { camaraId: camara.id, exercicio: 2026, rcl: Math.round(total2026 / 0.0155 / 0.92) },
  });

  // Série histórica (PNTP: 3 anos): 2024 e 2025 com emendas concluídas; 2023 fica sem, para mostrar a declaração
  for (const [ano, qtd] of [[2024, 4], [2025, 5]] as const) {
    for (let i = 0; i < qtd; i++) {
      const v = vereadores[(i * 3 + ano) % vereadores.length];
      const m = MODELOS[(i + ano) % MODELOS.length];
      const valor = 30000 + i * 7500;
      await prisma.emenda.create({
        data: {
          camaraId: camara.id,
          codigo: montarCodigo(ano, i + 1),
          exercicio: ano,
          situacao: "CONCLUIDA",
          area: m.area,
          vereadorId: v.id,
          partidoNaEpoca: v.partido,
          numeroLoa: String(i + 1),
          objeto: `${m.objeto} (${ano})`,
          valor,
          orgaoExecutor: m.orgao,
          beneficiarioNome: m.beneficiario,
          gnd: m.gnd,
          valorEmpenhado: valor,
          valorLiquidado: valor,
          valorPago: valor,
          valorRepassado: valor,
          execucaoAtualizadaEm: new Date(Date.UTC(ano, 11, 20, 12)),
          execucaoFonte: `Importação de anos anteriores (emendas-${ano}.xlsx)`,
          historicos: { create: { usuarioId: secretaria.id, acao: "CRIACAO", alteracoes: { importacao: { de: null, para: `emendas-${ano}.xlsx` } } } },
        },
      });
    }
  }

  // 2027: propostas em discussão na LOA (não aparecem no painel público)
  for (let i = 0; i < 6; i++) {
    const v = vereadores[i];
    const m = MODELOS[(i + 3) % MODELOS.length];
    await prisma.emenda.create({
      data: {
        camaraId: camara.id,
        codigo: montarCodigo(2027, i + 1),
        exercicio: 2027,
        situacao: i < 2 ? "RASCUNHO" : "PROPOSTA",
        area: m.area,
        vereadorId: v.id,
        partidoNaEpoca: v.partido,
        objeto: m.objeto,
        valor: 40000 + i * 5000,
        orgaoExecutor: m.orgao,
        beneficiarioNome: m.beneficiario,
        gnd: m.gnd,
        historicos: { create: { usuarioId: secretaria.id, acao: "CRIACAO", alteracoes: {} } },
      },
    });
  }

  // Base da Câmara: um trecho FICTÍCIO de Regimento, só para demonstração
  await prisma.documentoReferencia.create({
    data: {
      camaraId: camara.id,
      tipo: "REGIMENTO_INTERNO",
      titulo: "Regimento Interno de Vale Verde (trecho fictício de exemplo)",
      conteudo: REGIMENTO_FICTICIO,
    },
  });

  // Proposições de exemplo
  const ano = new Date().getFullYear();
  const exemplos = [
    { tipo: "INDICACAO" as const, autor: 0, numero: 1, ementa: "Indica a substituição das lâmpadas queimadas da Rua das Flores, no Centro.", texto: `INDICAÇÃO Nº 1/${ano}\n\nSenhor Presidente,\n\nA Vereadora que esta subscreve, na forma regimental, INDICA ao Excelentíssimo Senhor Prefeito Municipal que determine ao setor competente a substituição das lâmpadas queimadas da iluminação pública da Rua das Flores, no Centro.\n\nJUSTIFICATIVA\n\nMoradores relatam que a rua está escura há semanas, o que aumenta o risco de acidentes e de furtos.\n\nSala das Sessões.\n\nAna Paula Ferreira\nVereadora` },
    { tipo: "REQUERIMENTO" as const, autor: 1, numero: 1, ementa: "Requer informações sobre o cronograma de reforma da UBS do Bairro São José.", texto: `REQUERIMENTO Nº 1/${ano}\n\nSenhor Presidente,\n\nO Vereador que esta subscreve, na forma regimental, REQUER que seja oficiado ao Senhor Prefeito Municipal solicitando informações sobre o cronograma da reforma da UBS do Bairro São José.\n\nSala das Sessões.\n\nCarlos Henrique Souza\nVereador` },
    { tipo: "MOCAO" as const, autor: 2, numero: 1, ementa: "Moção de aplauso à Escola Municipal Vila Nova pelo resultado na Olimpíada de Matemática.", texto: `MOÇÃO DE APLAUSO Nº 1/${ano}\n\nSenhor Presidente,\n\nA Vereadora que esta subscreve requer que seja consignada nos anais desta Casa Moção de Aplauso à Escola Municipal Vila Nova, pelas medalhas obtidas na Olimpíada Brasileira de Matemática.\n\nSala das Sessões.\n\nDaniela Rocha\nVereadora` },
    { tipo: "INDICACAO" as const, autor: 0, numero: null, ementa: "", texto: "" },
    { tipo: "PROJETO_LEI" as const, autor: 3, numero: null, ementa: "Institui a Semana Municipal de Conscientização sobre o Autismo.", texto: `PROJETO DE LEI Nº ___/${ano}\n\nInstitui a semana municipal de conscientizacao sobre o autismo\n\nA CAMARA MUNICIPAL DE VALE VERDE aprova:\n\nArt 1 - Fica instituida a semana municipal de conscientizaçao sobre o autismo, a ser realizada na primeira semana de abril.\n\nArt. 2 O poder executivo devera realizar campanhas nas escolas.\n\nArt 3 - Esta lei entra em vigor na data de sua publicação.\n\nEduardo Lima\nVereador` },
  ];
  const admin = await prisma.usuario.findUniqueOrThrow({ where: { email: "admin@valeverde.mg.leg.br" } });
  for (const e of exemplos) {
    await prisma.proposicao.create({
      data: {
        camaraId: camara.id,
        tipo: e.tipo,
        ano,
        numero: e.numero,
        situacao: e.numero ? "PROTOCOLADA" : "RASCUNHO",
        protocoladaEm: e.numero ? new Date() : null,
        autorId: vereadores[e.autor].id,
        criadaPorId: admin.id,
        ementa: e.ementa,
        texto: e.texto,
      },
    });
  }

  console.log("Dados de exemplo criados. Painel público: /transparencia/vale-verde");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
