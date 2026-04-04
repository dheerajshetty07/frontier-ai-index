"use client";

import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";

const CHART_COLORS = ["#6272f1", "#22d3ee", "#f59e0b", "#34d399", "#a78bfa", "#fb7185", "#60a5fa", "#fbbf24", "#4ade80", "#e879f9"];

export function ValuationAreaChart({
  chartData,
  top10,
}: {
  chartData: Record<string, unknown>[];
  top10: string[];
}) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          {top10.map((name, i) => (
            <linearGradient key={name} id={`grad${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={CHART_COLORS[i]} stopOpacity={0.3} />
              <stop offset="95%" stopColor={CHART_COLORS[i]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
        <XAxis dataKey="date" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}B`} />
        <Tooltip
          contentStyle={{ background: "rgba(5,5,5,0.95)", border: "1px solid rgba(255,255,255,0.08)", borderRadius: 8, fontSize: 12, boxShadow: "0 10px 40px rgba(0,0,0,0.5)" }}
          labelStyle={{ color: "rgba(255,255,255,0.9)", fontWeight: 500, marginBottom: 4 }}
          formatter={(v: number) => [`$${v.toFixed(0)}B`, ""]}
        />
        <Legend wrapperStyle={{ fontSize: 11, color: "rgba(255,255,255,0.5)" }} />
        {top10.map((name, i) => (
          <Area key={name} type="monotone" dataKey={name} stroke={CHART_COLORS[i]} fill={`url(#grad${i})`} strokeWidth={1.5} dot={false} />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  );
}
