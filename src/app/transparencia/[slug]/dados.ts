import { prisma } from "@/lib/db";
import { num } from "@/lib/emendas";
import { SITUACOES_PUBLICAS } from "@/lib/rotulos";

/** Busca a Câmara pelo slug e as emendas públicas de um exercício. */
export async function carregarTransparencia(slug: string, exercicioPedido?: string) {
  const camara = await prisma.camara.findUnique({ where: { slug } });
  if (!camara) return null;

  const filtroPublico = { camaraId: camara.id, situacao: { in: SITUACOES_PUBLICAS } };
  const exercicios = (
    await prisma.emenda.findMany({
      where: filtroPublico,
      distinct: ["exercicio"],
      select: { exercicio: true },
      orderBy: { exercicio: "desc" },
    })
  ).map((x) => x.exercicio);

  const exercicio = exercicios.includes(Number(exercicioPedido)) ? Number(exercicioPedido) : exercicios[0];
  const emendas = exercicio
    ? await prisma.emenda.findMany({
        where: { ...filtroPublico, exercicio },
        include: { vereador: true },
        orderBy: { codigo: "asc" },
      })
    : [];

  const ultimaAtualizacao = emendas.reduce<Date | null>(
    (max, e) => (!max || e.atualizadaEm > max ? e.atualizadaEm : max),
    null,
  );

  return {
    camara,
    exercicios,
    exercicio,
    ultimaAtualizacao,
    emendas: emendas.map((e) => ({
      ...e,
      valorN: num(e.valor) ?? 0,
      empenhadoN: num(e.valorEmpenhado) ?? 0,
      liquidadoN: num(e.valorLiquidado) ?? 0,
      pagoN: num(e.valorPago) ?? 0,
    })),
  };
}
