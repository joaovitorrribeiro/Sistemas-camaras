import { prisma } from "@/lib/db";
import { ESTRUTURA_SUGERIDA } from "@/lib/modelos";
import { alternarModeloProprio, excluirModeloProprio, salvarModeloProprio } from "@/app/(interno)/configuracoes/acoes-camara";
import { FormularioModeloProprio } from "./FormularioModeloProprio";

/** Base da Câmara: modelos de documento criados pela própria Câmara (tipo "Outros"). */
export async function ModelosProprios({ camaraId }: { camaraId: string }) {
  const [modelos, usos] = await Promise.all([
    prisma.modeloDocumento.findMany({ where: { camaraId, tipo: "OUTRO" }, orderBy: [{ ativo: "desc" }, { nome: "asc" }] }),
    prisma.proposicao.groupBy({ by: ["nomeTipo"], where: { camaraId, tipo: "OUTRO" }, _count: { _all: true } }),
  ]);
  const usados = (nome: string) => usos.find((u) => u.nomeTipo === nome)?._count._all ?? 0;

  return (
    <div className="space-y-4">
      <h3 className="pt-2 font-semibold">Modelos próprios da Câmara</h3>
      {modelos.length === 0 && <p className="text-sm text-slate-500">Nenhum ainda. Crie abaixo um modelo para outro tipo de documento.</p>}
      {modelos.map((m) => {
        const qtd = usados(m.nome);
        return (
          <details key={m.id} className="cartao">
            <summary className="cursor-pointer font-medium">
              {m.nome}
              <span className="ml-2 text-xs font-normal text-slate-500">
                {m.ativo ? "em uso" : "desativado"} · {qtd} documento{qtd === 1 ? "" : "s"}
              </span>
            </summary>
            <form action={salvarModeloProprio.bind(null, m.id)} className="mt-4 space-y-3">
              <div>
                <label className="rotulo">Estrutura</label>
                <textarea name="estrutura" rows={12} defaultValue={m.estrutura} className="campo font-serif" />
              </div>
              <div>
                <label className="rotulo">Regras de redação desta Câmara</label>
                <textarea name="instrucoes" rows={3} defaultValue={m.instrucoes ?? ""} className="campo" />
              </div>
              <button className="botao-secundario">Salvar modelo</button>
            </form>
            <div className="mt-3 flex gap-4 border-t border-slate-100 pt-3 text-sm">
              <form action={alternarModeloProprio.bind(null, m.id)}>
                <button className="text-marca hover:underline">{m.ativo ? "Desativar (some de Nova proposição)" : "Reativar"}</button>
              </form>
              {qtd === 0 ? (
                <form action={excluirModeloProprio.bind(null, m.id)}>
                  <button className="text-red-700 hover:underline">Excluir</button>
                </form>
              ) : (
                <span className="text-slate-500">Já tem documentos: pode desativar, mas não excluir.</span>
              )}
            </div>
          </details>
        );
      })}
      <FormularioModeloProprio estruturaSugerida={ESTRUTURA_SUGERIDA} />
    </div>
  );
}
