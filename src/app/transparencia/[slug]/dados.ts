import { prisma } from "@/lib/db";
import { num } from "@/lib/emendas";
import { SITUACOES_PUBLICAS, TIPOS_EMENDA } from "@/lib/rotulos";
import { exercicioEscolhido, exerciciosDoPainel, type FiltrosPainel } from "@/lib/transparencia";
import type { Prisma } from "@/generated/prisma/client";

/** Busca a Câmara pelo slug e as emendas públicas de um exercício, com os filtros do PNTP (autor, tipo e objeto). */
export async function carregarTransparencia(slug: string, exercicioPedido?: string, filtros: FiltrosPainel = {}) {
  const camara = await prisma.camara.findUnique({ where: { slug } });
  if (!camara) return null;

  const filtroPublico = { camaraId: camara.id, situacao: { in: SITUACOES_PUBLICAS } };
  const comEmendas = (
    await prisma.emenda.findMany({
      where: filtroPublico,
      distinct: ["exercicio"],
      select: { exercicio: true },
      orderBy: { exercicio: "desc" },
    })
  ).map((x) => x.exercicio);

  const anoAtual = new Date().getFullYear();
  const exercicios = camara.portalDeclaracao ? exerciciosDoPainel(comEmendas, anoAtual, camara.portalAnosHistorico) : comEmendas;
  const exercicio = exercicioEscolhido(exercicioPedido, exercicios, comEmendas);

  // Filtros só valem quando a Câmara os liga
  const f = camara.portalFiltros ? filtros : {};
  const where: Prisma.EmendaWhereInput = { ...filtroPublico, exercicio: exercicio ?? -1 };
  if (f.autor) where.vereadorId = f.autor;
  if (f.tipo && f.tipo in TIPOS_EMENDA) where.tipo = f.tipo as keyof typeof TIPOS_EMENDA;
  if (f.objeto) where.objeto = { contains: f.objeto, mode: "insensitive" };

  const [emendas, totalExercicio, autores] = await Promise.all([
    exercicio
      ? prisma.emenda.findMany({
          where,
          include: { vereador: true, empenhos: { orderBy: [{ data: "asc" }, { numero: "asc" }] } },
          orderBy: { codigo: "asc" },
        })
      : Promise.resolve([]),
    exercicio ? prisma.emenda.count({ where: { ...filtroPublico, exercicio } }) : Promise.resolve(0),
    exercicio
      ? prisma.vereador.findMany({
          where: { camaraId: camara.id, emendas: { some: { ...filtroPublico, exercicio } } },
          select: { id: true, nome: true },
          orderBy: { nome: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const ultimaAtualizacao = emendas.reduce<Date | null>(
    (max, e) => (!max || e.atualizadaEm > max ? e.atualizadaEm : max),
    null,
  );

  return {
    camara,
    exercicios,
    exercicio,
    filtros: f,
    autores,
    totalExercicio,
    ultimaAtualizacao,
    emendas: emendas.map((e) => ({
      ...e,
      valorN: num(e.valor) ?? 0,
      empenhadoN: num(e.valorEmpenhado) ?? 0,
      liquidadoN: num(e.valorLiquidado) ?? 0,
      pagoN: num(e.valorPago) ?? 0,
      repassadoN: num(e.valorRepassado),
    })),
  };
}

export type DadosTransparencia = NonNullable<Awaited<ReturnType<typeof carregarTransparencia>>>;
export type EmendaPublicaDados = DadosTransparencia["emendas"][number];

/** Uma emenda pública pelo código, com tudo o que a página de detalhe mostra. */
export async function carregarEmendaPublica(slug: string, codigo: string) {
  const camara = await prisma.camara.findUnique({ where: { slug } });
  if (!camara || !camara.portalDetalhe) return null;
  const e = await prisma.emenda.findFirst({
    where: { camaraId: camara.id, codigo: codigo.toUpperCase(), situacao: { in: SITUACOES_PUBLICAS } },
    include: {
      vereador: true,
      empenhos: { orderBy: [{ data: "asc" }, { numero: "asc" }] },
      historicos: { where: { acao: { in: ["CRIACAO", "SITUACAO", "EXECUCAO"] } }, orderBy: { criadoEm: "asc" }, select: { acao: true, alteracoes: true, criadoEm: true } },
    },
  });
  if (!e) return null;
  return { camara, emenda: e };
}
