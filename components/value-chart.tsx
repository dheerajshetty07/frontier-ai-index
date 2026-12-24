"use client";
import { useMemo, useState } from "react";
import { TYPICAL, cost } from "@/lib/compare";
import { money } from "@/lib/format";
import { LABS, labById } from "@/lib/labs";
import type { LabId, Model } from "@/lib/types";
import { LabKey, labColor } from "./lab-key";
import { nearest, place, type Box } from "./plot";

type M = Pick<Model, "id" | "lab" | "name" | "price" | "epoch">;
type Point = { m: M; price: number; score: number };
const WIDE: Box = { w: 1120, h: 480, top: 34, right: 30, bottom: 62, left: 48, phone: false };
const PHONE: Box = { w: 340, h: 330, top: 16, right: 10, bottom: 26, left: 28, phone: true };

type PlotProps = { points: Point[]; box: Box; lab: LabId | null; chosen: string[]; picked: string | null; onPick: (id: string) => void; onToggle: (id: string) => void };

function Plot({ points, box, lab, chosen, picked, onPick, onToggle }: PlotProps) {
  const g = useMemo(() => {
    const prices = points.map((p) => p.price), scores = points.map((p) => p.score);
    const l0 = Math.log10(Math.min(...prices)) - 0.08, l1 = Math.log10(Math.max(...prices)) + 0.08;
    const lo = Math.floor(Math.min(...scores) / 10) * 10, hi = Math.ceil((Math.max(...scores) + 2) / 10) * 10;
    const at = place(box);
    const x = (v: number) => at.x((Math.log10(v) - l0) / (l1 - l0));
    const y = (v: number) => at.y((v - lo) / (hi - lo));
    const best: Point[] = [];
    for (const p of [...points].sort((a, b) => a.price - b.price || b.score - a.score)) if (!best.length || p.score > best.at(-1)!.score) best.push(p);
    const line = best.map((p, i) => `${i ? `H${x(p.price)}V` : `M${x(p.price)} `}${y(p.score)}`).join("") + `H${box.w - box.right}`;
    const ticks = [0.01, 0.1, 1, 10, 100].filter((t) => Math.log10(t) > l0 && Math.log10(t) < l1);
    return { x, y, best: new Set(best), line, ticks, rows: Array.from({ length: (hi - lo) / 10 + 1 }, (_, i) => lo + i * 10) };
  }, [points, box]);

  const { phone } = box, axis = phone ? "axis-phone" : "axis";
  const size = phone ? { on: 6.5, best: 4.5, dot: 3.4 } : { on: 9, best: 7.5, dot: 5.5 };
  const ordered = [...points].sort((a, b) => Number(chosen.includes(a.m.id)) - Number(chosen.includes(b.m.id)) || Number(a.m.lab === lab) - Number(b.m.lab === lab));

  return (
    <svg viewBox={`0 0 ${box.w} ${box.h}`} className={phone ? "mx-auto block w-full max-w-[30rem]" : "block w-full min-w-[44rem]"} role="group" aria-label={`Score and price of ${points.length} models`}
      onClick={phone ? (e) => { const id = nearest(e, box, points.filter((p) => !lab || p.m.lab === lab || chosen.includes(p.m.id)).map((p) => ({ x: g.x(p.price), y: g.y(p.score), item: p.m.id }))); if (id) onPick(id); } : undefined}>
      {g.rows.map((v) => (
        <g key={v}>
          <line x1={box.left} x2={box.w - box.right} y1={g.y(v)} y2={g.y(v)} stroke="var(--line)" />
          <text x={box.left - (phone ? 6 : 10)} y={g.y(v) + 4} textAnchor="end" className={axis} fill="var(--soft)">{v}</text>
        </g>
      ))}
      {g.ticks.map((t) => <text key={t} x={g.x(t)} y={box.h - box.bottom + (phone ? 18 : 24)} textAnchor="middle" className={axis} fill="var(--soft)">{money(t)}</text>)}
      {!phone && <text x={(box.w + box.left) / 2} y={box.h - 8} textAnchor="middle" className="axis" fill="var(--soft)">{AXIS}</text>}
      <path d={g.line} fill="none" stroke="var(--ink)" strokeOpacity="0.5" strokeWidth={phone ? 1.75 : 2.5} strokeLinejoin="round" />
      {ordered.map((p) => {
        const on = chosen.includes(p.m.id), here = picked === p.m.id;
        const x = g.x(p.price), y = g.y(p.score), right = x > box.w - (phone ? 120 : 190), gap = phone ? 9 : 15;
        const toggle = () => onToggle(p.m.id);
        return (
          <g key={p.m.id} role="button" tabIndex={0} aria-pressed={on} className="cursor-pointer" aria-label={`${p.m.name}, ${labById[p.m.lab].name}, score ${p.score.toFixed(0)}, typical price ${money(p.price)}`}
            onClick={phone ? undefined : toggle} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}
            onPointerEnter={phone ? undefined : () => onPick(p.m.id)} onFocus={(e) => { if (!phone || e.currentTarget.matches(":focus-visible")) onPick(p.m.id); }}>
            {!phone && <circle cx={x} cy={y} r="13" fill="transparent" />}
            <circle cx={x} cy={y} r={on || here ? size.on : g.best.has(p) ? size.best : size.dot} fill={labColor(p.m.lab)} opacity={lab && p.m.lab !== lab && !on ? 0.12 : 1} stroke={on || here ? "var(--ink)" : "var(--sheet)"} strokeWidth={phone ? (on || here ? 2 : 0.75) : on || here ? 2.5 : 1.5} />
            {on && <text x={x + (right ? -gap : gap)} y={y - (phone ? 6 : 10)} textAnchor={right ? "end" : "start"} className={axis} fill="var(--ink)" stroke="var(--sheet)" strokeWidth={phone ? 3 : 4} paintOrder="stroke" fontWeight="600">{p.m.name}</text>}
          </g>
        );
      })}
    </svg>
  );
}

