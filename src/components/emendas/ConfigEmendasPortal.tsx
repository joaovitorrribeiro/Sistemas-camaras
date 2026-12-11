"use client";

import { useActionState } from "react";
import { salvarEmendasPortal, salvarRcl, type EstadoConfigEmendas } from "@/app/(interno)/configuracoes/acoes-emendas";

export interface DadosConfigEmendas {
  municipio: string;
  cnpjMunicipio: string;
  mostrarExecucaoPublica: boolean;
  emendaCamposPntp: boolean;
  portalFiltros: boolean;
  portalDetalhe: boolean;
  execucaoPorEmpenho: boolean;
  portalDeclaracao: boolean;
  portalAnosHistorico: number;
  alertaTetoEmendas: boolean;
  percentualTetoEmendas: string;
  percentualSaudeEmendas: number;
  alertaRelatorioGestao: boolean;
  declaracaoNaoVinculo: boolean;
  rcls: { exercicio: number; rcl: string; teto: string }[];
  proximoExercicio: number;
}

function Opcao({ nome, marcado, titulo, texto }: { nome: string; marcado: boolean; titulo: string; texto: string }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <input type="checkbox" name={nome} defaultChecked={marcado} className="mt-1" />
      <span>
        <span className="font-medium">{titulo}</span>
        <span className="block text-slate-600">{texto}</span>
      </span>
    </label>
  );
}

function Mensagem({ estado }: { estado: EstadoConfigEmendas }) {
  if (estado.erro) return <p className="text-sm text-red-700">{estado.erro}</p>;
  if (estado.ok) return <p className="text-sm text-emerald-700">{estado.ok}</p>;
  return null;
}

