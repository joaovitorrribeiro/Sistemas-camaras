import { prisma } from "@/lib/db";
import type { Sessao } from "@/lib/sessao";
import { formatarDataHora } from "@/lib/rotulos";
import { mascararCpf } from "@/lib/assinatura/cms";
import { configGovbr, hashConteudo, podeAssinar } from "@/lib/assinatura/servico";
import { iniciarAssinaturaGovbr } from "@/app/(interno)/proposicoes/[id]/assinatura/acoes";
import { EnvioPdfAssinado } from "./EnvioPdfAssinado";

const METODOS = { GOVBR: "Gov.br (integrado)", MANUAL: "Gov.br (PDF enviado)", SIMULACAO: "Simulação, sem valor jurídico" } as const;

interface Props {
  sessao: Sessao;
  proposicao: { id: string; autorId: string; situacao: string; ementa: string; texto: string; camaraId: string; assinaturaOficialId: string | null };
  aviso?: { resultado?: string; motivo?: string };
}

/** Bloco "Assinatura" da proposição: PDF, assinatura integrada com o Gov.br e envio do PDF assinado (plano B). */
export async function PainelAssinatura({ sessao, proposicao: p, aviso }: Props) {
  const [assinaturas, camara] = await Promise.all([
    prisma.assinaturaProposicao.findMany({ where: { proposicaoId: p.id }, include: { usuario: { select: { nome: true } } }, orderBy: { criadaEm: "desc" } }),
    prisma.camara.findUniqueOrThrow({ where: { id: p.camaraId } }),
  ]);
  const pode = podeAssinar(sessao, p);
  const hashAtual = hashConteudo(p);
  const integrada = camara.govbrModo === "SIMULACAO" ? { pronta: true } : "config" in configGovbr(camara) ? { pronta: true } : { pronta: false };

  return (
    <div className="cartao space-y-5">
      <div>
        <h2 className="font-semibold">Assinatura</h2>
        <p className="text-sm text-slate-600">Gere o PDF do documento e assine com a conta Gov.br (nível prata ou ouro).</p>
      </div>

      {aviso?.resultado === "ok" && (
        <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">Documento assinado. O PDF assinado está na lista abaixo.</p>
      )}
      {aviso?.resultado === "erro" && (
        <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{aviso.motivo || "Não foi possível assinar."}</p>
      )}

      {assinaturas.length > 0 && (
        <ul className="divide-y divide-slate-100 rounded-md border border-slate-200 text-sm">
          {assinaturas.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
              <span className="font-medium">{a.signatarioNome ?? a.usuario.nome}</span>
              {mascararCpf(a.signatarioCpf) && <span className="text-slate-500">CPF {mascararCpf(a.signatarioCpf)}</span>}
              <span className="text-slate-500">{formatarDataHora(a.criadaEm)} · {METODOS[a.metodo]}</span>
              {a.id === p.assinaturaOficialId && (
                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-xs font-medium text-emerald-900">documento oficial do protocolo</span>
              )}
              {a.id !== p.assinaturaOficialId && a.hashConteudo !== hashAtual && (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-900">o texto mudou depois desta assinatura</span>
              )}
              <a href={`/arquivos/${a.arquivoId}`} target="_blank" className="ml-auto text-marca hover:underline">Abrir PDF assinado</a>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <a href={`/proposicoes/${p.id}/pdf`} className="botao-secundario">Baixar PDF</a>
        {pode && integrada.pronta && (
          <form action={iniciarAssinaturaGovbr.bind(null, p.id)}>
            <button className="botao">Assinar com Gov.br</button>
          </form>
        )}
        {pode && !integrada.pronta && (
          <span className="text-sm text-slate-500">
            A assinatura integrada com o Gov.br ainda não foi ativada nesta Câmara{sessao.perfil === "ADMIN" || sessao.perfil === "SECRETARIA" ? " (veja em Base da Câmara)" : ""}. Use a opção abaixo.
          </span>
        )}
      </div>
      {camara.govbrModo === "SIMULACAO" && pode && (
        <p className="text-xs text-amber-800">Modo simulação ligado: o botão “Assinar com Gov.br” usa uma tela de teste e gera assinatura sem valor jurídico.</p>
      )}
      <p className="text-xs text-slate-500">
        Salve o texto antes de assinar: o PDF sai com a versão salva. Ao protocolar, a assinatura da versão salva vira o documento oficial.
        {camara.exigirAssinaturaProtocolo && p.situacao === "RASCUNHO" && <strong className="text-slate-700"> Nesta Câmara, só é possível protocolar depois de assinar.</strong>}
      </p>

      {pode && (
        <details className="rounded-md border border-slate-200 px-4 py-3">
          <summary className="cursor-pointer text-sm font-medium">Assinar pelo site do Gov.br e enviar o PDF assinado</summary>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-slate-700">
            <li>Clique em <strong>Baixar PDF</strong>.</li>
            <li>
              Abra o assinador do Gov.br em{" "}
              <a href="https://assinador.iti.br" target="_blank" rel="noopener noreferrer" className="text-marca underline">assinador.iti.br</a>,
              entre com sua conta e assine o arquivo baixado.
            </li>
            <li>Baixe o PDF assinado que o Gov.br devolve e envie aqui:</li>
          </ol>
          <div className="mt-3">
            <EnvioPdfAssinado proposicaoId={p.id} />
          </div>
        </details>
      )}
    </div>
  );
}
