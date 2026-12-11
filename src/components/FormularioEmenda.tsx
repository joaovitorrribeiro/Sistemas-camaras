"use client";

import { useActionState } from "react";
import type { EstadoFormulario } from "@/app/(interno)/emendas/acoes";
import { AREAS, ANUENCIAS_SUS, GNDS, TIPOS_EMENDA, ORIGENS_EMENDA, FORMAS_REPASSE, NATUREZAS_JURIDICAS, ATOS_APROVACAO, FUNCOES_GOVERNO } from "@/lib/rotulos";

export interface ValoresEmenda {
  exercicio: number;
  vereadorId: string;
  area: string;
  numeroLoa: string;
  objeto: string;
  valor: string;
  orgaoExecutor: string;
  localidade: string;
  regiao: string;
  cronograma: string;
  instrumentos: string;
  planoTrabalhoUrl: string;
  relatorioGestaoUrl: string;
  beneficiarioNome: string;
  beneficiarioCnpj: string;
  dataRecurso: string;
  gestorResponsavel: string;
  gnd: string;
  banco: string;
  agencia: string;
  conta: string;
  anuenciaSus: string;
  unidadeParlamentar: string;
  atoAprovacao: string;
  leiAprovacao: string;
  acaoOrcamentaria: string;
  processoAdministrativo: string;
  naturezaJuridica: string;
  municipioRecebedor: string;
  municipioRecebedorCnpj: string;
  tipo: string;
  origem: string;
  formaRepasse: string;
  funcaoGoverno: string;
  valorRepassado: string;
  dataInicioPrevista: string;
  dataFimPrevista: string;
  declaracaoNaoVinculo: boolean;
  /** texto "Declarada por Fulana em 10/12/2026" */
  declaracaoNaoVinculoInfo: string;
}

/** O que a Câmara ligou em Base da Câmara. */
export interface OpcoesFormularioEmenda {
  camposPntp: boolean;
  declaracaoNaoVinculo: boolean;
  /** Município e CNPJ da Câmara: usados quando o inciso XII fica vazio */
  municipioPadrao: string;
  cnpjMunicipioPadrao: string;
}

interface Props {
  acao: (estado: EstadoFormulario, form: FormData) => Promise<EstadoFormulario>;
  valores: ValoresEmenda;
  vereadores: { id: string; nome: string; partido: string }[];
  somenteLeitura?: boolean;
  textoBotao: string;
  /** Câmara com numeração manual de emendas: mostra o campo do número (só no cadastro) */
  numeroManual?: boolean;
  opcoes: OpcoesFormularioEmenda;
}

