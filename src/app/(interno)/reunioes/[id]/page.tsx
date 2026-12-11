import Link from "next/link";
import { SeloSituacao, COR_SITUACAO_REUNIAO } from "@/components/SeloSituacao";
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
import { excluirReuniao, finalizarAta, reabrirAta, salvarAta, salvarDados } from "../acoes";
import { PautaDaReuniao } from "@/components/reunioes/PautaDaReuniao";
import { ItemPendencia } from "@/components/reunioes/ItemPendencia";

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
    include: { camara: { select: { pautaPelaAta: true } }, partes: { orderBy: { ordem: "asc" }, select: { ordem: true, nome: true, tamanho: true, duracaoSegundos: true } }, criadaPor: { select: { nome: true } } },
  });
  if (!r) notFound();
  const gestor = podeGerenciarReunioes(sessao);
  const presencas = listaJson<Presenca>(r.presencas);
  const votacoes = listaJson<Votacao>(r.votacoes);
  const encaminhamentos = listaJson<Encaminhamento>(r.encaminhamentos);
  const pauta = listaJson<string>(r.pautaProxima);
  const pendencias = listaJson<Pendencia>(r.pendencias);
  const temAudio = r.partes.length > 0;
  const finalizada = r.situacao === "ATA_FINALIZADA";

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
        <SeloSituacao texto={SITUACOES_REUNIAO[r.situacao]} cor={COR_SITUACAO_REUNIAO[r.situacao]} grande />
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
          {r.situacao === "ATA_GERADA" && (
            <div className="space-y-2 border-t border-slate-100 pt-4">
              <p className="text-sm text-slate-600">Ata em revisão: corrija o texto abaixo e salve. Quando estiver aprovada, finalize. Depois de finalizada, ela não pode mais ser alterada.</p>
              <form action={finalizarAta.bind(null, r.id)}>
                <button className="botao">✓ Finalizar ata</button>
              </form>
            </div>
          )}
          {finalizada && (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-emerald-800">
                Ata finalizada
                {r.ataFinalizadaEm && ` em ${r.ataFinalizadaEm.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" })}`}
                {r.ataFinalizadaPor && ` por ${r.ataFinalizadaPor}`}. Baixe o PDF para assinar e publicar.
              </p>
              {sessao.perfil === "ADMIN" && (
                <form action={reabrirAta.bind(null, r.id)}>
                  <button className="text-sm text-slate-600 hover:underline">Reabrir para correção (administrador)</button>
                </form>
              )}
            </div>
          )}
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
            <textarea name="ata" rows={22} defaultValue={r.ata} readOnly={!gestor || finalizada} className="campo font-serif leading-relaxed" />
            <div>
              <label className="rotulo" htmlFor="pautaProxima">Pauta da próxima reunião (um item por linha)</label>
              <textarea id="pautaProxima" name="pautaProxima" rows={Math.max(3, pauta.length + 1)} defaultValue={pauta.join("\n")} readOnly={!gestor || finalizada} className="campo" />
            </div>
            {gestor && !finalizada && <button className="botao-secundario">Salvar ata e pauta</button>}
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
            <div className="cartao lg:col-span-2" id="pendencias">
              <h3 className="mb-1 font-semibold">Pendências</h3>
              {pendencias.length === 0 && <p className="text-sm text-slate-500">Nenhuma pendência.</p>}
              {pendencias.some((p) => !p.concluida) && (
                <>
                  <p className="mt-2 text-xs font-medium uppercase tracking-wide text-slate-500">Em aberto</p>
                  <ul className="divide-y divide-slate-100 text-sm">
                    {pendencias.map((p, i) => (p.concluida ? null : <ItemPendencia key={i} p={p} indice={i} reuniaoId={r.id} podeAlterar={gestor} />))}
                  </ul>
                </>
              )}
              {pendencias.some((p) => p.concluida) && (
                <>
                  <p className="mt-3 text-xs font-medium uppercase tracking-wide text-slate-500">Finalizadas</p>
                  <ul className="divide-y divide-slate-100 text-sm">
                    {pendencias.map((p, i) => (p.concluida ? <ItemPendencia key={i} p={p} indice={i} reuniaoId={r.id} podeAlterar={gestor} /> : null))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </section>
      )}

      <PautaDaReuniao
        reuniaoId={r.id}
        camaraId={sessao.camaraId}
        gestor={gestor}
        sugerirPelaAta={r.camara.pautaPelaAta}
        ata={r.ata ? { votacoes, pautaProxima: pauta } : null}
      />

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
