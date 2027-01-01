"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { LABS, fullName, labById } from "@/lib/labs";
import type { LabId, Model } from "@/lib/types";
import { date, tokens } from "@/lib/format";
import { Money } from "./price";

export type Row = Pick<Model, "id" | "slug" | "lab" | "name" | "released" | "pending" | "beta" | "openWeights" | "context" | "price" | "priceCheck" | "epoch" | "arena">;
type Column = { id: string; label: string; hint?: string; value: (m: Row) => number | string | null; desc: boolean; className?: string };

const COLUMNS: Column[] = [
  { id: "name", label: "Model", value: (m) => m.name.toLowerCase(), desc: false },
  { id: "released", label: "Released", value: (m) => m.released, desc: true, className: "hidden md:table-cell" },
  { id: "input", label: "Input", hint: "Dollars per million input tokens", value: (m) => m.price?.input ?? null, desc: false },
  { id: "output", label: "Output", hint: "Dollars per million output tokens", value: (m) => m.price?.output ?? null, desc: false },
  { id: "epoch", label: "Score", hint: "Epoch Capabilities Index", value: (m) => m.epoch?.value ?? null, desc: true },
  { id: "arena", label: "Arena", hint: "Arena text rating, from people voting on answers", value: (m) => m.arena?.value ?? null, desc: true, className: "hidden lg:table-cell" },
  { id: "context", label: "Context", hint: "Most tokens it can read at once", value: (m) => m.context, desc: true, className: "hidden md:table-cell" },
];

/** Sort choices on phones, where some columns are hidden. */
const SORT: Record<string, string> = { name: "Name", released: "Newest first", input: "Cheapest input", output: "Cheapest output", epoch: "Highest score", arena: "Highest Arena", context: "Largest context" };

export function ModelTable({ rows, filters = true }: { rows: Row[]; filters?: boolean }) {
  const [query, setQuery] = useState("");
  const [lab, setLab] = useState<LabId | "">("");
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState({ id: "released", desc: true });

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const { value } = COLUMNS.find((c) => c.id === sort.id)!;
    return rows
      .filter((m) => (!lab || m.lab === lab) && (!open || m.openWeights) && (!q || `${m.name} ${m.id} ${fullName(labById[m.lab])}`.toLowerCase().includes(q)))
      .sort((a, b) => {
        const x = value(a), y = value(b);
        if (x === null || y === null) return Number(x === null) - Number(y === null); // unknowns always last
        return (x < y ? -1 : x > y ? 1 : 0) * (sort.desc ? -1 : 1);
      });
  }, [rows, query, lab, open, sort]);

  return (
    <>
      {filters && <div className="mb-4 flex flex-wrap items-center gap-3">
        <input type="search" className="field w-full sm:w-64" placeholder="Search models" aria-label="Search models" value={query} onChange={(e) => setQuery(e.target.value)} />
        <select className="field max-sm:min-w-0 max-sm:flex-[1_1_40%]" aria-label="Lab" value={lab} onChange={(e) => setLab(e.target.value as LabId | "")}>
          <option value="">All labs</option>
          {LABS.map((l) => <option key={l.id} value={l.id}>{fullName(l)}</option>)}
        </select>
        <select className="field min-w-0 flex-[1_1_40%] sm:hidden" aria-label="Sort by" value={sort.id} onChange={(e) => setSort({ id: e.target.value, desc: COLUMNS.find((c) => c.id === e.target.value)!.desc })}>
          {COLUMNS.map((c) => <option key={c.id} value={c.id}>{SORT[c.id]}</option>)}
        </select>
        <label className="flex min-h-10 cursor-pointer items-center gap-2"><input type="checkbox" className="size-4 accent-(--link)" checked={open} onChange={(e) => setOpen(e.target.checked)} />Open weights only</label>
        <p className="ml-auto text-sm text-soft" aria-live="polite">{shown.length} of {rows.length} models</p>
      </div>}
      <div className="sheet overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-line text-sm text-soft">
              {COLUMNS.map((c, i) => {
                const on = sort.id === c.id;
                return (
                  <th key={c.id} scope="col" aria-sort={on ? (sort.desc ? "descending" : "ascending") : undefined} className={`p-0 ${i ? "num" : "text-left"} ${c.className ?? ""}`}>
                    <button type="button" title={c.hint} onClick={() => setSort({ id: c.id, desc: on ? !sort.desc : c.desc })}
                      className={`px-2 py-3 max-[359px]:px-1 sm:px-4 ${on ? "font-semibold text-ink" : "hover:text-ink"}`}>
                      {c.label}<span aria-hidden className={`inline-block w-3 text-center ${on ? "" : "max-[359px]:hidden"}`}>{on ? (sort.desc ? "↓" : "↑") : ""}</span>
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map((m) => (
              <tr key={m.id} className="border-b border-line last:border-0 hover:bg-paper/60">
                <th scope="row" className="px-2 py-2.5 text-left max-[359px]:pr-1 sm:px-4">
                  <Link href={`/models/${m.slug}`} className="a">{m.name}</Link>
                  <span className="block text-sm font-normal text-soft">{labById[m.lab].name}{m.beta && ", beta"}{m.pending && <span className="max-sm:hidden">, details pending</span>}{m.openWeights && <span className="max-sm:hidden">, open weights</span>}<span className="sm:hidden">{sort.id === "released" ? `, ${date(m.released, { month: "short", day: "numeric" })}` : m.openWeights && ", open"}</span></span>
                </th>
                <td className="num hidden px-4 md:table-cell">{date(m.released)}</td>
                <td className="num px-2 max-[359px]:px-1 sm:px-4">{m.price ? <Money value={m.price.input} check={m.priceCheck} /> : <None />}</td>
                <td className="num px-2 max-[359px]:px-1 sm:px-4">{m.price ? <Money value={m.price.output} check={m.priceCheck} /> : <None />}</td>
                <td className="num px-2 max-[359px]:px-1 sm:px-4">{m.epoch ? m.epoch.value.toFixed(0) : <None />}</td>
                <td className="num hidden px-4 lg:table-cell">{m.arena ? m.arena.value.toFixed(0) : <None />}</td>
                <td className="num hidden px-4 md:table-cell">{m.context ? tokens(m.context) : <None />}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="p-6 text-soft">No models match. Clear the search or pick another lab.</p>}
      </div>
    </>
  );
}

const None = () => <span className="text-soft" title="Not published">–</span>;
