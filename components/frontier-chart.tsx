"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ScoredPoint } from "@/lib/data";
import { LABS, labById } from "@/lib/labs";
import type { LabId } from "@/lib/types";
import { date } from "@/lib/format";
import { LabKey, labColor } from "./lab-key";
import { nearest, place, type Box } from "./plot";

const WIDE: Box = { w: 1120, h: 470, top: 26, right: 24, bottom: 34, left: 44, phone: false };
const PHONE: Box = { w: 340, h: 330, top: 12, right: 10, bottom: 26, left: 28, phone: true };

type PlotProps = { points: ScoredPoint[]; end: string; box: Box; lab: LabId | null; show: ScoredPoint; onPick: (p: ScoredPoint) => void };

function Plot({ points, end, box, lab, show, onPick }: PlotProps) {
  const g = useMemo(() => {
    const t0 = Date.parse(points[0].date), t1 = Date.parse(end) + 6 * 864e5;
    const lo = Math.floor(Math.min(...points.map((p) => p.value)) / 10) * 10;
    const hi = Math.ceil((Math.max(...points.map((p) => p.value)) + 2) / 10) * 10;
    const at = place(box);
    const x = (d: string) => at.x((Date.parse(d) - t0) / (t1 - t0));
    const y = (v: number) => at.y((v - lo) / (hi - lo));
    const records = recordsOf(points);
    const line = records.map((p, i) => `${i ? `H${x(p.date)}V` : `M${x(p.date)} `}${y(p.value)}`).join("") + `H${x(end)}`;
    const months: string[] = [];
    for (const d = new Date(t0); d.getTime() < t1; d.setUTCMonth(d.getUTCMonth() + 3, 1)) if (d.getTime() >= t0 && d.getUTCDate() === 1) months.push(d.toISOString().slice(0, 10));
    const rows = Array.from({ length: (hi - lo) / 10 + 1 }, (_, i) => lo + i * 10);
    return { x, y, records: new Set(records), line, months, rows, leader: records.at(-1)! };
  }, [points, end, box]);

  const { phone } = box, axis = phone ? "axis-phone" : "axis";
  const size = phone ? { on: 6.5, best: 4.5, dot: 3.4 } : { on: 9, best: 7.5, dot: 5.5 };
  const ordered = [...points].sort((a, b) => Number(g.records.has(a)) - Number(g.records.has(b)) || Number(a.lab === lab) - Number(b.lab === lab) || (phone ? Number(a === show) - Number(b === show) : 0));

  return (
    <svg viewBox={`0 0 ${box.w} ${box.h}`} className={phone ? "mx-auto block w-full max-w-[30rem]" : "block w-full min-w-[44rem]"} role="group" aria-label={`Capability scores of ${points.length} models since ${date(points[0].date)}. Current best: ${g.leader.name}.`}
      onClick={phone ? (e) => { const p = nearest(e, box, points.filter((q) => !lab || q.lab === lab).map((q) => ({ x: g.x(q.date), y: g.y(q.value), item: q }))); if (p) onPick(p); } : undefined}>
      {g.rows.map((v) => (
        <g key={v}>
          <line x1={box.left} x2={box.w - box.right} y1={g.y(v)} y2={g.y(v)} stroke="var(--line)" />
          <text x={box.left - (phone ? 6 : 10)} y={g.y(v) + 4} textAnchor="end" className={axis} fill="var(--soft)">{v}</text>
        </g>
      ))}
      {g.months.filter((d) => !phone || g.x(d) < box.w - 28).map((d) => (
        <text key={d} x={g.x(d)} y={box.h - 8} className={axis} fill="var(--soft)">{date(d, d.slice(5, 7) === "01" ? phone ? { year: "numeric" } : { month: "short", year: "numeric" } : { month: "short" })}</text>
      ))}
      <path d={g.line} pathLength={1} className="draw" fill="none" stroke="var(--ink)" strokeOpacity="0.5" strokeWidth={phone ? 1.75 : 2.5} strokeLinejoin="round" />
      {ordered.map((p) => {
        const best = g.records.has(p), on = show === p, dim = lab && p.lab !== lab;
        const dot = (
          <>
            {!phone && <circle cx={g.x(p.date)} cy={g.y(p.value)} r="13" fill="transparent" />}
            <circle cx={g.x(p.date)} cy={g.y(p.value)} r={on ? size.on : best ? size.best : size.dot} opacity={dim ? 0.12 : 1}
              fill={labColor(p.lab)} stroke={on ? "var(--ink)" : "var(--sheet)"} strokeWidth={phone ? (on ? 2 : 0.75) : on ? 2.5 : 1.5} />
          </>
        );
        const label = `${p.name}, ${labById[p.lab].name}, ${date(p.date)}, score ${p.value.toFixed(0)}`;
        if (phone) return <g key={p.name} role="button" tabIndex={0} aria-label={label} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onPick(p); }}>{dot}</g>;
        const events = { onPointerEnter: () => onPick(p), onFocus: () => onPick(p) };
        return p.slug
          ? <Link key={p.name} href={`/models/${p.slug}`} aria-label={label} {...events}>{dot}</Link>
          : <g key={p.name} tabIndex={-1} aria-label={label} role="img" {...events}>{dot}</g>;
      })}
    </svg>
  );
}

const recordsOf = (points: ScoredPoint[]) => {
  const records: ScoredPoint[] = [];
  for (const p of points) if (!records.length || p.value > records.at(-1)!.value) records.push(p);
  return records;
};

/** Models by release date and capability. The line is the best score so far. */
export function FrontierChart({ points, end }: { points: ScoredPoint[]; end: string }) {
  const [lab, setLab] = useState<LabId | null>(null);
  const [picked, setPicked] = useState<ScoredPoint | null>(null);
  const show = picked ?? recordsOf(points).at(-1)!;
  const labs = LABS.filter((l) => points.some((p) => p.lab === l.id));
  const plot = { points, end, lab, show, onPick: setPicked };

  return (
    <figure className="sheet p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <figcaption className="max-w-[46ch]">
          <h2>The frontier so far</h2>
          <p className="mt-1.5 text-soft">Each dot is a model. Higher means it did better across dozens of tests, as scored by <a className="a" href="https://epoch.ai/benchmarks">Epoch AI</a>. The line follows the best score to date.<span className="sm:hidden"> Tap a dot to see it.</span></p>
        </figcaption>
        <div aria-live="polite" className="min-h-[4.6rem] min-w-64">
          <p className="font-semibold">{show.slug ? <Link className="a" href={`/models/${show.slug}`}>{show.name}</Link> : show.name}</p>
          <p className="text-sm text-soft">{labById[show.lab].name}, {date(show.date)}{show.limited ? ", limited access" : ""}</p>
          <p className="text-sm">Score {show.value.toFixed(0)} <span className="text-soft">(likely {show.low.toFixed(0)} to {show.high.toFixed(0)})</span></p>
        </div>
      </div>
      <div className="-mx-2 mt-3 sm:hidden"><Plot {...plot} box={PHONE} /></div>
      <div className="mt-3 overflow-x-auto max-sm:hidden" ref={(el) => { if (el && !el.dataset.set) { el.scrollLeft = el.scrollWidth; el.dataset.set = "1"; } }}><Plot {...plot} box={WIDE} /></div>
      <LabKey labs={labs} selected={lab} onSelect={setLab} />
    </figure>
  );
}
