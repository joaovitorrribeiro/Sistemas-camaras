import { BotaoVer } from "@/components/BotaoVer";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { verificarConformidade, resumirConformidade } from "@/lib/conformidade";
import { num, paraConformidade } from "@/lib/emendas";
import { AREAS, SITUACOES, formatarReais } from "@/lib/rotulos";
import { podeCriarEmenda, gerenciaTudo, podeMudarSituacao } from "@/lib/permissoes";
import { SeloConformidade } from "@/components/SeloConformidade";
import { avaliarTeto, prazoRelatorioPendente } from "@/lib/alertas-emendas";
import { formatarData } from "@/lib/rotulos";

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

  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });
  const linhas = emendas.map((e) => ({
    e,
    resumo: resumirConformidade(verificarConformidade(paraConformidade(e, camara))),
  }));

  // Teto da RCL e mínimo da saúde: conta todas as emendas da Câmara no exercício, não só as do gabinete
  let teto: ReturnType<typeof avaliarTeto> | null = null;
  let rclInformada = false;
  if (camara.alertaTetoEmendas) {
    const [rcl, todas] = await Promise.all([
      prisma.rclEmendas.findUnique({ where: { camaraId_exercicio: { camaraId: sessao.camaraId, exercicio } } }),
      prisma.emenda.findMany({ where: { camaraId: sessao.camaraId, exercicio }, select: { valor: true, area: true, funcaoGoverno: true, situacao: true } }),
    ]);
    rclInformada = !!rcl;
    teto = avaliarTeto(
      todas.map((t) => ({ ...t, valor: num(t.valor) ?? 0 })),
      { rcl: num(rcl?.rcl), percentualTeto: num(camara.percentualTetoEmendas) ?? 1.55, percentualSaude: camara.percentualSaudeEmendas },
    );
  }
  const prazos = camara.alertaRelatorioGestao
    ? emendas
        .map((e) => ({ e, p: prazoRelatorioPendente(e) }))
        .filter((x): x is { e: (typeof emendas)[number]; p: NonNullable<ReturnType<typeof prazoRelatorioPendente>> } => !!x.p)
    : [];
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
            <>
              <Link href="/emendas/historico" className="botao-secundario">Anos anteriores</Link>
              <Link href="/emendas/importar" className="botao-secundario">Importar execução</Link>
            </>
          )}
          {podeCriarEmenda(sessao) && (
            <Link href="/emendas/nova" className="botao">Nova emenda</Link>
          )}
        </div>
      </div>

      {teto && (teto.passou || teto.saudeAbaixo || (!rclInformada && gerenciaTudo(sessao))) && (
        <div className="cartao space-y-1 border-amber-300 bg-amber-50 text-sm text-amber-900">
          {teto.passou && teto.teto != null && (
            <p>
              ⚠️ As emendas de {exercicio} somam {formatarReais(teto.total)}, acima do teto de {formatarReais(teto.teto)}
              {" "}({num(camara.percentualTetoEmendas)?.toLocaleString("pt-BR")}% da RCL). Usado: {teto.percentualUsado?.toLocaleString("pt-BR")}%.
            </p>
          )}
          {teto.saudeAbaixo && (
            <p>
              ⚠️ Saúde tem {teto.percentualSaude.toLocaleString("pt-BR")}% do valor das emendas de {exercicio}; o mínimo configurado é {camara.percentualSaudeEmendas}%.
            </p>
          )}
          {!rclInformada && gerenciaTudo(sessao) && (
            <p>
              Informe a Receita Corrente Líquida de {exercicio - 1} em <Link href="/configuracoes#emendas" className="underline">Base da Câmara</Link> para o sistema avisar quando o teto for passado.
            </p>
          )}
        </div>
      )}

      {prazos.length > 0 && (
        <div className="cartao space-y-1 text-sm">
          <p className="font-medium">Relatório de gestão (até 30/06 do ano seguinte ao recurso)</p>
          <ul className="space-y-0.5">
            {prazos.map(({ e, p }) => (
              <li key={e.id} className={p.vencido ? "text-red-700" : "text-amber-800"}>
                <Link href={`/emendas/${e.id}`} className="font-mono text-xs underline">{e.codigo}</Link>{" "}
                {p.vencido ? `venceu em ${formatarData(p.prazo)}` : `vence em ${formatarData(p.prazo)} (${p.dias} dias)`}
              </li>
            ))}
          </ul>
        </div>
      )}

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
