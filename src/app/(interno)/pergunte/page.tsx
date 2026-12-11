import { redirect } from "next/navigation";
import { exigirSessao } from "@/lib/sessao";
import { podePerguntarIa } from "@/lib/permissoes";
import { situacaoCota } from "@/lib/ia/executar";
import { PERGUNTAS_EXEMPLO, TEMAS_ACEITOS } from "@/lib/ia/pergunte";
import { prisma } from "@/lib/db";
import { ChatPergunte } from "@/components/ChatPergunte";

export default async function Pergunte() {
  const sessao = await exigirSessao();
  if (!podePerguntarIa(sessao)) redirect("/proposicoes");
  const [cota, normas] = await Promise.all([
    situacaoCota(sessao),
    prisma.documentoReferencia.count({ where: { camaraId: sessao.camaraId, ativo: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Pergunte à IA</h1>
        <p className="text-sm text-slate-600">
          Tire dúvidas sobre administração pública e o trabalho da Câmara. A IA responde só perguntas desses temas.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <ChatPergunte usoInicial={{ usadas: cota.usadasUsuario, cota: cota.cotaUsuario }} exemplos={[...PERGUNTAS_EXEMPLO]} />
        <aside className="space-y-4">
          <div className="cartao space-y-2">
            <h2 className="font-semibold">O que você pode perguntar</h2>
            <ul className="list-disc space-y-1 pl-4 text-sm text-slate-700">
              {TEMAS_ACEITOS.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
          <div className="cartao space-y-2 text-sm text-slate-600">
            <p>
              {normas > 0
                ? `A IA usa as ${normas} norma(s) cadastrada(s) pela Câmara (Regimento, Lei Orgânica etc.) e cita o artigo.`
                : "A Câmara ainda não cadastrou Regimento e Lei Orgânica. A IA responde pela legislação geral e avisa quando depende da norma local."}
            </p>
            <p>As respostas são orientativas e não substituem parecer do jurídico ou do controle interno.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
