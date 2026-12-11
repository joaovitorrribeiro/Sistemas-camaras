import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeGerenciarReunioes, podeVerReunioes } from "@/lib/permissoes";
import { SeloSituacao, COR_SITUACAO_REUNIAO } from "@/components/SeloSituacao";
import { ItemPendencia } from "@/components/reunioes/ItemPendencia";
import { ORIGENS_REUNIAO, SITUACOES_REUNIAO, TIPOS_REUNIAO, formatarDuracao, type Pendencia } from "@/lib/reunioes/comum";

export default async function Reunioes({ searchParams }: PageProps<"/reunioes">) {
  const sessao = await exigirSessao();
  const { aba: abaBruta } = await searchParams;
  const aba = abaBruta === "abertas" || abaBruta === "finalizadas" ? abaBruta : "reunioes";
  if (!podeVerReunioes(sessao)) redirect("/proposicoes");
  const gestor = podeGerenciarReunioes(sessao);
  const reunioes = await prisma.reuniao.findMany({
    where: { camaraId: sessao.camaraId },
    orderBy: { data: "desc" },
    take: 200,
    select: { id: true, titulo: true, tipo: true, data: true, origem: true, situacao: true, duracaoSegundos: true, pendencias: true, erro: true },
  });
  const todas = reunioes.flatMap((r) =>
    ((Array.isArray(r.pendencias) ? r.pendencias : []) as unknown as Pendencia[]).map((p, indice) => ({ p, indice, reuniao: r })),
  );
  const abertas = todas.filter((x) => !x.p.concluida);
  // Finalizadas: as mais recentes primeiro
  const finalizadas = todas.filter((x) => x.p.concluida).sort((a, b) => (b.p.concluidaEm ?? "").localeCompare(a.p.concluidaEm ?? ""));
  const abas = [
    { chave: "reunioes", rotulo: `Reuniões (${reunioes.length})` },
    { chave: "abertas", rotulo: `Pendências em aberto (${abertas.length})` },
    { chave: "finalizadas", rotulo: `Pendências finalizadas (${finalizadas.length})` },
  ];
  const listaPendencias = aba === "abertas" ? abertas : finalizadas;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Reuniões e atas</h1>
          <p className="text-sm text-slate-600">Grave a reunião e a IA escreve a ata no modelo da Câmara, com presenças, votações, pauta da próxima e pendências.</p>
        </div>
        {gestor && (
          <div className="flex flex-wrap gap-2">
            <Link href="/reunioes/gravar" className="botao">🎙️ Gravar agora</Link>
            <Link href="/reunioes/nova" className="botao-secundario">Enviar arquivo ou reunião online</Link>
          </div>
        )}
      </div>

      <nav className="flex flex-wrap gap-1 border-b border-slate-200">
        {abas.map((x) => (
          <Link
            key={x.chave}
            href={x.chave === "reunioes" ? "/reunioes" : `/reunioes?aba=${x.chave}`}
            className={`-mb-px rounded-t-md border px-4 py-2 text-sm font-medium transition-colors ${
              aba === x.chave ? "border-slate-200 border-b-white bg-white text-marca" : "border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {x.rotulo}
          </Link>
        ))}
      </nav>

      {aba !== "reunioes" && (
        <div className="cartao">
          <ul className="divide-y divide-slate-100 text-sm">
            {listaPendencias.map(({ p, indice, reuniao }) => (
              <ItemPendencia
                key={`${reuniao.id}-${indice}`}
                p={p}
                indice={indice}
                reuniaoId={reuniao.id}
                podeAlterar={gestor}
                extra={
                  <Link href={`/reunioes/${reuniao.id}#pendencias`} className="block text-xs text-marca hover:underline">
                    {reuniao.titulo} · {reuniao.data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}
                  </Link>
                }
              />
            ))}
            {listaPendencias.length === 0 && (
              <li className="py-6 text-center text-slate-500">{aba === "abertas" ? "Nenhuma pendência em aberto." : "Nenhuma pendência finalizada ainda."}</li>
            )}
          </ul>
        </div>
      )}

      {aba === "reunioes" && (
      <div className="cartao overflow-x-auto p-0">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Reunião</th>
              <th className="px-4 py-3 font-medium">Data</th>
              <th className="px-4 py-3 font-medium">Como foi gravada</th>
              <th className="px-4 py-3 font-medium">Duração</th>
              <th className="px-4 py-3 font-medium">Situação</th>
            </tr>
          </thead>
          <tbody>
            {reunioes.map((r) => (
              <tr key={r.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link href={`/reunioes/${r.id}`} className="font-medium text-marca hover:underline">{r.titulo}</Link>
                  <span className="block text-xs text-slate-500">{TIPOS_REUNIAO[r.tipo]}</span>
                </td>
                <td className="px-4 py-3 whitespace-nowrap">{r.data.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}</td>
                <td className="px-4 py-3">{ORIGENS_REUNIAO[r.origem]}</td>
                <td className="px-4 py-3 tabular-nums">{r.duracaoSegundos ? formatarDuracao(r.duracaoSegundos) : "—"}</td>
                <td className="px-4 py-3">
                  <SeloSituacao texto={SITUACOES_REUNIAO[r.situacao]} cor={COR_SITUACAO_REUNIAO[r.situacao]} />
                  {r.erro && <span className="block text-xs text-amber-700">⚠️ {r.erro.slice(0, 80)}</span>}
                </td>
              </tr>
            ))}
            {reunioes.length === 0 && (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Nenhuma reunião ainda. Comece por “Gravar agora” no celular, durante a reunião.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      )}
    </div>
  );
}
