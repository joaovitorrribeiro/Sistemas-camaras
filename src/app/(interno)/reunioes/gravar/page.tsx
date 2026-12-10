import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { podeGerenciarReunioes } from "@/lib/permissoes";
import { GravadorReuniao } from "@/components/reunioes/GravadorReuniao";

export default async function Gravar({ searchParams }: PageProps<"/reunioes/gravar">) {
  const sessao = await exigirSessao();
  if (!podeGerenciarReunioes(sessao)) redirect("/reunioes");
  const { modo } = await searchParams;
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId }, select: { reuniaoAbaNavegador: true } });
  const aba = modo === "aba" && camara.reuniaoAbaNavegador;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link href="/reunioes" className="text-sm text-marca hover:underline">← Reuniões</Link>
        <h1 className="mt-1 text-2xl font-semibold">{aba ? "Gravar reunião online (aba do navegador)" : "Gravar reunião presencial"}</h1>
        <p className="text-sm text-slate-600">
          {aba
            ? "Grava o som da aba do Meet, Zoom ou Teams junto com o seu microfone. Sem custo extra e sem instalar nada."
            : "Use o celular no plenário. O áudio fica guardado no aparelho enquanto grava e é enviado sozinho; se a internet cair, ele espera e envia quando ela voltar."}
        </p>
      </div>
      <GravadorReuniao modo={aba ? "aba" : "celular"} />
      {camara.reuniaoAbaNavegador && (
        <p className="text-sm text-slate-600">
          {aba ? <Link href="/reunioes/gravar" className="text-marca hover:underline">Gravar presencial pelo celular</Link> : <Link href="/reunioes/gravar?modo=aba" className="text-marca hover:underline">A reunião é online? Grave a aba do navegador</Link>}
        </p>
      )}
    </div>
  );
}