export function FormularioEmenda({ acao, valores, vereadores, somenteLeitura, textoBotao, numeroManual, opcoes }: Props) {
  const [estado, enviar, pendente] = useActionState(acao, {});
  const erro = (campo: string) =>
    estado.erros?.[campo] ? <p className="mt-1 text-xs text-red-700">{estado.erros[campo]}</p> : null;

  const lista = (campo: keyof ValoresEmenda, rotulo: string, itens: Record<string, string>, extra?: { inciso?: string; vazio?: string; dica?: string; codigo?: boolean }) => (
    <div>
      <label className="rotulo" htmlFor={campo}>
        {extra?.inciso && <span className="mr-1 text-xs text-slate-400">{extra.inciso}</span>}
        {rotulo}
      </label>
      <select id={campo} name={campo} defaultValue={String(valores[campo] ?? "")} className="campo">
        {extra?.vazio != null && <option value="">{extra.vazio}</option>}
        {Object.entries(itens).map(([k, v]) => (
          <option key={k} value={k}>{extra?.codigo ? `${k} - ${v}` : v}</option>
        ))}
      </select>
      {extra?.dica && <p className="mt-1 text-xs text-slate-500">{extra.dica}</p>}
      {erro(campo)}
    </div>
  );

  const texto = (campo: keyof ValoresEmenda, rotulo: string, extra?: { dica?: string; tipo?: string; inciso?: string; placeholder?: string }) => (
    <div>
      <label className="rotulo" htmlFor={campo}>
        {extra?.inciso && <span className="mr-1 text-xs text-slate-400">{extra.inciso}</span>}
        {rotulo}
      </label>
      <input
        id={campo}
        name={campo}
        type={extra?.tipo ?? "text"}
        defaultValue={String(valores[campo] ?? "")}
        placeholder={extra?.placeholder}
        className="campo"
        disabled={somenteLeitura}
      />
      {extra?.dica && <p className="mt-1 text-xs text-slate-500">{extra.dica}</p>}
      {erro(campo)}
    </div>
  );

  // Campo que aceita um link ou um PDF enviado (o PDF vira um link interno /arquivos/...)
  const linkOuPdf = (campo: "planoTrabalhoUrl" | "relatorioGestaoUrl", campoArquivo: string, rotulo: string, inciso: string) => {
    const atual = valores[campo];
    return (
      <div className="space-y-2">
        <label className="rotulo" htmlFor={campo}>
          <span className="mr-1 text-xs text-slate-400">{inciso}</span>
          {rotulo}
        </label>
        <input id={campo} name={campo} defaultValue={atual} placeholder="Cole um link…" className="campo" disabled={somenteLeitura} />
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-slate-500">ou envie o PDF:</span>
          <input name={campoArquivo} type="file" accept="application/pdf,.pdf" disabled={somenteLeitura} className="text-sm file:mr-2 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-1 file:text-sm hover:file:border-marca hover:file:text-marca" />
        </div>
        {atual && (
          <a href={atual} target="_blank" rel="noreferrer" className="text-xs text-marca hover:underline">
            {atual.startsWith("/arquivos/") ? "Ver PDF enviado ↗" : "Abrir link atual ↗"}
          </a>
        )}
        {erro(campo)}
      </div>
    );
  };

  return (
    <form action={enviar} className="space-y-8">
      <fieldset disabled={somenteLeitura || pendente} className="space-y-8">
        <section className="space-y-4">
          <h2 className="font-semibold text-slate-800">Identificação</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            {texto("exercicio", "Exercício (LOA)", { tipo: "number" })}
            {numeroManual && (
              <div>
                <label className="rotulo" htmlFor="numeroEmenda">Número da emenda</label>
                <input id="numeroEmenda" name="numeroEmenda" type="number" min={1} required className="campo" />
                <p className="mt-1 text-xs text-slate-500">A Câmara usa numeração manual. O código fica EMD-ano-número.</p>
                {erro("numeroEmenda")}
              </div>
            )}
            <div>
              <label className="rotulo" htmlFor="vereadorId">
                <span className="mr-1 text-xs text-slate-400">I</span>Vereador autor
              </label>
              <select id="vereadorId" name="vereadorId" defaultValue={valores.vereadorId} className="campo">
                {vereadores.length > 1 && <option value="">Escolha…</option>}
                {vereadores.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.nome} ({v.partido})
                  </option>
                ))}
              </select>
              {erro("vereadorId")}
            </div>
            {texto("numeroLoa", "Número da emenda na lei", { inciso: "II", dica: "Preenchido quando a lei é aprovada" })}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {lista("atoAprovacao", "Aprovada por", ATOS_APROVACAO, { inciso: "II" })}
            {texto("leiAprovacao", "Nº da lei", { inciso: "II", placeholder: "Ex.: Lei nº 1.234/2025" })}
            {texto("unidadeParlamentar", "Unidade parlamentar", { inciso: "I", dica: "Gabinete, bancada ou comissão (opcional)" })}
          </div>
          {opcoes.camposPntp && (
            <div className="grid gap-4 sm:grid-cols-3">
              {lista("tipo", "Tipo de emenda", TIPOS_EMENDA)}
              {lista("origem", "Origem dos recursos", ORIGENS_EMENDA)}
              {lista("funcaoGoverno", "Função de governo", FUNCOES_GOVERNO, { vazio: "Pela área escolhida", codigo: true })}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="rotulo" htmlFor="area">Área</label>
              <select id="area" name="area" defaultValue={valores.area} className="campo">
                <option value="">Escolha…</option>
                {Object.entries(AREAS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
              {erro("area")}
            </div>
            {texto("valor", opcoes.camposPntp ? "Valor previsto (R$)" : "Valor (R$)", { inciso: "IV", dica: "Ex.: 50.000,00" })}
            <div>
              <label className="rotulo" htmlFor="gnd"><span className="mr-1 text-xs text-slate-400">XV</span>GND</label>
              <select id="gnd" name="gnd" defaultValue={valores.gnd} className="campo">
                <option value="">—</option>
                {Object.entries(GNDS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="rotulo" htmlFor="objeto">
              <span className="mr-1 text-xs text-slate-400">III</span>Objeto detalhado
            </label>
            <textarea id="objeto" name="objeto" rows={3} defaultValue={valores.objeto} className="campo" />
            {erro("objeto")}
          </div>
          {texto("acaoOrcamentaria", "Ação orçamentária (projeto/atividade)", { inciso: "III", placeholder: "Ex.: 2.045 - Manutenção da Atenção Básica" })}
        </section>

        <section className="space-y-4">
          <h2 className="font-semibold text-slate-800">Execução e beneficiário</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {texto("orgaoExecutor", "Órgão executor", { inciso: "V", dica: "Ex.: Secretaria Municipal de Saúde" })}
            {texto("gestorResponsavel", "Gestor responsável", { inciso: "XIV" })}
            {texto("localidade", "Localidade beneficiada", { inciso: "VI" })}
            {texto("regiao", "Bairro / região", { dica: "Usado nos gráficos por região" })}
            {texto("beneficiarioNome", "Recebedor / beneficiário", { inciso: "XI" })}
            {texto("beneficiarioCnpj", "CNPJ do recebedor", { inciso: "XI" })}
            {lista("naturezaJuridica", "Natureza jurídica do recebedor", NATUREZAS_JURIDICAS, { inciso: "XI", vazio: "Escolha…" })}
            {texto("dataRecurso", "Data de disponibilização do recurso", { inciso: "XIII", tipo: "date" })}
            {texto("municipioRecebedor", "Município recebedor", { inciso: "XII", placeholder: opcoes.municipioPadrao, dica: "Vazio = o Município da Câmara" })}
            {texto("municipioRecebedorCnpj", "CNPJ do Município", { inciso: "XII", placeholder: opcoes.cnpjMunicipioPadrao || "Cadastre na Base da Câmara", dica: "Vazio = o CNPJ da Prefeitura cadastrado na Base da Câmara" })}
            <div>
              <label className="rotulo" htmlFor="anuenciaSus">
                <span className="mr-1 text-xs text-slate-400">XVII</span>Anuência prévia do SUS
              </label>
              <select id="anuenciaSus" name="anuenciaSus" defaultValue={valores.anuenciaSus} className="campo">
                {Object.entries(ANUENCIAS_SUS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="rotulo" htmlFor="cronograma">
                <span className="mr-1 text-xs text-slate-400">VII</span>Cronograma de execução
              </label>
              <textarea id="cronograma" name="cronograma" rows={2} defaultValue={valores.cronograma} className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="instrumentos">
                <span className="mr-1 text-xs text-slate-400">VIII</span>Instrumentos vinculados
              </label>
              <textarea id="instrumentos" name="instrumentos" rows={2} defaultValue={valores.instrumentos} className="campo" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {texto("processoAdministrativo", "Processo administrativo", { inciso: "VIII", placeholder: "Ex.: 123/2026" })}
            {texto("dataInicioPrevista", "Início previsto", { inciso: "VII", tipo: "date" })}
            {texto("dataFimPrevista", "Término previsto", { inciso: "VII", tipo: "date" })}
          </div>
          {opcoes.camposPntp && (
            <div className="grid gap-4 sm:grid-cols-3">
              {lista("formaRepasse", "Forma de repasse", FORMAS_REPASSE, { vazio: "Escolha…" })}
              {texto("valorRepassado", "Valor repassado (R$)", { dica: "Quanto já foi repassado pelo concedente" })}
            </div>
          )}
          {opcoes.declaracaoNaoVinculo && (
            <label className="flex items-start gap-2 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm">
              <input type="checkbox" name="declaracaoNaoVinculo" defaultChecked={valores.declaracaoNaoVinculo} className="mt-1" />
              <span>
                <span className="font-medium">Declaração de não vínculo</span>: o autor declara que o recebedor não tem ligação com ele,
                com assessores ou com parentes até o 3º grau (STF, ADPF 854).
                {valores.declaracaoNaoVinculoInfo && <span className="block text-xs text-slate-500">{valores.declaracaoNaoVinculoInfo}</span>}
              </span>
            </label>
          )}
        </section>

        <section className="space-y-4">
          <h2 className="font-semibold text-slate-800">Documentos e conta específica</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {linkOuPdf("planoTrabalhoUrl", "planoTrabalhoArquivo", "Plano de trabalho", "IX")}
            {linkOuPdf("relatorioGestaoUrl", "relatorioGestaoArquivo", "Relatório de gestão", "X")}
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {texto("banco", "Banco", { inciso: "XVI" })}
            {texto("agencia", "Agência", { inciso: "XVI" })}
            {texto("conta", "Conta", { inciso: "XVI" })}
          </div>
        </section>
      </fieldset>

      {!somenteLeitura && (
        <div className="flex items-center gap-4">
          <button type="submit" disabled={pendente} className="botao">
            {pendente ? "Salvando…" : textoBotao}
          </button>
          {estado.erro && <p className="text-sm text-red-700">{estado.erro}</p>}
          {estado.ok && <p className="text-sm text-emerald-700">{estado.ok}</p>}
        </div>
      )}
    </form>
  );
}
