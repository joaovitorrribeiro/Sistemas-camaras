import { prisma } from "@/lib/db";
import { maiorSequencial } from "@/lib/emendas";
import { salvarNumeracaoEmendas } from "@/app/(interno)/configuracoes/acoes-camara";

/** Base da Câmara: numeração das emendas, automática ou manual (como no protocolo). */
export async function ConfigNumeracaoEmendas({ camaraId, modo }: { camaraId: string; modo: "AUTOMATICA" | "MANUAL" }) {
  const anoAtual = new Date().getFullYear();
  const exercicios = [anoAtual, anoAtual + 1];
  const [ultimos, emendas] = await Promise.all([
    prisma.ultimoNumeroEmenda.findMany({ where: { camaraId, exercicio: { in: exercicios } } }),
    prisma.emenda.findMany({ where: { camaraId, exercicio: { in: exercicios } }, select: { exercicio: true, codigo: true } }),
  ]);

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Numeração das emendas</h2>
        <p className="text-sm text-slate-600">Como as emendas recebem o número do código (EMD-ano-número) ao serem cadastradas.</p>
      </div>
      <form action={salvarNumeracaoEmendas} className="cartao space-y-4">
        <fieldset className="space-y-2">
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="modo" value="AUTOMATICA" defaultChecked={modo === "AUTOMATICA"} className="mt-1" />
            <span><span className="font-medium">Automática</span>: o sistema dá o próximo número do exercício.</span>
          </label>
          <label className="flex items-start gap-2 text-sm">
            <input type="radio" name="modo" value="MANUAL" defaultChecked={modo === "MANUAL"} className="mt-1" />
            <span><span className="font-medium">Manual</span>: quem cadastra digita o número da emenda. Útil quando a Câmara começa a usar o sistema com a numeração já andando.</span>
          </label>
        </fieldset>
        <div>
          <p className="rotulo">Último número de emenda já usado, fora do sistema (opcional)</p>
          <p className="mb-2 text-xs text-slate-500">Na numeração automática, o sistema continua a partir daqui. Ex.: se a última emenda do exercício foi a 40, informe 40 e a próxima será a 41.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {exercicios.map((ex) => {
              const maior = maiorSequencial(emendas.filter((e) => e.exercicio === ex).map((e) => e.codigo));
              return (
                <div key={ex}>
                  <input type="hidden" name="exercicios" value={ex} />
                  <label className="text-sm text-slate-700" htmlFor={`ultimo_${ex}`}>Exercício {ex}</label>
                  <input id={`ultimo_${ex}`} name={`ultimo_${ex}`} type="number" min={0} defaultValue={ultimos.find((u) => u.exercicio === ex)?.ultimo ?? ""} className="campo" />
                  {maior ? <p className="mt-0.5 text-xs text-slate-500">Maior no sistema: {maior}</p> : null}
                </div>
              );
            })}
          </div>
        </div>
        <button className="botao-secundario">Salvar numeração das emendas</button>
      </form>
    </section>
  );
}
