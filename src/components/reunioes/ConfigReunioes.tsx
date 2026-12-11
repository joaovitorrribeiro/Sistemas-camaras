import Link from "next/link";
import type { Camara } from "@/generated/prisma/client";
import { salvarReunioes } from "@/app/(interno)/configuracoes/acoes-camara";
import { enderecoDoSistema } from "@/lib/assinatura/servico";
import { MODELO_ATA_PADRAO, PADROES } from "@/lib/reunioes/comum";
import { num } from "@/lib/emendas";

const AVISOS_MEET: Record<string, { ok: boolean; texto: string }> = {
  ok: { ok: true, texto: "Conta Google conectada." },
  erro: { ok: false, texto: "Não foi possível conectar a conta Google. Confira o client_id, o segredo e o endereço de retorno cadastrado no Google Cloud." },
  cancelado: { ok: false, texto: "A conexão foi cancelada no Google." },
  "sem-credenciais": { ok: false, texto: "Salve primeiro o client_id e o segredo do Google." },
  "sem-permissao-offline": { ok: false, texto: "O Google não liberou o acesso contínuo. Remova o acesso do app em myaccount.google.com/permissions e conecte de novo." },
};

function Modos({ nome, atual, textos }: { nome: string; atual: string; textos: Record<string, string> }) {
  return (
    <fieldset className="space-y-1.5">
      {Object.entries(textos).map(([valor, texto]) => (
        <label key={valor} className="flex items-start gap-2 text-sm">
          <input type="radio" name={nome} value={valor} defaultChecked={atual === valor} className="mt-1" />
          <span>{texto}</span>
        </label>
      ))}
    </fieldset>
  );
}

function CampoSegredo({ nome, rotulo, guardado }: { nome: string; rotulo: string; guardado: boolean }) {
  return (
    <div>
      <label className="rotulo" htmlFor={nome}>{rotulo}</label>
      <input id={nome} name={nome} type="password" autoComplete="new-password" placeholder={guardado ? "•••••••• guardada (em branco = manter)" : ""} className="campo" />
      {guardado && (
        <label className="mt-1 flex items-center gap-2 text-xs text-slate-600">
          <input type="checkbox" name={`apagar_${nome}`} /> Apagar a chave guardada
        </label>
      )}
    </div>
  );
}

