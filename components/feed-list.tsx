"use client";
import Link from "next/link";
import { useState } from "react";
import type { FeedEntry, FeedKind } from "@/lib/feed";
import { labById } from "@/lib/labs";
import { date, money } from "@/lib/format";
import { InOut } from "./price";

const KIND: Record<FeedKind, string> = { launch: "New model", price: "Price change", news: "Announcement", weights: "Open weights", api: "API update" };
const VIEWS: [string, FeedKind[]][] = [
  ["Highlights", ["launch", "price", "news"]],
  ["New models", ["launch"]],
  ["Prices", ["price"]],
  ["Announcements", ["news"]],
  ["Open weights", ["weights"]],
  ["API updates", ["api"]],
];

export function FeedList({ entries, showLab = true, step = 24 }: { entries: FeedEntry[]; showLab?: boolean; step?: number }) {
  const [view, setView] = useState(0);
  const [count, setCount] = useState(step);
  const shown = entries.filter((e) => VIEWS[view][1].includes(e.kind));
  const days = Map.groupBy(shown.slice(0, count), (e) => e.date);

  return (
    <div>
      <div className="-mx-1 flex flex-wrap gap-1 max-sm:-mx-4 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-3 max-sm:[scrollbar-width:none]" role="group" aria-label="Filter updates">
        {VIEWS.map(([label, kinds], i) => entries.some((e) => kinds.includes(e.kind)) && (
          <button key={label} type="button" className="chip" aria-pressed={view === i} onClick={() => { setView(i); setCount(step); }}>{label}</button>
        ))}
      </div>
      {[...days].map(([d, items]) => (
        <section key={d} className="mt-6 grid gap-x-8 gap-y-3 border-t border-line pt-4 sm:grid-cols-[5.5rem_1fr]">
          <h3 className="font-semibold sm:sticky sm:top-20 sm:self-start"><time dateTime={d}>{date(d, { month: "short", day: "numeric" })}</time></h3>
          <ul className="space-y-5">{items.map((e) => <Entry key={e.id} e={e} showLab={showLab} brief={view === 0} />)}</ul>
        </section>
      ))}
      {!shown.length && <p className="mt-6 text-soft">Nothing here yet. Try another filter.</p>}
      {shown.length > count && <button type="button" className="btn btn-quiet mt-8" onClick={() => setCount(count + step)}>Show older updates</button>}
    </div>
  );
}

function Entry({ e, showLab, brief }: { e: FeedEntry; showLab: boolean; brief: boolean }) {
  const host = e.url && new URL(e.url).hostname.replace(/^www\./, "");
  const big = e.kind === "launch" || e.kind === "price";
  return (
    <li className={big ? "sheet p-4 sm:p-5" : "max-w-[70ch]"}>
      <p className="text-sm text-soft">
        {KIND[e.kind]}{showLab && <> from <Link href={`/labs/${e.lab}`} className="text-ink underline-offset-3 hover:underline">{labById[e.lab].name}</Link></>}
      </p>
      <p className={big ? "mt-0.5 text-lg font-semibold leading-snug" : "font-medium leading-snug"}>
        {!big && e.url ? <a href={e.url} className="underline-offset-3 hover:underline">{e.title}</a> : e.title}
      </p>
      {e.summary && (big || !brief) && <p className="mt-1 max-w-[68ch] text-soft">{e.summary}</p>}
      {e.change && (
        <dl className="mt-2 flex flex-wrap gap-x-8 gap-y-1">
          {(["input", "output"] as const).map((k) => (
            <div key={k} className="flex gap-2"><dt className="capitalize text-soft">{k}</dt><dd><s className="text-soft">{money(e.change!.before[k])}</s> <strong className={e.change!.after[k] < e.change!.before[k] ? "text-down" : "text-up"}>{money(e.change!.after[k])}</strong></dd></div>
          ))}
        </dl>
      )}
      {e.kind === "launch" && (
        <ul className="mt-3 space-y-1.5">
          {e.models.map((m) => (
            <li key={m.slug} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5">
              <Link href={`/models/${m.slug}`} className="a">{m.name}</Link><InOut price={m.price} check={m.priceCheck} />
            </li>
          ))}
        </ul>
      )}
      {big && host && <p className="mt-3 text-sm"><a className="a" href={e.url!}>Read it on {host}</a></p>}
    </li>
  );
}
