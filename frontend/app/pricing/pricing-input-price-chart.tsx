"use client";

import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from "recharts";
import { TIER_COLORS } from "@/lib/supabase";

export type BarDatum = {
  name: string;
  fullName: string;
  company: string;
  input: number;
  output: number;
  tier: string;
};

function truncateModelLabel(raw: string, maxLen: number) {
  const t = raw.trim();
  if (t.length <= maxLen) return t;
  return `${t.slice(0, Math.max(0, maxLen - 1))}…`;
}

function ModelYAxisTick(props: {
  x: number;
  y: number;
  payload?: { value?: string };
  narrow: boolean;
}) {
  const { x, y, payload, narrow } = props;
  const raw = String(payload?.value ?? "");
  const maxLen = narrow ? 18 : 20;
  const text = truncateModelLabel(raw, maxLen);
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={0}
        dy={4}
        textAnchor="end"
        fill="rgba(255,255,255,0.72)"
        fontSize={10}
        className="font-sans"
        style={{ pointerEvents: "none" }}
      >
        {text}
      </text>
    </g>
  );
}

function InputPriceTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ value?: number; payload?: BarDatum }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const v = payload[0]?.value;
  const row = payload[0]?.payload;
  const title = row?.fullName ?? label ?? "";
  if (v == null || Number.isNaN(Number(v))) return null;
  return (
    <div
      className="rounded-lg border border-white/[0.08] px-3 py-2 text-xs shadow-xl"
      style={{ background: "rgba(5,5,5,0.95)", boxShadow: "0 10px 40px rgba(0,0,0,0.5)" }}
    >
      <p className="font-semibold leading-snug text-white">{title}</p>
      <p className="mt-1 text-white">
        <span className="font-medium">${Number(v).toFixed(2)}/1M</span>
        <span className="ml-1.5 text-zinc-400">input</span>
      </p>
    </div>
  );
}

export function PricingInputPriceChart({
  barData,
  isNarrowChart,
}: {
  barData: BarDatum[];
  isNarrowChart: boolean;
}) {
  return (
    <div className="flex w-full min-w-0 items-stretch gap-0 sm:gap-1">
      <div
        className="flex w-5 shrink-0 flex-col items-center justify-center self-stretch border-r border-white/[0.06] pr-1 sm:w-7 sm:pr-2"
        aria-hidden
      >
        <span className="select-none text-[9px] font-medium uppercase tracking-[0.2em] text-zinc-500 [writing-mode:vertical-rl] rotate-180 sm:text-[10px]">
          Model
        </span>
      </div>
      <div className="min-w-0 flex-1 overflow-visible">
        <ResponsiveContainer
          width="100%"
          height={isNarrowChart ? Math.min(560, Math.max(300, barData.length * 34)) : 320}
        >
          <BarChart
            data={barData}
            layout="vertical"
            margin={
              isNarrowChart
                ? { top: 10, right: 10, left: 8, bottom: 44 }
                : { top: 12, right: 18, left: 14, bottom: 40 }
            }
            barCategoryGap={isNarrowChart ? "18%" : "20%"}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" horizontal={false} />
            <XAxis
              type="number"
              domain={[0, 6]}
              ticks={[0, 2, 4, 6]}
              tick={{ fill: "rgba(255,255,255,0.45)", fontSize: isNarrowChart ? 10 : 11 }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `$${Number(v).toFixed(2)}`}
              tickMargin={6}
              label={{
                value: "Input price ($/1M tokens)",
                position: "insideBottom",
                offset: isNarrowChart ? -6 : -4,
                fill: "rgba(255,255,255,0.45)",
                fontSize: isNarrowChart ? 10 : 11,
              }}
            />
            <YAxis
              type="category"
              dataKey="name"
              width={isNarrowChart ? 128 : 168}
              tick={(tickProps) => <ModelYAxisTick {...tickProps} narrow={isNarrowChart} />}
              axisLine={false}
              tickLine={false}
              interval={0}
              tickMargin={6}
            />
            <Tooltip content={InputPriceTooltip} cursor={{ fill: "rgba(255,255,255,0.06)" }} />
            <Bar dataKey="input" radius={[0, 4, 4, 0]} maxBarSize={isNarrowChart ? 24 : 34}>
              {barData.map((entry, i) => (
                <Cell key={i} fill={TIER_COLORS[entry.tier] ?? "#6272f1"} fillOpacity={0.8} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
