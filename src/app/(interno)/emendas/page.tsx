import { BotaoVer } from "@/components/BotaoVer";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { verificarConformidade, resumirConformidade } from "@/lib/conformidade";
import { num, paraConformidade } from "@/lib/emendas";
import { AREAS, SITUACOES, formatarReais } from "@/lib/rotulos";
import { podeCriarEmenda, gerenciaTudo, podeMudarSituacao } from "@/lib/permissoes";
import { SeloConformidade } from "@/components/SeloConformidade";

export default async function Painel({ searchParams }: PageProps<"/emendas">) {
  const sessao = await exigirSessao();
  const { exercicio: exParam } = await searchParams;

  const exercicios = await prisma.emenda.findMany({
    where: { camaraId: sessao.camaraId },
    distinct: ["exercicio"],
    select: { exercicio: true },
    orderBy: { exercicio: "desc" },
  });
  const exercicio = Number(exParam) || exercicios[0]?.exercicio || new Date().getFullYear();

  // Gabinete vê só as próprias emendas; secretaria, admin e jurídico veem todas
  const filtroGabinete =
    gerenciaTudo(sessao) || sessao.perfil === "JURIDICO" ? {} : { vereadorId: sessao.vereadorId ?? "-" };

  const emendas = await prisma.emenda.findMany({
    where: { camaraId: sessao.camaraId, exercicio, ...filtroGabinete },
    include: { vereador: true },
    orderBy: { codigo: "asc" },
  });

  const linhas = emendas.map((e) => ({
    e,
    resumo: resumirConformidade(verificarConformidade(paraConformidade(e))),
  }));
  const total = emendas.reduce((s, e) => s + (num(e.valor) ?? 0), 0);
  const conformes = linhas.filter((l) => l.resumo.pendentes.length === 0).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Emendas {exercicio}</h1>
          <p className="text-sm text-slate-600">
            {emendas.length} emendas · {formatarReais(total)} · {conformes} com todos os itens da IN 05/2025
          </p>
        </div>
        <div className="flex items-center gap-3">
          {exercicios.length > 1 && (
            <form className="flex items-center gap-2 text-sm">
              <select name="exercicio" defaultValue={exercicio} className="campo w-auto">
                {exercicios.map((x) => (
                  <option key={x.exercicio} value={x.exercicio}>{x.exercicio}</option>
                ))}
              </select>
              <BotaoVer />
            </form>
          )}
          {podeMudarSituacao(sessao) && (
            <Link href="/emendas/importar" className="botao-secundario">Importar execução</Link>
          )}
          {podeCriarEmenda(sessao) && (
            <Link href="/emendas/nova" className="botao">Nova emenda</Link>
          )}
        </div>
      </div>

      <div className="cartao overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Código</th>
              <th className="px-4 py-3 font-medium">Autor</th>
              <th className="px-4 py-3 font-medium">Objeto</th>
              <th className="px-4 py-3 font-medium">Área</th>
              <th className="px-4 py-3 text-right font-medium">Valor</th>
              <th className="px-4 py-3 font-medium">Situação</th>
              <th className="px-4 py-3 font-medium">IN 05/2025</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(({ e, resumo }) => (
              <tr key={e.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs">
                  <Link href={`/emendas/${e.id}`} className="text-marca hover:underline">{e.codigo}</Link>
                </td>
                <td className="px-4 py-3">{e.vereador.nome}</td>
                <td className="max-w-xs truncate px-4 py-3" title={e.objeto}>{e.objeto}</td>
                <td className="px-4 py-3">{AREAS[e.area]}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatarReais(num(e.valor))}</td>
                <td className="px-4 py-3">{SITUACOES[e.situacao]}</td>
                <td className="px-4 py-3"><SeloConformidade resumo={resumo} /></td>
              </tr>
            ))}
            {linhas.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                  Nenhuma emenda cadastrada em {exercicio}.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
