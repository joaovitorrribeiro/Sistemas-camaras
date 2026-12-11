import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { exigirSessao } from "@/lib/sessao";
import { gerenciaEmendas, podeCriarEmenda } from "@/lib/permissoes";
import { FormularioEmenda } from "@/components/FormularioEmenda";
import { criarEmenda } from "../acoes";
import { opcoesDoFormulario, valoresVazios } from "../valores";

export default async function NovaEmenda() {
  const sessao = await exigirSessao();
  if (!podeCriarEmenda(sessao)) redirect("/emendas");

  const vereadores = await prisma.vereador.findMany({
    where: {
      camaraId: sessao.camaraId,
      ativo: true,
      ...(gerenciaEmendas(sessao) ? {} : { id: sessao.vereadorId ?? "-" }),
    },
    orderBy: { nome: "asc" },
  });
  const camara = await prisma.camara.findUniqueOrThrow({ where: { id: sessao.camaraId }, select: { numeracaoEmendas: true, emendaCamposPntp: true, declaracaoNaoVinculo: true, municipio: true, uf: true, cnpjMunicipio: true } });

  return (
    <div className="space-y-6">
      <div>
        <Link href="/emendas" className="text-sm text-marca hover:underline">← Emendas</Link>
        <h1 className="mt-2 text-2xl font-semibold">Nova emenda</h1>
        <p className="text-sm text-slate-600">
          Os números ao lado dos campos indicam o inciso do art. 7º da IN TCE-MG 05/2025. Você pode salvar
          incompleto e completar depois.
        </p>
      </div>
      <div className="cartao">
        <FormularioEmenda
          acao={criarEmenda}
          valores={valoresVazios(new Date().getFullYear() + 1, vereadores.length === 1 ? vereadores[0].id : "")}
          vereadores={vereadores}
          textoBotao="Cadastrar emenda"
          numeroManual={camara.numeracaoEmendas === "MANUAL"}
          opcoes={opcoesDoFormulario(camara)}
        />
      </div>
    </div>
  );
}
