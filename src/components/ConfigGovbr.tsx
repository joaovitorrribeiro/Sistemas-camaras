import type { Camara } from "@/generated/prisma/client";
import { ENDERECOS_PADRAO } from "@/lib/assinatura/govbr";
import { enderecoDoSistema } from "@/lib/assinatura/servico";
import { salvarGovbr } from "@/app/(interno)/configuracoes/acoes";

const MODOS = [
  { valor: "DESATIVADA", titulo: "Desativada", texto: "Só a opção manual: baixar o PDF, assinar no site do Gov.br e enviar o arquivo assinado." },
  { valor: "SIMULACAO", titulo: "Simulação (para testar)", texto: "O botão “Assinar com Gov.br” abre uma tela de teste e gera assinatura sem valor jurídico. Use para conhecer o fluxo." },
  { valor: "HOMOLOGACAO", titulo: "Homologação do ITI", texto: "Ambiente de testes oficial do Gov.br, com as credenciais de homologação que o ITI envia." },
  { valor: "PRODUCAO", titulo: "Produção", texto: "Assinatura eletrônica avançada de verdade, com as credenciais de produção da Câmara." },
] as const;

/** Seção de Configurações: assinatura integrada com o Gov.br, com credenciais próprias da Câmara. */
export async function ConfigGovbr({ camara }: { camara: Camara }) {
  const retornoPadrao = `${await enderecoDoSistema()}/assinatura/govbr/retorno`;
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Assinatura com Gov.br</h2>
        <p className="text-sm text-slate-600">
          Para assinar direto do sistema, a Câmara precisa se credenciar na API de assinatura do Gov.br (ITI) e informar aqui as chaves recebidas.
          Enquanto isso, a opção manual (baixar, assinar no Gov.br e enviar) funciona sempre.
        </p>
      </div>
      <form action={salvarGovbr} className="cartao space-y-5">
        <fieldset className="space-y-2">
          {MODOS.map((m) => (
            <label key={m.valor} className="flex items-start gap-2 text-sm">
              <input type="radio" name="modo" value={m.valor} defaultChecked={camara.govbrModo === m.valor} className="mt-1" />
              <span><span className="font-medium">{m.titulo}</span>: {m.texto}</span>
            </label>
          ))}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="rotulo" htmlFor="clientId">Chave de acesso (client_id)</label>
            <input id="clientId" name="clientId" defaultValue={camara.govbrClientId ?? ""} autoComplete="off" className="campo" />
          </div>
          <div>
            <label className="rotulo" htmlFor="clientSecret">Segredo (client_secret)</label>
            <input id="clientSecret" name="clientSecret" type="password" autoComplete="new-password" placeholder={camara.govbrClientSecret ? "•••••••• guardado (em branco = manter)" : ""} className="campo" />
            {camara.govbrClientSecret && (
              <label className="mt-1 flex items-center gap-2 text-xs text-slate-600">
                <input type="checkbox" name="apagarSegredo" /> Apagar o segredo guardado
              </label>
            )}
          </div>
        </div>

        <div>
          <p className="rotulo">Endereço de retorno (cadastre este no pedido de credenciamento)</p>
          <input name="redirectUri" defaultValue={camara.govbrRedirectUri ?? ""} placeholder={retornoPadrao} className="campo font-mono text-xs" />
          <p className="mt-1 text-xs text-slate-500">
            Em branco, o sistema usa <code>{retornoPadrao}</code>. O Gov.br exige que o endereço seja do domínio do órgão (ex.: assinatura.camaraexemplo.mg.gov.br).
          </p>
        </div>

        <details>
          <summary className="cursor-pointer text-sm font-medium text-slate-700">Endereços da API (avançado)</summary>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <div>
              <label className="rotulo" htmlFor="urlOauth">Servidor de autorização</label>
              <input id="urlOauth" name="urlOauth" defaultValue={camara.govbrUrlOauth ?? ""} placeholder={ENDERECOS_PADRAO[camara.govbrModo === "PRODUCAO" ? "PRODUCAO" : "HOMOLOGACAO"].oauth} className="campo font-mono text-xs" />
            </div>
            <div>
              <label className="rotulo" htmlFor="urlApi">API de assinatura</label>
              <input id="urlApi" name="urlApi" defaultValue={camara.govbrUrlApi ?? ""} placeholder={ENDERECOS_PADRAO[camara.govbrModo === "PRODUCAO" ? "PRODUCAO" : "HOMOLOGACAO"].api} className="campo font-mono text-xs" />
            </div>
          </div>
          <p className="mt-1 text-xs text-slate-500">Em branco, o sistema usa os endereços padrão do ambiente escolhido. Ajuste só se o ITI informar outros.</p>
        </details>

        <label className="flex items-start gap-2 border-t border-slate-100 pt-4 text-sm">
          <input type="checkbox" name="exigirAssinatura" defaultChecked={camara.exigirAssinaturaProtocolo} className="mt-1" />
          <span>
            <span className="font-medium">Exigir documento assinado para protocolar</span>
            <span className="block text-slate-600">
              Ligado, a proposição só é protocolada se a versão salva do texto estiver assinada (pelo botão ou pelo PDF enviado).
              Desligado, protocola normalmente; se houver assinatura da versão salva, ela vira o documento oficial do mesmo jeito.
            </span>
          </span>
        </label>

        <button className="botao-secundario">Salvar assinatura</button>
      </form>
    </section>
  );
}
