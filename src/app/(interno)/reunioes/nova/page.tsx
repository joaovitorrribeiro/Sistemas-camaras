import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeConfigurarBase, podeGerenciarReunioes } from "@/lib/permissoes";
import { EnvioArquivosReuniao } from "@/components/reunioes/EnvioArquivosReuniao";
import { FormularioMeet, FormularioRobo } from "@/components/reunioes/FormulariosOnline";
import { PADROES } from "@/lib/reunioes/comum";

export default async function NovaReuniao() {
  const sessao = await exigirSessao();
  if (!podeGerenciarReunioes(sessao)) redirect("/reunioes");
  const c = await prisma.camara.findUniqueOrThrow({
    where: { id: sessao.camaraId },
    select: { reuniaoAbaNavegador: true, meetModo: true, meetRefreshToken: true, roboModo: true, roboNome: true },
  });
  const meetPronto = c.meetModo === "SIMULACAO" || (c.meetModo === "ATIVA" && !!c.meetRefreshToken);
  const nenhumaOnline = !c.reuniaoAbaNavegador && c.meetModo === "DESATIVADA" && c.roboModo === "DESATIVADA";

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <Link href="/reunioes" className="text-sm text-marca hover:underline">← Reuniões</Link>
        <h1 className="mt-1 text-2xl font-semibold">Nova reunião</h1>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Enviar gravação feita de outra forma</h2>
        <p className="text-sm text-slate-600">Áudio do gravador, vídeo da TV Câmara, áudio do WhatsApp... Depois do envio, é só transcrever e gerar a ata.</p>
        <EnvioArquivosReuniao />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Reunião online</h2>
        {c.reuniaoAbaNavegador && (
          <div className="cartao flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-medium">Gravar a aba do navegador</h3>
              <p className="text-sm text-slate-600">Sem custo: grava o som da aba do Meet, Zoom ou Teams enquanto você participa pelo computador.</p>
            </div>
            <Link href="/reunioes/gravar?modo=aba" className="botao-secundario">Gravar a aba</Link>
          </div>
        )}
        {c.meetModo !== "DESATIVADA" &&
          (meetPronto ? (
            <FormularioMeet simulacao={c.meetModo === "SIMULACAO"} />
          ) : (
            <p className="cartao text-sm text-slate-600">
              A busca no Google Meet está ligada, mas falta conectar a conta Google da Câmara
              {podeConfigurarBase(sessao) && <> em <Link href="/configuracoes#reunioes" className="text-marca hover:underline">Base da Câmara</Link></>}.
            </p>
          ))}
        {c.roboModo !== "DESATIVADA" && <FormularioRobo simulacao={c.roboModo === "SIMULACAO"} nomeRobo={c.roboNome || PADROES.roboNome} />}
        {nenhumaOnline && <p className="text-sm text-slate-600">Nenhuma opção de reunião online está ligada. Ligue em Base da Câmara.</p>}
      </section>
    </div>
  );
}