export function ConfigEmendasPortal({ dados }: { dados: DadosConfigEmendas }) {
  const [estado, enviar, pendente] = useActionState(salvarEmendasPortal, {});
  const [estadoRcl, enviarRcl, pendenteRcl] = useActionState(salvarRcl, {});

  return (
    <section id="emendas" className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Emendas e portal da transparência</h2>
        <p className="text-sm text-slate-600">
          No PNTP 2026 (critérios 17.1 a 17.3) e na IN TCE-MG 05/2025 a obrigação de publicar é da Prefeitura. Ligue aqui o que a Câmara
          quer publicar também, no mesmo padrão que o avaliador usa.
        </p>
      </div>

      <form action={enviar} className="cartao space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="rotulo" htmlFor="cnpjMunicipio">CNPJ da Prefeitura de {dados.municipio}</label>
            <input id="cnpjMunicipio" name="cnpjMunicipio" defaultValue={dados.cnpjMunicipio} className="campo" placeholder="00.000.000/0000-00" />
            <p className="mt-1 text-xs text-slate-500">Usado no inciso XII (Município recebedor) quando a emenda não informa outro.</p>
          </div>
        </div>

        <fieldset className="space-y-3">
          <legend className="mb-2 font-medium text-slate-800">Cadastro da emenda</legend>
          <Opcao nome="emendaCamposPntp" marcado={dados.emendaCamposPntp} titulo="Campos do PNTP"
            texto="Tipo (individual, bancada, comissão, coletiva), origem, forma de repasse, função de governo e valor repassado. Os campos da IN 05/2025 ficam sempre no cadastro." />
          <Opcao nome="declaracaoNaoVinculo" marcado={dados.declaracaoNaoVinculo} titulo="Declaração de não vínculo com o beneficiário"
            texto="O autor declara que o recebedor não tem ligação com ele, assessores ou parentes até o 3º grau (STF, ADPF 854). Fica registrado quem declarou e quando." />
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-2 font-medium text-slate-800">Painel público</legend>
          <Opcao nome="mostrarExecucao" marcado={dados.mostrarExecucaoPublica} titulo="Mostrar a execução (empenhado, liquidado e pago)"
            texto="Esses valores vêm da Prefeitura, pela planilha importada em Emendas." />
          <Opcao nome="execucaoPorEmpenho" marcado={dados.execucaoPorEmpenho} titulo="Execução por empenho"
            texto="Na planilha da Prefeitura, uma linha por empenho: número, credor, descrição e valores (PNTP 17.3). O painel mostra cada empenho." />
          <Opcao nome="portalFiltros" marcado={dados.portalFiltros} titulo="Filtros por autor, tipo e objeto"
            texto="O PNTP exige filtro por exercício, autor, tipo e objeto." />
          <Opcao nome="portalDetalhe" marcado={dados.portalDetalhe} titulo="Página com todos os dados de cada emenda"
            texto="O PNTP não aceita dados só em PDF ou planilha: todos os campos precisam estar na tela." />
          <Opcao nome="portalDeclaracao" marcado={dados.portalDeclaracao} titulo='Declaração de "não houve"'
            texto="Em exercício sem emendas, ou sem execução, o painel publica a declaração explícita que o PNTP pede." />
          <div className="w-60">
            <label className="rotulo" htmlFor="portalAnosHistorico">Anos anteriores sempre listados</label>
            <input id="portalAnosHistorico" name="portalAnosHistorico" type="number" min={0} max={10} defaultValue={dados.portalAnosHistorico} className="campo" />
            <p className="mt-1 text-xs text-slate-500">PNTP: série histórica de 3 anos. 0 = só os anos que têm emendas.</p>
          </div>
        </fieldset>

        <fieldset className="space-y-3">
          <legend className="mb-2 font-medium text-slate-800">Avisos para a Câmara</legend>
          <Opcao nome="alertaTetoEmendas" marcado={dados.alertaTetoEmendas} titulo="Teto das emendas e mínimo da saúde"
            texto="Avisa na lista de emendas quando o total passa do % da RCL ou a saúde fica abaixo do mínimo." />
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="rotulo" htmlFor="percentualTetoEmendas">Teto (% da RCL do ano anterior)</label>
              <input id="percentualTetoEmendas" name="percentualTetoEmendas" defaultValue={dados.percentualTetoEmendas} className="campo" />
              <p className="mt-1 text-xs text-slate-500">TCE-MG: 1,55% para Câmaras (Ofício Circular 9786/2026).</p>
            </div>
            <div>
              <label className="rotulo" htmlFor="percentualSaudeEmendas">Mínimo para saúde (%)</label>
              <input id="percentualSaudeEmendas" name="percentualSaudeEmendas" type="number" min={0} max={100} defaultValue={dados.percentualSaudeEmendas} className="campo" />
              <p className="mt-1 text-xs text-slate-500">0 = não avisa. Siga a Lei Orgânica.</p>
            </div>
          </div>
          <Opcao nome="alertaRelatorioGestao" marcado={dados.alertaRelatorioGestao} titulo="Prazo do relatório de gestão"
            texto="Lista as emendas cujo relatório vence em até 60 dias ou já venceu (30/06 do ano seguinte ao recurso, IN 05/2025)." />
        </fieldset>

        <div className="flex items-center gap-3">
          <button className="botao-secundario" disabled={pendente}>{pendente ? "Salvando…" : "Salvar opções"}</button>
          <Mensagem estado={estado} />
        </div>
      </form>

      <div className="cartao space-y-3">
        <h3 className="font-medium">Receita Corrente Líquida para o teto</h3>
        <p className="text-sm text-slate-600">Para as emendas de cada exercício, informe a RCL do ano anterior. Deixe vazio e salve para apagar.</p>
        {dados.rcls.length > 0 && (
          <table className="w-full max-w-xl text-left text-sm">
            <thead className="text-slate-600">
              <tr><th className="py-1 font-medium">Emendas de</th><th className="py-1 font-medium">RCL</th><th className="py-1 font-medium">Teto</th></tr>
            </thead>
            <tbody>
              {dados.rcls.map((r) => (
                <tr key={r.exercicio} className="border-t border-slate-100">
                  <td className="py-1">{r.exercicio}</td>
                  <td className="py-1 tabular-nums">{r.rcl}</td>
                  <td className="py-1 tabular-nums">{r.teto}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <form action={enviarRcl} className="flex flex-wrap items-end gap-3">
          <div className="w-32">
            <label className="rotulo" htmlFor="rclExercicio">Emendas de</label>
            <input id="rclExercicio" name="exercicio" type="number" defaultValue={dados.proximoExercicio} className="campo" />
          </div>
          <div className="w-56">
            <label className="rotulo" htmlFor="rcl">RCL do ano anterior (R$)</label>
            <input id="rcl" name="rcl" className="campo" placeholder="Ex.: 85.000.000,00" />
          </div>
          <button className="botao-secundario" disabled={pendenteRcl}>{pendenteRcl ? "Salvando…" : "Salvar RCL"}</button>
          <Mensagem estado={estadoRcl} />
        </form>
      </div>
    </section>
  );
}
