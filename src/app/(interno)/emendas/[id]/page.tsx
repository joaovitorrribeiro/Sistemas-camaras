import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { verificarConformidade, resumirConformidade } from "@/lib/conformidade";
import { num, paraConformidade } from "@/lib/emendas";
import { SITUACOES, formatarData, formatarDataHora, formatarReais } from "@/lib/rotulos";
import { formatarDocumento } from "@/lib/cnpj";
import { gerenciaTudo, podeEditarEmenda, podeMudarSituacao } from "@/lib/permissoes";
import { FormularioEmenda } from "@/components/FormularioEmenda";
import { FormularioExecucao } from "@/components/FormularioExecucao";
import { SeloConformidade } from "@/components/SeloConformidade";
import { atualizarEmenda, lancarExecucao, mudarSituacao } from "../acoes";
import { opcoesDoFormulario, valoresDoFormulario } from "../valores";

const ACOES_HISTORICO: Record<string, string> = {
  CRIACAO: "Cadastrou a emenda",
  EDICAO: "Editou",
  SITUACAO: "Mudou a situação",
  EXECUCAO: "Atualizou a execução",
};

export default async function DetalheEmenda({ params }: PageProps<"/emendas/[id]">) {
  const sessao = await exigirSessao();
  const { id } = await params;

  const emenda = await prisma.emenda.findFirst({
    where: { id, camaraId: sessao.camaraId },
    include: {
      vereador: true,
      historicos: { include: { usuario: { select: { nome: true } } }, orderBy: { criadoEm: "desc" } },
      empenhos: { orderBy: [{ data: "asc" }, { numero: "asc" }] },
    },
  });
  if (!emenda) notFound();
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } });

  // Gabinete só vê as próprias emendas
  const vePorGabinete = sessao.perfil === "VEREADOR" || sessao.perfil === "ASSESSOR";
  if (vePorGabinete && emenda.vereadorId !== sessao.vereadorId) notFound();

  const itens = verificarConformidade(paraConformidade(emenda, camara));
  const resumo = resumirConformidade(itens);
  const podeEditar = podeEditarEmenda(sessao, emenda);

  const vereadores = await prisma.vereador.findMany({
    where: {
      camaraId: sessao.camaraId,
      OR: [{ ativo: true }, { id: emenda.vereadorId }],
      ...(gerenciaTudo(sessao) ? {} : { id: emenda.vereadorId }),
    },
    orderBy: { nome: "asc" },
  });

  const valor = num(emenda.valor) ?? 0;
  const pago = num(emenda.valorPago) ?? 0;
  const moeda = (v: unknown) => {
    const n = num(v as never);
    return n == null ? "" : n.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href="/emendas" className="text-sm text-marca hover:underline">← Emendas</Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="font-mono text-2xl font-semibold">{emenda.codigo}</h1>
          <span className="rounded bg-slate-100 px-2 py-0.5 text-sm">{SITUACOES[emenda.situacao]}</span>
          <SeloConformidade resumo={resumo} />
        </div>
        <p className="text-sm text-slate-600">
          {emenda.vereador.nome} ({emenda.partidoNaEpoca}) · {formatarReais(valor)} · pago {formatarReais(pago)}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="cartao">
          <FormularioEmenda
            acao={atualizarEmenda.bind(null, emenda.id)}
            valores={valoresDoFormulario(emenda)}
            vereadores={vereadores}
            somenteLeitura={!podeEditar}
            textoBotao="Salvar alterações"
            opcoes={opcoesDoFormulario(camara)}
          />
        </div>

        <aside className="space-y-6">
          <div className="cartao">
            <h2 className="font-semibold">Conformidade IN 05/2025</h2>
            <p className="mb-3 text-sm text-slate-600">
              {resumo.atendidos} de {resumo.total} itens atendidos
            </p>
            <ul className="space-y-1.5 text-sm">
              {itens.map((i) => (
                <li key={i.inciso} className="flex gap-2">
                  <span aria-hidden className="w-4 shrink-0">
                    {i.status === "ok" ? "✅" : i.status === "pendente" ? "⚠️" : "➖"}
                  </span>
                  <span>
                    <span className="text-xs text-slate-400">{i.inciso} </span>
                    {i.titulo}
                    {i.detalhe && <span className="block text-xs text-slate-500">{i.detalhe}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {podeMudarSituacao(sessao) && (
            <div className="cartao space-y-3">
              <h2 className="font-semibold">Situação</h2>
              <form action={mudarSituacao.bind(null, emenda.id)} className="flex gap-2">
                <select name="situacao" defaultValue={emenda.situacao} className="campo">
                  {Object.entries(SITUACOES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <button className="botao-secundario">Mudar</button>
              </form>
              <p className="text-xs text-slate-500">
                A partir de &quot;Aprovada&quot;, a emenda aparece no painel público.
              </p>
            </div>
          )}

          {podeMudarSituacao(sessao) && (
            <div className="cartao space-y-3">
              <h2 className="font-semibold">Execução (Prefeitura)</h2>
              {emenda.execucaoAtualizadaEm && (
                <p className="text-xs text-slate-500">
                  Atualizado em {formatarDataHora(emenda.execucaoAtualizadaEm)} · {emenda.execucaoFonte}
                </p>
              )}
              {emenda.empenhos.length > 0 && camara.execucaoPorEmpenho && (
                <div className="space-y-2">
                  <p className="text-xs text-slate-600">
                    Os totais vêm dos {emenda.empenhos.length} empenhos importados da planilha da Prefeitura.
                  </p>
                  <ul className="divide-y divide-slate-100 text-xs">
                    {emenda.empenhos.map((em) => (
                      <li key={em.id} className="py-1.5">
                        <span className="font-mono">{em.numero}</span>
                        {em.data && <span className="text-slate-500"> · {formatarData(em.data)}</span>}
                        <span className="block">{em.credorNome}{em.credorDocumento ? ` (${formatarDocumento(em.credorDocumento)})` : ""}</span>
                        <span className="block text-slate-500">
                          Emp. {formatarReais(num(em.valorEmpenhado))} · Pago {formatarReais(num(em.valorPago))}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <FormularioExecucao
                acao={lancarExecucao.bind(null, emenda.id)}
                valores={{
                  valorEmpenhado: moeda(emenda.valorEmpenhado),
                  valorLiquidado: moeda(emenda.valorLiquidado),
                  valorPago: moeda(emenda.valorPago),
                  execucaoFonte: emenda.execucaoFonte ?? "",
                }}
              />
            </div>
          )}

          <div className="cartao">
            <h2 className="mb-3 font-semibold">Histórico</h2>
            <ol className="space-y-3 text-sm">
              {emenda.historicos.map((h) => (
                <li key={h.id}>
                  <p>
                    <span className="font-medium">{h.usuario?.nome ?? "Sistema"}</span>{" "}
                    {ACOES_HISTORICO[h.acao] ?? h.acao}
                  </p>
                  {h.acao !== "CRIACAO" && (
                    <p className="text-xs text-slate-500">
                      {Object.keys(h.alteracoes as object).join(", ") || "sem mudanças"}
                    </p>
                  )}
                  <p className="text-xs text-slate-400">{formatarDataHora(h.criadoEm)}</p>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </div>
  );
}
