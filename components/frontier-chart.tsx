"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { ScoredPoint } from "@/lib/data";
import { LABS, labById } from "@/lib/labs";
import type { LabId } from "@/lib/types";
import { date } from "@/lib/format";

const W = 1120, H = 470, M = { top: 26, right: 24, bottom: 34, left: 44 };

/** Models by release date and capability. The line is the best score so far. */
export function FrontierChart({ points, end }: { points: ScoredPoint[]; end: string }) {
  const [lab, setLab] = useState<LabId | null>(null);
  const [picked, setPicked] = useState<ScoredPoint | null>(null);

  const g = useMemo(() => {
    const t0 = Date.parse(points[0].date), t1 = Date.parse(end) + 6 * 864e5;
    const lo = Math.floor(Math.min(...points.map((p) => p.value)) / 10) * 10;
    const hi = Math.ceil((Math.max(...points.map((p) => p.value)) + 2) / 10) * 10;
    const x = (d: string) => M.left + ((Date.parse(d) - t0) / (t1 - t0)) * (W - M.left - M.right);
    const y = (v: number) => H - M.bottom - ((v - lo) / (hi - lo)) * (H - M.top - M.bottom);
    const records: ScoredPoint[] = [];
    for (const p of points) if (!records.length || p.value > records.at(-1)!.value) records.push(p);
    const line = records.map((p, i) => `${i ? `H${x(p.date)}V` : `M${x(p.date)} `}${y(p.value)}`).join("") + `H${x(end)}`;
    const months: string[] = [];
    for (const d = new Date(t0); d.getTime() < t1; d.setUTCMonth(d.getUTCMonth() + 3, 1)) if (d.getTime() >= t0 && d.getUTCDate() === 1) months.push(d.toISOString().slice(0, 10));
    const rows = Array.from({ length: (hi - lo) / 10 + 1 }, (_, i) => lo + i * 10);
    return { x, y, records: new Set(records), line, months, rows, leader: records.at(-1)! };
  }, [points, end]);

  const show = picked ?? g.leader;
  const labs = LABS.filter((l) => points.some((p) => p.lab === l.id));
  const ordered = [...points].sort((a, b) => Number(g.records.has(a)) - Number(g.records.has(b)) || Number(a.lab === lab) - Number(b.lab === lab));

  return (
    <figure className="sheet p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <figcaption className="max-w-[46ch]">
          <h2>The frontier so far</h2>
          <p className="mt-1.5 text-soft">Each dot is a model. Higher means it did better across dozens of tests, as scored by <a className="a" href="https://epoch.ai/benchmarks">Epoch AI</a>. The yellow line follows the best score to date.</p>
        </figcaption>
        <div aria-live="polite" className="min-h-[4.6rem] min-w-64">
          <p className="font-semibold">{show.slug ? <Link className="a" href={`/models/${show.slug}`}>{show.name}</Link> : show.name}</p>
          <p className="text-sm text-soft">{labById[show.lab].name}, {date(show.date)}{show.limited ? ", limited access" : ""}</p>
          <p className="text-sm">Score {show.value.toFixed(0)} <span className="text-soft">(likely {show.low.toFixed(0)} to {show.high.toFixed(0)})</span></p>
        </div>
      </div>

      <div className="-mx-4 mt-3 overflow-x-auto px-4 sm:mx-0 sm:px-0" ref={(el) => { if (el && !el.dataset.set) { el.scrollLeft = el.scrollWidth; el.dataset.set = "1"; } }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="block w-full min-w-[44rem]" role="group" aria-label={`Capability scores of ${points.length} models since ${date(points[0].date)}. Current best: ${g.leader.name}.`}>
          {g.rows.map((v) => (
            <g key={v}>
              <line x1={M.left} x2={W - M.right} y1={g.y(v)} y2={g.y(v)} stroke="var(--line)" />
              <text x={M.left - 10} y={g.y(v) + 4} textAnchor="end" className="axis" fill="var(--soft)">{v}</text>
            </g>
          ))}
          {g.months.map((d) => (
            <text key={d} x={g.x(d)} y={H - 8} className="axis" fill="var(--soft)">{date(d, d.slice(5, 7) === "01" ? { month: "short", year: "numeric" } : { month: "short" })}</text>
          ))}
          <path d={g.line} pathLength={1} className="draw" fill="none" stroke="var(--front)" strokeWidth="5" strokeLinejoin="round" />
          {ordered.map((p) => {
            const best = g.records.has(p), on = show === p, dim = lab && p.lab !== lab;
            const dot = (
              <>
                <circle cx={g.x(p.date)} cy={g.y(p.value)} r="13" fill="transparent" />
                <circle cx={g.x(p.date)} cy={g.y(p.value)} r={on ? 8.5 : best ? 6.5 : 5} opacity={dim ? 0.16 : 1}
                  fill={best ? "var(--ink)" : p.lab === lab ? "var(--link)" : "color-mix(in oklab, var(--soft) 62%, var(--sheet))"}
                  stroke={on ? "var(--front)" : "var(--sheet)"} strokeWidth={on ? 3.5 : 1.5} />
              </>
            );
            const events = { onPointerEnter: () => setPicked(p), onFocus: () => setPicked(p) };
            const label = `${p.name}, ${labById[p.lab].name}, ${date(p.date)}, score ${p.value.toFixed(0)}`;
            return p.slug
              ? <Link key={p.name} href={`/models/${p.slug}`} aria-label={label} {...events}>{dot}</Link>
              : <g key={p.name} tabIndex={-1} aria-label={label} role="img" {...events}>{dot}</g>;
          })}
        </svg>
      </div>

      <div className="mt-3 flex flex-wrap gap-1" role="group" aria-label="Highlight a lab">
        {labs.map((l) => <button key={l.id} type="button" className="chip" aria-pressed={lab === l.id} onClick={() => setLab(lab === l.id ? null : l.id)}>{l.name}</button>)}
      </div>
    </figure>
  );
}
