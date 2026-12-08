"use client";

import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Agrupamento } from "@/lib/transparencia";

// Rampa de um só tom (azul): claro = aprovado, escuro = pago.
const COR_APROVADO = "#84b9f3";
const COR_PAGO = "#1b64be";
const TEXTO_SECUNDARIO = "#5b6573";
const GRADE = "#e5e8ec";

const reais = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const reaisCurto = (v: number) =>
  v >= 1_000_000 ? `R$ ${(v / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi` : `R$ ${Math.round(v / 1000)} mil`;

function Dica({ active, payload, label }: { active?: boolean; payload?: { name: string; value: number; color: string }[]; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-slate-200 bg-white px-3 py-2 text-xs shadow">
      <p className="mb-1 font-medium text-slate-800">{label}</p>
      {payload.map((p) => (
        <p key={p.name} className="flex items-center gap-2 text-slate-700">
          <span className="inline-block h-2 w-2 rounded-sm" style={{ background: p.color }} />
          {p.name}: <span className="tabular-nums">{reais(p.value)}</span>
        </p>
      ))}
    </div>
  );
}

/** Barras horizontais de aprovado x pago por grupo (vereador, área, região). */
export function GraficoAprovadoPago({ dados, mostrarPago = true }: { dados: Agrupamento[]; mostrarPago?: boolean }) {
  const altura = Math.max(160, dados.length * 44 + 60);
  return (
    <ResponsiveContainer width="100%" height={altura}>
      <BarChart data={dados} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }} barGap={2} barCategoryGap="28%">
        <CartesianGrid horizontal={false} stroke={GRADE} />
        <XAxis type="number" tickFormatter={reaisCurto} tick={{ fill: TEXTO_SECUNDARIO, fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis type="category" dataKey="nome" width={190} tick={{ fill: TEXTO_SECUNDARIO, fontSize: 12 }} axisLine={false} tickLine={false} />
        <Tooltip content={<Dica />} cursor={{ fill: "rgba(31,78,121,0.06)" }} />
        {mostrarPago && (
          <Legend verticalAlign="top" align="left" iconType="square" wrapperStyle={{ fontSize: 12, color: TEXTO_SECUNDARIO, paddingBottom: 8 }} />
        )}
        <Bar dataKey="aprovado" name="Aprovado" fill={mostrarPago ? COR_APROVADO : COR_PAGO} radius={[0, 4, 4, 0]} />
        {mostrarPago && <Bar dataKey="pago" name="Pago" fill={COR_PAGO} radius={[0, 4, 4, 0]} />}
      </BarChart>
    </ResponsiveContainer>
  );
}
