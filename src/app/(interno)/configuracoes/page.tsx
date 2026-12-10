import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeConfigurarBase } from "@/lib/permissoes";
import { PERFIS, TIPOS_DOCUMENTO_REFERENCIA, TIPOS_PROPOSICAO, type PerfilChave, type TipoPadraoChave } from "@/lib/rotulos";
import { ConfigGovbr } from "@/components/ConfigGovbr";
import { MODELOS_PADRAO } from "@/lib/ia/modelos-padrao";
import { cotaDoPerfil, inicioDoMes, TETO_PADRAO_CAMARA, avaliarCota } from "@/lib/ia/cotas";
import { num } from "@/lib/emendas";
import { adicionarDocumento, alternarDocumento, excluirDocumento, salvarLimites, salvarModelo, salvarOpcoesEmendas, salvarProtocolo } from "./acoes";
import { ConfigNumeracaoEmendas } from "@/components/ConfigNumeracaoEmendas";
import { ModelosProprios } from "@/components/ModelosProprios";
import { ConfigReunioes } from "@/components/reunioes/ConfigReunioes";

export default async function Configuracoes({ searchParams }: PageProps<"/configuracoes">) {
  const { meet } = await searchParams;
  const sessao = await exigirSessao();
  if (!podeConfigurarBase(sessao)) redirect("/proposicoes");

  const inicio = inicioDoMes();
  const anoAtual = new Date().getFullYear();
  const [camara, documentos, modelos, usosMes, ultimos, maiores] = await Promise.all([
    prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId } }),
    prisma.documentoReferencia.findMany({ where: { camaraId: sessao.camaraId }, orderBy: [{ tipo: "asc" }, { criadoEm: "asc" }] }),
    prisma.modeloDocumento.findMany({ where: { camaraId: sessao.camaraId } }),
    prisma.usoIa.findMany({
      where: { camaraId: sessao.camaraId, sucesso: true, criadoEm: { gte: inicio } },
      select: { acao: true, custoEstimadoUsd: true, usuario: { select: { nome: true, perfil: true } } },
    }),
    prisma.ultimoNumeroProtocolo.findMany({ where: { camaraId: sessao.camaraId, ano: anoAtual } }),
    prisma.proposicao.groupBy({
      by: ["tipo"],
      where: { camaraId: sessao.camaraId, ano: anoAtual, tipo: { not: "OUTRO" } },
      _max: { numero: true },
    }),
  ]);

  const teto = camara.tetoMensalAcoesIa ?? TETO_PADRAO_CAMARA;
  const situacao = avaliarCota({ usadasUsuario: 0, cotaUsuario: 1, usadasCamara: usosMes.length, tetoCamara: teto });
  const custoMes = usosMes.reduce((s, u) => s + (num(u.custoEstimadoUsd) ?? 0), 0);
  // Reuniões: transcrição do áudio, robô e geração da ata
  const usosReunioes = usosMes.filter((u) => ["TRANSCRICAO", "ROBO_REUNIAO", "MEET_IMPORTACAO", "ATA"].includes(u.acao));
  const custoReunioes = usosReunioes.reduce((s, u) => s + (num(u.custoEstimadoUsd) ?? 0), 0);
  const porUsuario = new Map<string, { nome: string; perfil: PerfilChave; qtd: number }>();
  for (const u of usosMes) {
    const g = porUsuario.get(u.usuario.nome) ?? { nome: u.usuario.nome, perfil: u.usuario.perfil, qtd: 0 };
    g.qtd++;
    porUsuario.set(u.usuario.nome, g);
  }
  const modeloDe = (tipo: TipoPadraoChave) => modelos.find((m) => m.tipo === tipo && m.nome === "") ?? { ...MODELOS_PADRAO[tipo], padrao: true };
  const tamanhoBase = documentos.filter((d) => d.ativo).reduce((s, d) => s + d.conteudo.length, 0);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold">Base da Câmara e uso da IA</h1>
        <p className="text-sm text-slate-600">O que a IA conhece desta Câmara e quanto ela está sendo usada.</p>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Uso da IA neste mês</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="cartao">
            <p className="text-sm text-slate-600">Ações realizadas</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{usosMes.length} <span className="text-base font-normal text-slate-500">de {teto}</span></p>
            {situacao.alertaCamara && (
              <p className="mt-1 text-xs font-medium text-amber-700">⚠️ Passou de {situacao.alertaCamara}% do limite mensal</p>
            )}
          </div>
          <div className="cartao">
            <p className="text-sm text-slate-600">Custo estimado da API</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">US$ {custoMes.toFixed(2)}</p>
            {usosReunioes.length > 0 && (
              <p className="mt-1 text-xs text-slate-600">Reuniões e atas: US$ {custoReunioes.toFixed(2)} ({usosReunioes.length} uso{usosReunioes.length > 1 ? "s" : ""})</p>
            )}
            <p className="mt-1 text-xs text-slate-500">Estimativa pelos tokens e minutos de áudio; as faturas reais vêm da Anthropic e do serviço de transcrição.</p>
          </div>
          <div className="cartao">
            <p className="text-sm text-slate-600">Quem mais usou</p>
            <ul className="mt-1 space-y-0.5 text-sm">
              {[...porUsuario.values()].sort((a, b) => b.qtd - a.qtd).slice(0, 5).map((u) => (
                <li key={u.nome}>{u.nome} · {u.qtd} de {cotaDoPerfil(u.perfil, camara.cotasPorPerfil)}</li>
              ))}
              {porUsuario.size === 0 && <li className="text-slate-500">Ninguém ainda.</li>}
            </ul>
          </div>
        </div>
        <form action={salvarLimites} className="cartao flex flex-wrap items-end gap-3">
          {(Object.keys(PERFIS) as PerfilChave[]).map((perfil) => (
            <div key={perfil} className="w-36">
              <label className="rotulo" htmlFor={`cota_${perfil}`}>{PERFIS[perfil]}</label>
              <input id={`cota_${perfil}`} name={`cota_${perfil}`} type="number" min={0} defaultValue={cotaDoPerfil(perfil, camara.cotasPorPerfil)} className="campo" />
            </div>
          ))}
          <div className="w-40">
            <label className="rotulo" htmlFor="teto">Teto da Câmara</label>
            <input id="teto" name="teto" type="number" min={0} defaultValue={teto} className="campo" />
          </div>
          <button className="botao-secundario">Salvar limites</button>
          <p className="w-full text-xs text-slate-500">Cotas em ações por usuário por mês. Ao atingir a cota, o usuário é avisado para falar com o administrador.</p>
        </form>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Protocolo</h2>
          <p className="text-sm text-slate-600">Como as proposições recebem número ao serem protocoladas.</p>
        </div>
        <form action={salvarProtocolo} className="cartao space-y-4">
          <input type="hidden" name="ano" value={anoAtual} />
          <fieldset className="space-y-2">
            <label className="flex items-start gap-2 text-sm">
              <input type="radio" name="modo" value="AUTOMATICA" defaultChecked={camara.numeracaoProtocolo === "AUTOMATICA"} className="mt-1" />
              <span><span className="font-medium">Automática</span>: o sistema dá o próximo número de cada tipo no ano.</span>
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="radio" name="modo" value="MANUAL" defaultChecked={camara.numeracaoProtocolo === "MANUAL"} className="mt-1" />
              <span><span className="font-medium">Manual</span>: quem protocola digita o número. Útil quando a Câmara começa a usar o sistema com o ano já andando.</span>
            </label>
          </fieldset>
          <div>
            <p className="rotulo">Último número já usado em {anoAtual}, fora do sistema (opcional)</p>
            <p className="mb-2 text-xs text-slate-500">Na numeração automática, o sistema continua a partir daqui. Ex.: se a última indicação do ano foi a 57, informe 57 e a próxima será a 58.</p>
            <div className="grid gap-3 sm:grid-cols-3">
              {(Object.keys(TIPOS_PROPOSICAO) as TipoPadraoChave[]).map((tipo) => {
                const maior = maiores.find((m) => m.tipo === tipo)?._max.numero;
                return (
                  <div key={tipo}>
                    <label className="text-sm text-slate-700" htmlFor={`ultimo_${tipo}`}>{TIPOS_PROPOSICAO[tipo]}</label>
                    <input
                      id={`ultimo_${tipo}`}
                      name={`ultimo_${tipo}`}
                      type="number"
                      min={0}
                      defaultValue={ultimos.find((u) => u.tipo === tipo)?.ultimo ?? ""}
                      className="campo"
                    />
                    {maior ? <p className="mt-0.5 text-xs text-slate-500">Maior no sistema: {maior}</p> : null}
                  </div>
                );
              })}
            </div>
          </div>
          <button className="botao-secundario">Salvar protocolo</button>
        </form>
      </section>

      <ConfigGovbr camara={camara} />

      <ConfigReunioes camara={camara} avisoMeet={typeof meet === "string" ? meet : undefined} />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Painel público de emendas</h2>
        </div>
        <form action={salvarOpcoesEmendas} className="cartao space-y-3">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="mostrarExecucao" defaultChecked={camara.mostrarExecucaoPublica} className="mt-1" />
            <span>
              <span className="font-medium">Mostrar a execução (empenhado, liquidado e pago)</span>
              <span className="block text-slate-600">Esses valores vêm da Prefeitura, pela planilha importada em Emendas. Desmarque para o painel mostrar só os dados de origem da emenda.</span>
            </span>
          </label>
          <button className="botao-secundario">Salvar</button>
        </form>
      </section>

      <ConfigNumeracaoEmendas camaraId={sessao.camaraId} modo={camara.numeracaoEmendas} />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Documentos de referência</h2>
          <p className="text-sm text-slate-600">
            A IA consulta estes textos em toda ação. Base ativa: {tamanhoBase.toLocaleString("pt-BR")} caracteres
            (cerca de {Math.round(tamanhoBase / 4).toLocaleString("pt-BR")} tokens, guardados em cache).
          </p>
        </div>
        <div className="cartao p-0">
          <table className="w-full text-left text-sm">
            <tbody>
              {documentos.map((d) => (
                <tr key={d.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3">
                    <span className="font-medium">{d.titulo}</span>
                    <span className="block text-xs text-slate-500">
                      {TIPOS_DOCUMENTO_REFERENCIA[d.tipo]} · {d.conteudo.length.toLocaleString("pt-BR")} caracteres
                    </span>
                  </td>
                  <td className="px-4 py-3">{d.ativo ? "Em uso" : "Desligado"}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-3">
                      <form action={alternarDocumento.bind(null, d.id)}>
                        <button className="text-marca hover:underline">{d.ativo ? "Desligar" : "Ligar"}</button>
                      </form>
                      <form action={excluirDocumento.bind(null, d.id)}>
                        <button className="text-red-700 hover:underline">Excluir</button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
              {documentos.length === 0 && (
                <tr><td className="px-4 py-6 text-slate-500">Nenhum documento ainda. Comece pelo Regimento Interno e pela Lei Orgânica.</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <form action={adicionarDocumento} className="cartao space-y-3">
          <h3 className="font-medium">Adicionar documento</h3>
          <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
            <select name="tipo" className="campo" defaultValue="REGIMENTO_INTERNO">
              {Object.entries(TIPOS_DOCUMENTO_REFERENCIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <input name="titulo" required placeholder="Título, ex.: Regimento Interno (Resolução 1/2015)" className="campo" />
          </div>
          <textarea name="conteudo" rows={5} placeholder="Cole o texto aqui, ou escolha um arquivo .txt abaixo" className="campo" />
          <div className="flex items-center gap-3">
            <input name="arquivo" type="file" accept=".txt,.md,text/plain" className="text-sm" />
            <button className="botao">Adicionar</button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Modelos de documento</h2>
          <p className="text-sm text-slate-600">O padrão oficial da Câmara para cada tipo. A IA redige e corrige seguindo estes modelos.</p>
        </div>
        {(Object.keys(TIPOS_PROPOSICAO) as TipoPadraoChave[]).map((tipo) => {
          const m = modeloDe(tipo);
          return (
            <details key={tipo} className="cartao">
              <summary className="cursor-pointer font-medium">
                {TIPOS_PROPOSICAO[tipo]}
                {"padrao" in m && <span className="ml-2 text-xs font-normal text-slate-500">usando o modelo padrão do sistema</span>}
              </summary>
              <form action={salvarModelo.bind(null, tipo)} className="mt-4 space-y-3">
                <div>
                  <label className="rotulo">Estrutura</label>
                  <textarea name="estrutura" rows={14} defaultValue={m.estrutura} className="campo font-serif" />
                  <p className="mt-1 text-xs text-slate-500">Use marcadores entre colchetes, como [ANO], [NOME DO VEREADOR], [LOCAL].</p>
                </div>
                <div>
                  <label className="rotulo">Regras de redação desta Câmara</label>
                  <textarea name="instrucoes" rows={3} defaultValue={m.instrucoes ?? ""} className="campo" />
                </div>
                <button className="botao-secundario">Salvar modelo</button>
              </form>
            </details>
          );
        })}
        <ModelosProprios camaraId={sessao.camaraId} />
      </section>
    </div>
  );
}
