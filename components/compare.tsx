"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { cost } from "@/lib/compare";
import { bigMoney, date, rupees, tokens } from "@/lib/format";
import { LABS, fullName, labById } from "@/lib/labs";
import { MEASURES, leaders, type Measure } from "@/lib/measures";
import type { Model } from "@/lib/types";
import { START, describe, planFrom, planQuery, usageOf } from "@/lib/usage";
import { labColor } from "./lab-key";
import { Money } from "./price";
import { UsagePicker } from "./usage-picker";
import { ValueChart } from "./value-chart";

type M = Pick<Model, "id" | "slug" | "lab" | "name" | "released" | "pending" | "beta" | "price" | "priceCheck" | "localPrice" | "priceNote" | "epoch" | "coding" | "tests" | "context" | "maxOutput" | "openWeights">;
const MAX = 4;

export function Compare({ models, start }: { models: M[]; start: string[] }) {
  const byId = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const [ids, setIds] = useState(start);
  const [plan, setPlan] = useState(START);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState("");

  useEffect(() => {
    const q = new URLSearchParams(location.search);
    const wanted = [...new Set((q.get("m") ?? "").split(","))].filter((id) => byId.has(id)).slice(0, MAX);
    if (wanted.length) setIds(wanted);
    setPlan(planFrom(q) ?? START);
    setReady(true);
  }, [byId]);
  // The address always describes what's on screen, so copying it shares the comparison.
  useEffect(() => { if (ready) history.replaceState(null, "", `/compare?m=${ids.join(",")}&${planQuery(plan)}`); }, [ready, ids, plan]);

  const toggle = (id: string) => {
    if (ids.includes(id)) { setIds(ids.filter((x) => x !== id)); setNote(`${byId.get(id)!.name} removed`); }
    else if (ids.length >= MAX) setNote(`You can compare ${MAX} models at once. Remove one to add ${byId.get(id)!.name}.`);
    else { setIds([...ids, id]); setNote(`${byId.get(id)!.name} added`); }
  };
  const share = async () => {
    try { await navigator.clipboard.writeText(location.href); setNote("Link copied"); } catch { setNote("Copy the address from your browser to share this"); }
  };
  const usage = usageOf(plan);
  const chosen = ids.map((id) => byId.get(id)!);
  const cols = { "--n": Math.max(chosen.length, 1) } as React.CSSProperties;

  return (
    <>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <label className="w-full sm:w-auto"><span className="mb-1 block text-sm text-soft">Add a model</span>
          <select className="field w-full sm:w-72" value="" onChange={(e) => toggle(e.target.value)}>
            <option value="" disabled>Choose up to {MAX}</option>
            {LABS.map((l) => {
              const left = models.filter((m) => m.lab === l.id && !ids.includes(m.id));
              return left.length > 0 && <optgroup key={l.id} label={fullName(l)}>{left.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>;
            })}
          </select>
        </label>
        <button type="button" className="btn btn-quiet" onClick={share}>Copy link</button>
        <p role="status" className="min-h-6 py-2 text-sm text-soft">{note}</p>
      </div>

      {!chosen.length && <p className="sheet mt-6 p-6 text-soft">Add a model above, or select dots in the graph below.</p>}
      {chosen.length > 0 && (
        <div role="table" aria-label="Model comparison" className="sheet mt-6 px-4 pb-2 sm:px-6" style={cols}>
          <div role="row" className="compare-row !border-t-0 max-sm:sticky max-sm:top-11 max-sm:z-[5] max-sm:-mx-4 max-sm:rounded-t-[10px] max-sm:border-b max-sm:border-line max-sm:bg-sheet max-sm:px-4 max-sm:py-2">
            <span role="columnheader" className="sr-only">Measure</span>
            {chosen.map((m) => (
              <div role="columnheader" key={m.id} className="compare-first">
                <div className="flex items-center justify-between">
                  <span aria-hidden className="block h-1.5 w-8 rounded-full sm:mb-2" style={{ background: labColor(m.lab) }} />
                  <button type="button" className="-my-1 -mr-3 grid size-10 place-items-center text-soft sm:hidden" onClick={() => toggle(m.id)} aria-label={`Remove ${m.name}`}>
                    <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M2 2l10 10M12 2L2 12" /></svg>
                  </button>
                </div>
                <Link href={`/models/${m.slug}`} className="font-semibold leading-tight underline-offset-3 hover:underline max-sm:block max-sm:text-[0.9rem] sm:text-lg">{m.name}</Link>
                <span className="block text-sm text-soft max-sm:hidden">{labById[m.lab].name}{m.beta && ", beta"}</span>
                <button type="button" className="a text-sm max-sm:hidden" onClick={() => toggle(m.id)} aria-label={`Remove ${m.name}`}>Remove</button>
              </div>
            ))}
          </div>

          <h2 className="pb-2 pt-6">Performance</h2>
          {MEASURES.map((k) => <MeasureRow key={k.id} k={k} chosen={chosen} all={models} />)}

          <h2 className="pb-2 pt-8">Price</h2>
          <Row name="Input" about="Per million tokens">{chosen.map((m) => <Cell key={m.id}>{m.price ? <><Money value={m.price.input} check={m.priceCheck} />{m.localPrice && <Small>{rupees(m.localPrice.input)}</Small>}{m.priceNote && <Small>{m.priceNote}</Small>}</> : <Missing>No API price</Missing>}</Cell>)}</Row>
          <Row name="Output" about="Per million tokens">{chosen.map((m) => <Cell key={m.id}>{m.price ? <><Money value={m.price.output} check={m.priceCheck} />{m.localPrice && <Small>{rupees(m.localPrice.output)}</Small>}</> : <Missing>No API price</Missing>}</Cell>)}</Row>
          <Row name="Your month" about={<>{describe(plan)}. <a className="a" href="#usage">Change</a></>}>{chosen.map((m) => <Cell key={m.id}>{m.price ? <strong>{bigMoney(cost(m.price, usage))}</strong> : <Missing>Unknown</Missing>}</Cell>)}</Row>

          <h2 className="pb-2 pt-8">Details</h2>
          <Row name="Context" about="Most it can read at once, in tokens">{chosen.map((m) => <Cell key={m.id}>{tokens(m.context)}</Cell>)}</Row>
          <Row name="Longest answer" about="In tokens">{chosen.map((m) => <Cell key={m.id}>{tokens(m.maxOutput)}</Cell>)}</Row>
          <Row name="Weights" about="Whether you can run it yourself">{chosen.map((m) => <Cell key={m.id}>{m.pending ? "Not stated" : m.openWeights ? "Open" : "Closed"}</Cell>)}</Row>
          <Row name="Released">{chosen.map((m) => <Cell key={m.id}>{date(m.released)}</Cell>)}</Row>
        </div>
      )}

      <div className="mt-5"><UsagePicker plan={plan} onChange={setPlan} /></div>

      <div className="mt-10"><ValueChart models={models} chosen={ids} onToggle={toggle} /></div>
      <p className="mt-6 max-w-[72ch] text-sm text-soft">Performance figures are independent, not the labs&rsquo; own claims. Each model is shown at its best tested setting, which can be slower and cost more. Shaded bars show the likely margin of error, and models are called tied when it reaches the top score. Speed isn&rsquo;t included because we haven&rsquo;t found a free source we trust.</p>
    </>
  );
}

const Row = ({ name, about, children }: { name: string; about?: React.ReactNode; children: React.ReactNode }) => (
  <div role="row" className="compare-row">
    <div role="rowheader" className="compare-head"><span className="font-semibold">{name}</span>{about && <span className="block text-sm text-soft">{about}</span>}</div>
    {children}
  </div>
);
const Cell = ({ children }: { children: React.ReactNode }) => <div role="cell">{children}</div>;
const Small = ({ children }: { children: React.ReactNode }) => <span className="mt-1 block text-sm text-soft">{children}</span>;
const Missing = ({ children }: { children: React.ReactNode }) => <span className="text-sm text-soft">{children}</span>;

function MeasureRow({ k, chosen, all }: { k: Measure; chosen: M[]; all: M[] }) {
  const [lo, hi] = useMemo(() => {
    if (k.scale) return k.scale;
    const s = all.flatMap((m) => k.read(m) ?? []);
    return [Math.min(...s.map((v) => v.low)), Math.max(...s.map((v) => v.high))];
  }, [k, all]);
  const scores = chosen.map(k.read);
  const top = leaders(scores);
  const allTied = top.length > 1 && top.length === scores.filter(Boolean).length;
  const label = (i: number) => (allTied || !top.includes(i) ? null : top.length === 1 ? "Best" : "Tied for best");
  const at = (v: number) => `${((v - lo) / (hi - lo)) * 100}%`;
  return (
    <Row name={k.name} about={<>{k.about}. <a className="a" href={k.url}>{k.source}</a>{allTied && <span className="mt-1 block text-ink">Too close to call</span>}</>}>
      {scores.map((s, i) => (
        <Cell key={chosen[i].id}>
          {s ? (
            <>
              <span className={`text-xl ${label(i) ? "font-bold" : ""}`}>{k.show(s.value)}</span>
              {label(i) && <span className="block text-sm sm:ml-2 sm:inline">{label(i)}</span>}
              <span aria-hidden className="relative mt-2 block h-3 max-w-44">
                <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
                <span className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full opacity-40" style={{ left: at(s.low), width: `${((s.high - s.low) / (hi - lo)) * 100}%`, background: labColor(chosen[i].lab) }} />
                <span className="absolute top-1/2 size-3 -translate-1/2 rounded-full" style={{ left: at(s.value), background: labColor(chosen[i].lab) }} />
              </span>
              <span className="mt-1 block text-sm text-soft">{k.show(s.low)} to {k.show(s.high)}</span>
              {"url" in s && s.url && <a className="a text-sm" href={s.url}>Test log</a>}
            </>
          ) : <Missing>Not tested yet</Missing>}
        </Cell>
      ))}
    </Row>
  );
}
