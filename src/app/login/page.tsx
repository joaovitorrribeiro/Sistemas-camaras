import { FormularioLogin } from "./FormularioLogin";

export default function PaginaLogin() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="cartao w-full max-w-sm">
        <h1 className="text-xl font-semibold text-marca">Câmara Transparente</h1>
        <p className="mb-6 mt-1 text-sm text-slate-600">Emendas, transparência e assistente legislativo</p>
        <FormularioLogin />
      </div>
    </main>
  );
}
