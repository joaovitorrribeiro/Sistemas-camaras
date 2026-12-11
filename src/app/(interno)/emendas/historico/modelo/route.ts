import { lerSessao } from "@/lib/sessao";
import { gerarCsv } from "@/lib/csv";
import { COLUNAS_HISTORICO } from "@/lib/historico-emendas";

// Modelo da planilha de emendas de anos anteriores, com uma linha de exemplo
export async function GET() {
  const sessao = await lerSessao();
  if (!sessao) return new Response("Faça login", { status: 401 });
  const ano = new Date().getFullYear() - 1;
  const csv = gerarCsv(COLUNAS_HISTORICO, [
    [ano, "Nome do vereador", "PSD", "12", "Aquisição de equipamentos para a UBS Centro", "50000,00", "Individual", "Saúde", "Concluída", "Fundo Municipal de Saúde", "50000,00", "50000,00", "50000,00"],
  ]);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="emendas-anos-anteriores.csv"`,
    },
  });
}
