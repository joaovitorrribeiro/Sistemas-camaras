import { redirect } from "next/navigation";
import { lerSessao } from "@/lib/sessao";

export default async function Inicio() {
  const sessao = await lerSessao();
  redirect(sessao ? "/proposicoes" : "/login");
}