/** Seção de Base da Câmara: como as reuniões são gravadas e transcritas, e o modelo da ata. */
export async function ConfigReunioes({ camara: c, avisoMeet }: { camara: Camara; avisoMeet?: string }) {
  const retornoGoogle = `${await enderecoDoSistema()}/reunioes/google/retorno`;
  const aviso = avisoMeet ? AVISOS_MEET[avisoMeet] : undefined;
  return (
    <section id="reunioes" className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Gravação de reuniões e atas</h2>
        <p className="text-sm text-slate-600">
          Gravar pelo celular e enviar arquivo estão sempre ligados. Aqui você liga as opções de reunião online, o serviço que transforma o áudio em texto e o modelo da ata.
        </p>
      </div>
      {aviso && <p className={`rounded-md p-3 text-sm ${aviso.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{aviso.texto}</p>}
      <form action={salvarReunioes} className="cartao space-y-6">
        <div className="space-y-2">
          <h3 className="font-medium">Transcrição do áudio</h3>
          <p className="text-xs text-slate-500">A IA do Claude escreve a ata, mas não ouve áudio: um serviço de transcrição transforma a gravação em texto antes.</p>
          <Modos
            nome="transcricaoModo"
            atual={c.transcricaoModo}
            textos={{
              SIMULACAO: "Simulação (para testar): usa uma transcrição de exemplo com os vereadores da Câmara, sem custo.",
              API: "Serviço de transcrição: Whisper da OpenAI ou outro compatível (Groq, Azure, servidor próprio).",
            }}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoSegredo nome="transcricaoChave" rotulo="Chave da API de transcrição" guardado={!!c.transcricaoChave} />
            <div>
              <label className="rotulo" htmlFor="transcricaoModelo">Modelo</label>
              <input id="transcricaoModelo" name="transcricaoModelo" defaultValue={c.transcricaoModelo ?? ""} placeholder={PADROES.transcricaoModelo} className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="transcricaoUrl">Endereço da API</label>
              <input id="transcricaoUrl" name="transcricaoUrl" defaultValue={c.transcricaoUrl ?? ""} placeholder={PADROES.transcricaoUrl} className="campo font-mono text-xs" />
            </div>
            <div>
              <label className="rotulo" htmlFor="transcricaoCusto">Custo por minuto (US$)</label>
              <input id="transcricaoCusto" name="transcricaoCusto" defaultValue={num(c.transcricaoCustoMinutoUsd) ?? ""} placeholder={String(PADROES.transcricaoCustoMinutoUsd)} className="campo" />
            </div>
          </div>
          <p className="text-xs text-slate-500">Em branco, usa a OpenAI (whisper-1, US$ 0,006 por minuto: uma reunião de 2 horas sai por cerca de US$ 0,72). O custo entra no painel de uso acima.</p>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-5">
          <h3 className="font-medium">Reunião online: gravar a aba do navegador</h3>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="abaNavegador" defaultChecked={c.reuniaoAbaNavegador} className="mt-1" />
            <span>Ligado: quem participa pelo computador grava o som da aba do Meet, Zoom ou Teams. Sem custo e sem credenciais.</span>
          </label>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-5">
          <h3 className="font-medium">Reunião online: buscar no Google Meet</h3>
          <p className="text-xs text-slate-500">
            Depois da reunião, o sistema busca a transcrição do próprio Meet (com o nome de quem falou, sem custo de transcrição). Exige Google Workspace pago com a transcrição do Meet ligada,
            e um projeto no Google Cloud com a Google Meet API ativada e uma credencial OAuth (aplicativo da Web).
          </p>
          <Modos
            nome="meetModo"
            atual={c.meetModo}
            textos={{ DESATIVADA: "Desligado", SIMULACAO: "Simulação (para conhecer o fluxo)", ATIVA: "Ligado, com a conta Google da Câmara" }}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="rotulo" htmlFor="meetClientId">Client ID do Google</label>
              <input id="meetClientId" name="meetClientId" defaultValue={c.meetClientId ?? ""} autoComplete="off" className="campo font-mono text-xs" />
            </div>
            <CampoSegredo nome="meetClientSecret" rotulo="Client secret do Google" guardado={!!c.meetClientSecret} />
          </div>
          <p className="text-xs text-slate-500">Cadastre no Google Cloud o endereço de retorno: <code>{retornoGoogle}</code></p>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {c.meetRefreshToken ? (
              <>
                <span className="text-emerald-700">● Conectado{c.meetContaEmail && ` como ${c.meetContaEmail}`}</span>
                <label className="flex items-center gap-2 text-xs text-slate-600"><input type="checkbox" name="desconectarMeet" /> Desconectar</label>
              </>
            ) : (
              <span className="text-slate-600">Conta Google não conectada.</span>
            )}
            {c.meetClientId && c.meetClientSecret && (
              <Link href="/reunioes/google/conectar" prefetch={false} className="botao-secundario">{c.meetRefreshToken ? "Conectar outra conta" : "Conectar conta Google"}</Link>
            )}
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-5">
          <h3 className="font-medium">Reunião online: robô participante</h3>
          <p className="text-xs text-slate-500">Um participante entra pelo link (Meet, Zoom, Teams), grava e transcreve. Usa o serviço Recall.ai, contratado à parte (cerca de US$ 0,65 por hora).</p>
          <Modos
            nome="roboModo"
            atual={c.roboModo}
            textos={{ DESATIVADA: "Desligado", SIMULACAO: "Simulação (para conhecer o fluxo)", ATIVA: "Ligado, com a chave da Câmara" }}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <CampoSegredo nome="roboChave" rotulo="Chave da API do Recall.ai" guardado={!!c.roboChave} />
            <div>
              <label className="rotulo" htmlFor="roboNome">Nome do robô na reunião</label>
              <input id="roboNome" name="roboNome" defaultValue={c.roboNome ?? ""} placeholder={PADROES.roboNome} className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="roboRegiao">Região da conta</label>
              <input id="roboRegiao" name="roboRegiao" defaultValue={c.roboRegiao ?? ""} placeholder={PADROES.roboRegiao} className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="roboCusto">Custo por hora (US$)</label>
              <input id="roboCusto" name="roboCusto" defaultValue={num(c.roboCustoHoraUsd) ?? ""} placeholder={String(PADROES.roboCustoHoraUsd)} className="campo" />
            </div>
          </div>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-5">
          <h3 className="font-medium">Resultado das proposições da pauta</h3>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="pautaPelaAta" defaultChecked={c.pautaPelaAta} className="mt-1" />
            <span>
              Sugerir o resultado pelas votações da ata (aprovada, rejeitada ou adiada). A secretaria sempre confere antes de valer.
              <span className="block text-slate-600">Desligado, a secretaria escolhe o resultado de cada proposição à mão, na tela da reunião.</span>
            </span>
          </label>
        </div>

        <div className="space-y-2 border-t border-slate-100 pt-5">
          <h3 className="font-medium">Modelo da ata</h3>
          <p className="text-xs text-slate-500">A IA escreve a ata seguindo este modelo. Cole aqui a estrutura de uma ata da Câmara. Em branco, usa o modelo padrão.</p>
          <textarea name="modeloAta" rows={12} defaultValue={c.modeloAta ?? ""} placeholder={MODELO_ATA_PADRAO} className="campo font-serif" />
          <label className="rotulo" htmlFor="instrucoesAta">Regras de redação da ata (opcional)</label>
          <textarea id="instrucoesAta" name="instrucoesAta" rows={3} defaultValue={c.instrucoesAta ?? ""} placeholder="Ex.: falas resumidas em no máximo 3 linhas; citar o número do requerimento sempre." className="campo" />
        </div>

        <button className="botao-secundario">Salvar reuniões e atas</button>
      </form>
    </section>
  );
}
