import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeGerenciarReunioes, podeVerReunioes } from "@/lib/permissoes";
import { ORIGENS_REUNIAO, SITUACOES_REUNIAO, TIPOS_REUNIAO, formatarDuracao, type Pendencia } from "@/lib/reunioes/comum";

export default async function Reunioes() {
  const sessao = await exigirSessao();
  if (!podeVerReunioes(sessao)) redirect("/proposicoes");
  const gestor = podeGerenciarReunioes(sessao);
  const reunioes = await prisma.reuniao.findMany({
    where: { camaraId: sessao.camaraId },
    orderBy: { data: "desc" },
    take: 200,
    select: { id: true, titulo: true, tipo: true, data: true, origem: true, situacao: true, duracaoSegundos: true, pendencias: true, erro: true },
  });
  const abertas = reunioes.flatMap((r) =>
    ((Array.isArray(r.pendencias) ? r.pendencias : []) as unknown as Pendencia[]).filter((p) => !p.concluida).map((p) => ({ ...p, reuniao: r })),
  );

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

      {abertas.length > 0 && (
        <div className="cartao space-y-2">
          <h2 className="font-semibold">Pendências em aberto ({abertas.length})</h2>
          <ul className="space-y-1 text-sm">
            {abertas.slice(0, 10).map((p, i) => (
              <li key={i}>
                • {p.descricao}
                {p.responsavel && <span className="text-slate-600"> · {p.responsavel}</span>}
                {p.prazo && <span className="text-slate-600"> · {p.prazo}</span>}
                <Link href={`/reunioes/${p.reuniao.id}#pendencias`} className="ml-2 text-xs text-marca hover:underline">{p.reuniao.titulo}</Link>
              </li>
            ))}
          </ul>
        </div>
      )}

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
                  {SITUACOES_REUNIAO[r.situacao]}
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
    </div>
  );
}
