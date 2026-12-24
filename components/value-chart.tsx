"use client";
import { useMemo, useState } from "react";
import { TYPICAL, cost } from "@/lib/compare";
import { money, px } from "@/lib/format";
import { LABS, labById } from "@/lib/labs";
import type { LabId, Model } from "@/lib/types";
import { LabKey, labColor } from "./lab-key";

type M = Pick<Model, "id" | "lab" | "name" | "price" | "epoch">;
const W = 1120, H = 480, P = { top: 34, right: 30, bottom: 62, left: 48 };

/** Score against price. The line is the best score available at each price. */
export function ValueChart({ models, chosen, onToggle }: { models: M[]; chosen: string[]; onToggle: (id: string) => void }) {
  const [lab, setLab] = useState<LabId | null>(null);
  const [picked, setPicked] = useState<string | null>(null);

  const g = useMemo(() => {
    const points = models.flatMap((m) => (m.price && m.epoch ? [{ m, price: cost(m.price, TYPICAL) / 4, score: m.epoch.value }] : []));
    const prices = points.map((p) => p.price), scores = points.map((p) => p.score);
    const l0 = Math.log10(Math.min(...prices)) - 0.08, l1 = Math.log10(Math.max(...prices)) + 0.08;
    const lo = Math.floor(Math.min(...scores) / 10) * 10, hi = Math.ceil((Math.max(...scores) + 2) / 10) * 10;
    const x = (v: number) => px(P.left + ((Math.log10(v) - l0) / (l1 - l0)) * (W - P.left - P.right));
    const y = (v: number) => px(H - P.bottom - ((v - lo) / (hi - lo)) * (H - P.top - P.bottom));
    const best: typeof points = [];
    for (const p of [...points].sort((a, b) => a.price - b.price || b.score - a.score)) if (!best.length || p.score > best.at(-1)!.score) best.push(p);
    const line = best.map((p, i) => `${i ? `H${x(p.price)}V` : `M${x(p.price)} `}${y(p.score)}`).join("") + `H${W - P.right}`;
    const ticks = [0.01, 0.1, 1, 10, 100].filter((t) => Math.log10(t) > l0 && Math.log10(t) < l1);
    return { points, x, y, best: new Set(best), line, ticks, rows: Array.from({ length: (hi - lo) / 10 + 1 }, (_, i) => lo + i * 10) };
  }, [models]);

  const labs = LABS.filter((l) => g.points.some((p) => p.m.lab === l.id));
  const show = g.points.find((p) => p.m.id === picked);
  const ordered = [...g.points].sort((a, b) => Number(chosen.includes(a.m.id)) - Number(chosen.includes(b.m.id)) || Number(a.m.lab === lab) - Number(b.m.lab === lab));

  return (
    <figure className="sheet p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <figcaption className="max-w-[52ch]">
          <h2>Score against price</h2>
          <p className="mt-1.5 text-soft">Higher is more capable, further left is cheaper. The line shows the best score you can get at each price. Select a dot to add it to the comparison.</p>
        </figcaption>
        <div aria-live="polite" className="min-h-[4.6rem] min-w-64">
          {show ? (
            <>
              <p className="font-semibold">{show.m.name}</p>
              <p className="text-sm text-soft">{labById[show.m.lab].name}, score {show.score.toFixed(0)}</p>
              <p className="text-sm">{money(show.m.price!.input)} in, {money(show.m.price!.output)} out</p>
            </>
          ) : <p className="text-sm text-soft">Point at a dot to see the model.</p>}
        </div>
      </div>
      <div className="-mx-4 mt-3 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full min-w-[44rem]" role="group" aria-label={`Score and price of ${g.points.length} models`}>
          {g.rows.map((v) => (
            <g key={v}>
              <line x1={P.left} x2={W - P.right} y1={g.y(v)} y2={g.y(v)} stroke="var(--line)" />
              <text x={P.left - 10} y={g.y(v) + 4} textAnchor="end" className="axis" fill="var(--soft)">{v}</text>
            </g>
          ))}
          {g.ticks.map((t) => <text key={t} x={g.x(t)} y={H - P.bottom + 24} textAnchor="middle" className="axis" fill="var(--soft)">{money(t)}</text>)}
          <text x={(W + P.left) / 2} y={H - 8} textAnchor="middle" className="axis" fill="var(--soft)">Typical price per million tokens, three in for each one out. Each step is ten times dearer.</text>
          <path d={g.line} fill="none" stroke="var(--ink)" strokeOpacity="0.5" strokeWidth="2.5" strokeLinejoin="round" />
          {ordered.map((p) => {
            const on = chosen.includes(p.m.id), here = picked === p.m.id;
            const x = g.x(p.price), y = g.y(p.score), right = x > W - 190;
            const toggle = () => onToggle(p.m.id);
            return (
              <g key={p.m.id} role="button" tabIndex={0} aria-pressed={on} className="cursor-pointer" aria-label={`${p.m.name}, ${labById[p.m.lab].name}, score ${p.score.toFixed(0)}, typical price ${money(p.price)}`}
                onClick={toggle} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }} onPointerEnter={() => setPicked(p.m.id)} onFocus={() => setPicked(p.m.id)}>
                <circle cx={x} cy={y} r="13" fill="transparent" />
                <circle cx={x} cy={y} r={on || here ? 9 : g.best.has(p) ? 7.5 : 5.5} fill={labColor(p.m.lab)} opacity={lab && p.m.lab !== lab && !on ? 0.12 : 1} stroke={on || here ? "var(--ink)" : "var(--sheet)"} strokeWidth={on || here ? 2.5 : 1.5} />
                {on && <text x={x + (right ? -15 : 15)} y={y - 10} textAnchor={right ? "end" : "start"} className="axis" fill="var(--ink)" stroke="var(--sheet)" strokeWidth="4" paintOrder="stroke" fontWeight="600">{p.m.name}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      <LabKey labs={labs} selected={lab} onSelect={setLab} />
    </figure>
  );
}
