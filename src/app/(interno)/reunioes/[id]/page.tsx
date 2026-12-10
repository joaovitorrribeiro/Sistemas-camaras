import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeGerenciarReunioes, podeVerReunioes } from "@/lib/permissoes";
import { BotaoProcessar } from "@/components/reunioes/BotaoProcessar";
import {
  ORIGENS_REUNIAO,
  ROTULO_PRESENCA,
  SITUACOES_REUNIAO,
  TIPOS_REUNIAO,
  formatarDuracao,
  type Encaminhamento,
  type Pendencia,
  type Presenca,
  type Votacao,
} from "@/lib/reunioes/comum";
import { alternarPendencia, excluirReuniao, salvarAta, salvarDados } from "../acoes";

function listaJson<T>(v: unknown): T[] {
  return (Array.isArray(v) ? v : []) as T[];
}

function paraCampoData(d: Date) {
  const local = new Date(d.getTime() - 3 * 60 * 60 * 1000); // horário de Brasília
  return local.toISOString().slice(0, 16);
}

export default async function Reuniao({ params }: PageProps<"/reunioes/[id]">) {
  const sessao = await exigirSessao();
  if (!podeVerReunioes(sessao)) redirect("/proposicoes");
  const { id } = await params;
  const r = await prisma.reuniao.findFirst({
    where: { id, camaraId: sessao.camaraId },
    include: { partes: { orderBy: { ordem: "asc" }, select: { ordem: true, nome: true, tamanho: true, duracaoSegundos: true } }, criadaPor: { select: { nome: true } } },
  });
  if (!r) notFound();
  const gestor = podeGerenciarReunioes(sessao);
  const presencas = listaJson<Presenca>(r.presencas);
  const votacoes = listaJson<Votacao>(r.votacoes);
  const encaminhamentos = listaJson<Encaminhamento>(r.encaminhamentos);
  const pauta = listaJson<string>(r.pautaProxima);
  const pendencias = listaJson<Pendencia>(r.pendencias);
  const temAudio = r.partes.length > 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/reunioes" className="text-sm text-marca hover:underline">← Reuniões</Link>
          <h1 className="mt-1 text-2xl font-semibold">{r.titulo}</h1>
          <p className="text-sm text-slate-600">
            {TIPOS_REUNIAO[r.tipo]} · {r.data.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "long", timeStyle: "short" })} ·{" "}
            {ORIGENS_REUNIAO[r.origem]}
            {r.duracaoSegundos > 0 && ` · ${formatarDuracao(r.duracaoSegundos)}`} · por {r.criadaPor.nome}
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">{SITUACOES_REUNIAO[r.situacao]}</span>
      </div>

      {r.transcricao?.startsWith("[Transcrição de exemplo") && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
          Transcrição de exemplo: o serviço de transcrição (ou a integração) está em modo simulação, então o texto não veio do áudio. Para usar de verdade, configure em Base da Câmara.
        </p>
      )}
      {r.erro && <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">⚠️ {r.erro}</p>}

      {/* Passo a passo */}
      {gestor && (
        <section className="cartao space-y-4">
          <h2 className="font-semibold">Próximo passo</h2>
          {r.situacao === "RECEBENDO" && (
            <p className="text-sm text-slate-600">O áudio ainda está chegando do aparelho que gravou. Se a gravação já acabou, abra a tela de gravação nesse aparelho com internet para concluir o envio.{temAudio && " Ou transcreva já o que chegou:"}</p>
          )}
          {r.situacao === "AGUARDANDO_ROBO" && (
            <>
              <p className="text-sm text-slate-600">O robô foi chamado para <a href={r.linkReuniao ?? "#"} target="_blank" rel="noreferrer" className="text-marca hover:underline">{r.linkReuniao}</a>. Quando a reunião acabar, a transcrição fica pronta em alguns minutos.</p>
              <BotaoProcessar reuniaoId={r.id} acao="robo" />
            </>
          )}
          {temAudio && ["RECEBENDO", "AGUARDANDO_TRANSCRICAO"].includes(r.situacao) && <BotaoProcessar reuniaoId={r.id} acao="transcrever" />}
          {(r.situacao === "TRANSCRITA" || r.situacao === "ATA_GERADA") && (
            <div className="flex flex-wrap items-start gap-4">
              <BotaoProcessar reuniaoId={r.id} acao="ata" rotulo={r.ata ? "✨ Gerar a ata de novo" : undefined} secundario={!!r.ata} />
              {temAudio && <BotaoProcessar reuniaoId={r.id} acao="transcrever" rotulo="Transcrever de novo" secundario />}
            </div>
          )}
          {r.situacao === "ATA_GERADA" && <p className="text-sm text-slate-600">Revise a ata abaixo, salve e baixe o PDF para assinar (pode usar a assinatura Gov.br manual).</p>}
        </section>
      )}

      {r.ata && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">Ata</h2>
            <a href={`/reunioes/${r.id}/ata.pdf`} target="_blank" className="botao-secundario">Baixar PDF</a>
          </div>
          {r.ataDemonstracao && (
            <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-800">
              Ata de demonstração: a IA está sem chave (ANTHROPIC_API_KEY), então este texto mostra o formato do resultado e não veio da gravação.
            </p>
          )}
          <form action={salvarAta.bind(null, r.id)} className="cartao space-y-3">
            <textarea name="ata" rows={22} defaultValue={r.ata} readOnly={!gestor} className="campo font-serif leading-relaxed" />
            <div>
              <label className="rotulo" htmlFor="pautaProxima">Pauta da próxima reunião (um item por linha)</label>
              <textarea id="pautaProxima" name="pautaProxima" rows={Math.max(3, pauta.length + 1)} defaultValue={pauta.join("\n")} readOnly={!gestor} className="campo" />
            </div>
            {gestor && <button className="botao-secundario">Salvar ata e pauta</button>}
          </form>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="cartao">
              <h3 className="mb-2 font-semibold">Presenças</h3>
              <ul className="space-y-1 text-sm">
                {presencas.map((p, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span>{p.nome}</span>
                    <span className={p.situacao === "presente" ? "text-emerald-700" : "text-amber-700"}>{ROTULO_PRESENCA[p.situacao] ?? p.situacao}</span>
                  </li>
                ))}
                {presencas.length === 0 && <li className="text-slate-500">A transcrição não mostra a chamada.</li>}
              </ul>
            </div>
            <div className="cartao">
              <h3 className="mb-2 font-semibold">Votações</h3>
              <ul className="space-y-2 text-sm">
                {votacoes.map((v, i) => (
                  <li key={i}>
                    <span className="font-medium">{v.materia}</span>
                    <span className="block text-slate-600">{v.resultado}{v.votos && ` · ${v.votos}`}</span>
                  </li>
                ))}
                {votacoes.length === 0 && <li className="text-slate-500">Nenhuma votação identificada.</li>}
              </ul>
            </div>
            <div className="cartao">
              <h3 className="mb-2 font-semibold">Encaminhamentos</h3>
              <ul className="space-y-1 text-sm">
                {encaminhamentos.map((e, i) => (
                  <li key={i}>• {e.descricao}{e.responsavel && <span className="text-slate-600"> · {e.responsavel}</span>}</li>
                ))}
                {encaminhamentos.length === 0 && <li className="text-slate-500">Nenhum encaminhamento.</li>}
              </ul>
            </div>
            <div className="cartao" id="pendencias">
              <h3 className="mb-2 font-semibold">Pendências</h3>
              <ul className="space-y-1 text-sm">
                {pendencias.map((p, i) => (
                  <li key={i} className="flex items-start gap-2">
                    {gestor ? (
                      <form action={alternarPendencia.bind(null, r.id, i)}>
                        <button title={p.concluida ? "Reabrir" : "Marcar como feita"} className="mt-0.5 h-4 w-4 rounded border border-slate-400 text-xs leading-3 hover:border-marca">
                          {p.concluida ? "✓" : ""}
                        </button>
                      </form>
                    ) : (
                      <span>{p.concluida ? "✓" : "•"}</span>
                    )}
                    <span className={p.concluida ? "text-slate-400 line-through" : ""}>
                      {p.descricao}
                      {p.responsavel && <span className="text-slate-600"> · {p.responsavel}</span>}
                      {p.prazo && <span className="text-slate-600"> · {p.prazo}</span>}
                    </span>
                  </li>
                ))}
                {pendencias.length === 0 && <li className="text-slate-500">Nenhuma pendência.</li>}
              </ul>
            </div>
          </div>
        </section>
      )}

      {r.transcricao && (
        <details className="cartao">
          <summary className="cursor-pointer font-semibold">Transcrição ({r.transcricao.length.toLocaleString("pt-BR")} caracteres)</summary>
          <pre className="mt-3 max-h-[32rem] overflow-y-auto whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-700">{r.transcricao}</pre>
        </details>
      )}

      {temAudio && (
        <details className="cartao">
          <summary className="cursor-pointer font-semibold">Áudio ({r.partes.length} parte{r.partes.length > 1 ? "s" : ""})</summary>
          <ul className="mt-3 space-y-3">
            {r.partes.map((p) => (
              <li key={p.ordem} className="space-y-1 text-sm">
                <span className="text-slate-600">
                  Parte {p.ordem} · {(p.tamanho / 1024 / 1024).toFixed(1)} MB{p.duracaoSegundos ? ` · ${formatarDuracao(p.duracaoSegundos)}` : ""}
                </span>
                <audio controls preload="none" src={`/reunioes/${r.id}/audio/${p.ordem}`} className="w-full" />
              </li>
            ))}
          </ul>
        </details>
      )}

      {gestor && (
        <details className="cartao">
          <summary className="cursor-pointer font-semibold">Dados da reunião</summary>
          <form action={salvarDados.bind(null, r.id)} className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="sm:col-span-3">
              <label className="rotulo" htmlFor="titulo">Título</label>
              <input id="titulo" name="titulo" defaultValue={r.titulo} className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="tipo">Tipo</label>
              <select id="tipo" name="tipo" defaultValue={r.tipo} className="campo">
                {Object.entries(TIPOS_REUNIAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="rotulo" htmlFor="data">Data e hora (Brasília)</label>
              <input id="data" name="data" type="datetime-local" defaultValue={paraCampoData(r.data)} className="campo" />
            </div>
            <div className="flex items-end">
              <button className="botao-secundario">Salvar dados</button>
            </div>
          </form>
          <form action={excluirReuniao.bind(null, r.id)} className="mt-4 border-t border-slate-100 pt-4">
            <button className="text-sm text-red-700 hover:underline">Excluir esta reunião (áudio, transcrição e ata)</button>
          </form>
        </details>
      )}
    </div>
  );
}
