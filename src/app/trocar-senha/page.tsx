import Link from "next/link";
import { exigirSessao } from "@/lib/sessao";
import { FormularioTrocarSenha } from "./FormularioTrocarSenha";

export default async function PaginaTrocarSenha() {
  const sessao = await exigirSessao();
  const primeiroAcesso = !!sessao.trocarSenha;
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-4">
        <div>
          <h1 className="text-xl font-semibold text-marca">{primeiroAcesso ? "Crie a sua senha" : "Trocar minha senha"}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {primeiroAcesso
              ? `Olá, ${sessao.nome}. Você entrou com uma senha provisória; crie agora a sua senha pessoal.`
              : "Informe a senha atual e a nova senha."}
          </p>
        </div>
        <FormularioTrocarSenha pedirAtual={!primeiroAcesso} />
        {!primeiroAcesso && <Link href="/proposicoes" className="block text-center text-sm text-marca hover:underline">Voltar</Link>}
      </div>
    </main>
  );
}
