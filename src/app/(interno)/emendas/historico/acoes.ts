"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeMudarSituacao } from "@/lib/permissoes";
import { lerPlanilha } from "@/lib/ler-planilha";
import { casarAutor, interpretarHistorico, normalizar, type LinhaHistorico } from "@/lib/historico-emendas";
import { maiorSequencial, montarCodigo } from "@/lib/emendas";

export interface LinhaPreviaHistorico extends LinhaHistorico {
  autorNoSistema: boolean;
}

export interface ResultadoHistorico {
  erro?: string;
  linhas?: LinhaPreviaHistorico[];
  gravadas?: number;
  novosVereadores?: number;
}

/**
 * Passo 1 (confirmar ausente): lê a planilha e mostra o que vai entrar.
 * Passo 2 (confirmar=1): lê de novo o mesmo arquivo e grava as linhas sem problema.
 */
export async function importarHistorico(form: FormData): Promise<ResultadoHistorico> {
  const sessao = await exigirSessao();
  if (!podeMudarSituacao(sessao)) return { erro: "Só a secretaria importa emendas." };
  const arquivo = form.get("arquivo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: "Escolha a planilha." };
  if (arquivo.size > 5 * 1024 * 1024) return { erro: "A planilha passa de 5 MB." };

  let celulas;
  try {
    celulas = await lerPlanilha(arquivo);
  } catch (e) {
    return { erro: e instanceof Error && e.message.startsWith("Envie") ? e.message : "Não consegui ler a planilha. Confira se é .xlsx ou .csv." };
  }
  const lida = interpretarHistorico(celulas, new Date().getFullYear());
  if (lida.erro) return { erro: lida.erro };
  if (lida.linhas.length === 0) return { erro: "A planilha não tem linhas com dados." };

  const vereadores = await prisma.vereador.findMany({ where: { camaraId: sessao.camaraId }, select: { id: true, nome: true, partido: true } });
  const partidoDe = new Map(vereadores.map((v) => [v.id, v.partido]));
  const existentes = await prisma.emenda.findMany({
    where: { camaraId: sessao.camaraId, exercicio: { in: [...new Set(lida.linhas.map((l) => l.exercicio))] } },
    select: { exercicio: true, numeroLoa: true, codigo: true },
  });
  const jaTem = new Set(existentes.filter((e) => e.numeroLoa).map((e) => `${e.exercicio}|${normalizar(e.numeroLoa!)}`));
  const naPlanilha = new Set<string>();
  const linhas: LinhaPreviaHistorico[] = lida.linhas.map((l) => {
    const item = { ...l, autorNoSistema: !!casarAutor(l.autor, vereadores) };
    if (item.erro || !l.numeroLoa) return item;
    const k = `${l.exercicio}|${normalizar(l.numeroLoa)}`;
    if (jaTem.has(k)) return { ...item, erro: `A emenda nº ${l.numeroLoa} de ${l.exercicio} já está no sistema.` };
    if (naPlanilha.has(k)) return { ...item, erro: "Emenda repetida na planilha." };
    naPlanilha.add(k);
    return item;
  });

  if (form.get("confirmar") !== "1") return { linhas };

  const validas = linhas.filter((l) => !l.erro);
  if (validas.length === 0) return { erro: "Nenhuma linha pronta para gravar.", linhas };

  let novosVereadores = 0;
  const agora = new Date();
  await prisma.$transaction(async (tx) => {
    const lista: { id: string; nome: string }[] = [...vereadores];
    const sequencial = new Map<number, number>();
    for (const l of validas) {
      let vereadorId = casarAutor(l.autor, lista);
      if (!vereadorId) {
        // Autor de mandato anterior: entra como vereador inativo (não aparece nos cadastros novos)
        const v = await tx.vereador.create({ data: { camaraId: sessao.camaraId, nome: l.autor, partido: l.partido ?? "—", ativo: false } });
        lista.push({ id: v.id, nome: v.nome });
        vereadorId = v.id;
        novosVereadores++;
      }
      if (!sequencial.has(l.exercicio)) {
        const codigos = existentes.filter((e) => e.exercicio === l.exercicio).map((e) => e.codigo);
        sequencial.set(l.exercicio, maiorSequencial(codigos) ?? 0);
      }
      const n = sequencial.get(l.exercicio)! + 1;
      sequencial.set(l.exercicio, n);
      const temExecucao = l.empenhado != null || l.liquidado != null || l.pago != null;
      await tx.emenda.create({
        data: {
          camaraId: sessao.camaraId,
          codigo: montarCodigo(l.exercicio, n),
          exercicio: l.exercicio,
          situacao: l.situacao,
          area: l.area,
          tipo: l.tipo,
          vereadorId,
          partidoNaEpoca: l.partido ?? partidoDe.get(vereadorId) ?? "—",
          numeroLoa: l.numeroLoa,
          objeto: l.objeto,
          valor: l.valor,
          beneficiarioNome: l.beneficiario,
          valorEmpenhado: l.empenhado,
          valorLiquidado: l.liquidado,
          valorPago: l.pago,
          execucaoAtualizadaEm: temExecucao ? agora : null,
          execucaoFonte: temExecucao ? `Importação de anos anteriores (${arquivo.name})` : null,
          historicos: {
            create: { usuarioId: sessao.usuarioId, acao: "CRIACAO", alteracoes: { importacao: { de: null, para: arquivo.name } } },
          },
        },
      });
    }
  });
  revalidatePath("/emendas");
  return { gravadas: validas.length, novosVereadores };
}
