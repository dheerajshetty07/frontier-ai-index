"use client";

import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip,
} from "recharts";
import type { Company } from "@/lib/supabase";
import { computeAgiScore } from "@/lib/supabase";
import { cleanCompanyDisplayName } from "@/lib/country-display";
import { AXES } from "./agi-axes";

export type ScoredCompany = Company & {
  scores: ReturnType<typeof computeAgiScore>;
};

export function AgiBreakdownCard({ company }: { company: ScoredCompany }) {
  const radarData = AXES.map(({ key, label }) => ({
    axis: label,
    value: company.scores[key as keyof typeof company.scores] as number,
    fullMark: 5,
  }));

  return (
    <div className="rounded-2xl border border-white/[0.04] bg-[#050505] p-6">
      <h2 className="mb-1 font-display text-sm font-semibold text-[#e8e6e3]">
        {cleanCompanyDisplayName(company.Company)} — breakdown
      </h2>
      <p className="mb-4 text-xs text-zinc-600">{company.Tier}</p>
      <ResponsiveContainer width="100%" height={260}>
        <RadarChart data={radarData}>
          <PolarGrid stroke="rgba(255,255,255,0.04)" />
          <PolarAngleAxis
            dataKey="axis"
            tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 12 }}
          />
          <Radar
            name={company.Company}
            dataKey="value"
            stroke="#6272f1"
            fill="#6272f1"
            fillOpacity={0.2}
            strokeWidth={2}
          />
          <Tooltip
            contentStyle={{ background: "#050505", border: "1px solid rgba(255,255,255,0.04)", borderRadius: 8, fontSize: 12, color: "#e8e6e3" }}
            itemStyle={{ color: "#e8e6e3" }}
            formatter={(v: number) => [`${v} / 5`, ""]}
          />
        </RadarChart>
      </ResponsiveContainer>

      <div className="mt-2 grid grid-cols-5 gap-2">
        {AXES.map(({ key, label, icon: Icon, color }) => (
          <div key={key} className="text-center">
            <Icon size={14} className="mx-auto mb-1" style={{ color }} />
            <div className="font-display text-lg font-semibold text-[#f4f1ec]">{company.scores[key as keyof typeof company.scores]}</div>
            <div className="text-xs text-zinc-600">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