const AXIS = "Typical price per million tokens, three in for each one out. Each step is ten times dearer.";

/** Score against price. The line is the best score available at each price. */
export function ValueChart({ models, chosen, onToggle }: { models: M[]; chosen: string[]; onToggle: (id: string) => void }) {
  const [lab, setLab] = useState<LabId | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const points = useMemo(() => models.flatMap((m): Point[] => (m.price && m.epoch ? [{ m, price: cost(m.price, TYPICAL) / 4, score: m.epoch.value }] : [])), [models]);
  const labs = LABS.filter((l) => points.some((p) => p.m.lab === l.id));
  const show = points.find((p) => p.m.id === picked);
  const plot = { points, lab, chosen, picked, onPick: setPicked, onToggle };

  return (
    <figure className="sheet p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <figcaption className="max-w-[52ch]">
          <h2>Score against price</h2>
          <p className="mt-1.5 text-soft">Higher is more capable, further left is cheaper. The line shows the best score you can get at each price. <span className="max-sm:hidden">Select a dot to add it to the comparison.</span><span className="sm:hidden">Tap a dot to see it.</span></p>
        </figcaption>
        <div aria-live="polite" className="min-h-[4.6rem] min-w-64 max-sm:flex max-sm:w-full max-sm:items-center max-sm:justify-between max-sm:gap-4">
          {show ? (
            <>
              <div>
                <p className="font-semibold">{show.m.name}</p>
                <p className="text-sm text-soft">{labById[show.m.lab].name}, score {show.score.toFixed(0)}</p>
                <p className="text-sm">{money(show.m.price!.input)} in, {money(show.m.price!.output)} out</p>
              </div>
              <button type="button" className="btn btn-quiet shrink-0 sm:hidden" onClick={() => onToggle(show.m.id)}>{chosen.includes(show.m.id) ? "Remove" : "Compare"}</button>
            </>
          ) : <p className="text-sm text-soft"><span className="max-sm:hidden">Point at a dot to see the model.</span><span className="sm:hidden">No model picked yet.</span></p>}
        </div>
      </div>
      <div className="-mx-2 mt-3 sm:hidden"><Plot {...plot} box={PHONE} /><p className="px-2 text-sm text-soft">{AXIS}</p></div>
      <div className="mt-3 overflow-x-auto max-sm:hidden"><Plot {...plot} box={WIDE} /></div>
      <LabKey labs={labs} selected={lab} onSelect={setLab} />
    </figure>
  );
}
