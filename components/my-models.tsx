"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { betterValue, cost, successor } from "@/lib/compare";
import { labById, LABS } from "@/lib/labs";
import { bigMoney, date, money } from "@/lib/format";
import type { Model, PriceChange } from "@/lib/types";
import { InOut } from "./price";

type M = Pick<Model, "id" | "slug" | "lab" | "name" | "released" | "price" | "upcomingPrice" | "priceCheck" | "epoch">;
type Saved = { ids: string[]; input: number; output: number };
const KEY = "my-models", START: Saved = { ids: [], input: 10, output: 2 };

export function MyModels({ models, changes }: { models: M[]; changes: PriceChange[] }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [copied, setCopied] = useState(false);
  const byId = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);

  // A shared link wins over what this browser remembers.
  useEffect(() => {
    let s = START;
    try { s = { ...START, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch {}
    const q = new URLSearchParams(location.search);
    const amount = (k: string, d: number) => { const n = Number(q.get(k)); return q.has(k) && Number.isFinite(n) && n >= 0 ? n : d; };
    if (q.has("m")) s = { ids: q.get("m")!.split(","), input: amount("in", s.input), output: amount("out", s.output) };
    if (q.has("add")) s = { ...s, ids: [...s.ids, q.get("add")!] };
    s = { ...s, ids: [...new Set(s.ids)].filter((id) => byId.has(id)) };
    // Save before tidying the address, so running twice gives the same result.
    try { localStorage.setItem(KEY, JSON.stringify(s)); if (q.size) history.replaceState(null, "", location.pathname); } catch {}
    setSaved(s);
  }, [byId]);
  useEffect(() => { if (saved) try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} }, [saved]);

  if (!saved) return <p className="text-soft">Loading your list</p>;
  const mine = saved.ids.map((id) => byId.get(id)!);
  const set = (patch: Partial<Saved>) => { setSaved({ ...saved, ...patch }); setCopied(false); };
  const share = async () => {
    const url = `${location.origin}/my-models?m=${saved.ids.join(",")}&in=${saved.input}&out=${saved.output}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { prompt("Copy this link", url); }
  };

  return (
    <>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <label className="w-full sm:w-auto"><span className="mb-1 block text-sm text-soft">Add a model</span>
          <select className="field w-full sm:w-72" value="" onChange={(e) => set({ ids: [...saved.ids, e.target.value] })}>
            <option value="" disabled>Choose a model</option>
            {LABS.map((l) => {
              const left = models.filter((m) => m.lab === l.id && !saved.ids.includes(m.id));
              return left.length > 0 && <optgroup key={l.id} label={l.name}>{left.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>;
            })}
          </select>
        </label>
        <Amount label="Million input tokens a month" value={saved.input} onChange={(input) => set({ input })} />
        <Amount label="Million output tokens a month" value={saved.output} onChange={(output) => set({ output })} />
        {mine.length > 0 && <button type="button" className="btn btn-quiet" onClick={share} aria-live="polite">{copied ? "Link copied" : "Copy link to this list"}</button>}
      </div>

      {!mine.length && (
        <div className="sheet mt-8 max-w-2xl p-6">
          <p className="font-semibold">Add the models you use</p>
          <p className="mt-1 text-soft">You&rsquo;ll see what each would cost a month at your usage, plus newer or cheaper models that score as well. Your list stays in this browser.</p>
        </div>
      )}
      <ul className="mt-8 space-y-4">
        {mine.map((m) => {
          const newer = successor(m, models, saved);
          const cheaper = betterValue(m, models, saved, 3).filter((x) => x.id !== newer?.id).slice(0, 2);
          const last = changes.find((c) => c.modelId === m.id);
          return (
            <li key={m.id} className="sheet grid gap-x-10 gap-y-5 p-5 sm:p-6 md:grid-cols-[1fr_1.35fr]">
              <div>
                <h2><Link className="a" href={`/models/${m.slug}`}>{m.name}</Link></h2>
                <p className="mt-0.5 text-sm text-soft">{labById[m.lab].name}{m.epoch && `, score ${m.epoch.value.toFixed(0)}`}</p>
                {m.price && <p className="mt-3 text-2xl font-[640] tracking-tight">{bigMoney(cost(m.price, saved))} <span className="text-base font-normal text-soft">a month</span></p>}
                <p className="mt-1"><InOut price={m.price} check={m.priceCheck} /></p>
                <button type="button" className="a mt-3 text-sm" onClick={() => set({ ids: saved.ids.filter((id) => id !== m.id) })}>Remove {m.name}</button>
              </div>
              <div>
                {m.upcomingPrice && <p className="mb-3"><strong>Price changes {date(m.upcomingPrice.from)}.</strong> Your month becomes {bigMoney(cost(m.upcomingPrice, saved))}.</p>}
                {last && <p className="mb-3">Price last changed <a className="a" href={last.url}>{date(last.date)}</a>: {money(last.before.input)} to {money(last.after.input)} in, {money(last.before.output)} to {money(last.after.output)} out.</p>}
                {newer && <Option m={newer} from={m} usage={saved} why={`Newer from ${labById[m.lab].name}, similar price`} />}
                {cheaper.map((c) => <Option key={c.id} m={c} from={m} usage={saved} why="Cheaper, scores as well or better" />)}
                {!newer && !cheaper.length && <p className="text-soft">{m.epoch ? "No newer model from this lab scores higher at a similar price, and nothing cheaper scores as well." : "This model has no Epoch score yet, so there is nothing to compare it with."}</p>}
              </div>
            </li>
          );
        })}
      </ul>
      {mine.length > 0 && <p className="mt-6 max-w-[70ch] text-sm text-soft">Costs use standard list prices, without caching, batch or volume discounts. Scores are from Epoch AI. Small gaps are within the margin of error, so test on your own work before switching.</p>}
    </>
  );
}

function Amount({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label><span className="mb-1 block text-sm text-soft">{label}</span>
      <input type="number" min={0} step="any" inputMode="decimal" className="field w-40" value={value} onChange={(e) => onChange(Math.max(0, e.target.valueAsNumber || 0))} />
    </label>
  );
}

function Option({ m, from, usage, why }: { m: M; from: M; usage: Saved; why: string }) {
  const diff = m.price && from.price ? cost(m.price, usage) - cost(from.price, usage) : null;
  return (
    <div className="flex flex-wrap justify-between gap-x-6 border-t border-line py-2.5">
      <span><Link className="a" href={`/models/${m.slug}`}>{m.name}</Link><span className="block text-sm text-soft">{why}, score {m.epoch!.value.toFixed(0)}</span></span>
      {diff !== null && <span className={diff < 0 ? "text-down" : diff > 0 ? "text-up" : "text-soft"}>{diff === 0 ? "Same cost" : `${bigMoney(Math.abs(diff))} a month ${diff < 0 ? "less" : "more"}`}</span>}
    </div>
  );
}
