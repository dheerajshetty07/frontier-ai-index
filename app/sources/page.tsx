import type { Metadata } from "next";
import { Ago } from "@/components/ago";
import { CHECK_TEXT, Money } from "@/components/price";
import { models, status } from "@/lib/data";
import { REPO } from "@/lib/site";
import type { PriceCheck } from "@/lib/types";

export const metadata: Metadata = { title: "Sources", description: "Every page this site reads, whether it worked last time, and how prices are checked." };

const CHECKS: PriceCheck[] = ["confirmed", "official", "conflict", "catalogues", "disputed", "single", "none"];

export default function Sources() {
  const failed = status.sources.filter((s) => !s.ok);
  const groups = Object.entries(Object.groupBy(status.sources, (s) => s.provides));
  return (
    <>
      <h1>Where every number comes from</h1>
      <p className="mt-4 max-w-[62ch] text-lg text-soft">
        {failed.length ? `${status.sources.length - failed.length} of ${status.sources.length} sources answered` : `All ${status.sources.length} sources answered`} when last checked, <Ago iso={status.checkedAt} />.
      </p>

      <div className="mt-12 grid gap-x-16 gap-y-10 lg:grid-cols-2">
        <section>
          <h2>How it works</h2>
          <div className="mt-3 max-w-[62ch] space-y-3 text-soft">
            <p>A scheduled job reads each source below several times a day. It compares prices across sources, saves the result, and rebuilds this site.</p>
            <p>If a source fails or suddenly returns far less than usual, its last good data stays and the failure shows up here. None of the text is written by AI.</p>
            <p>Price changes are recorded from December 2026 onwards. Two earlier ones, OpenAI&rsquo;s July 2026 cuts, were added by hand from its announcement.</p>
            <p>Every update is a public commit, so you can <a className="a" href={`${REPO}/commits/main/data`}>see what changed and when</a>, or <a className="a" href="/models.json">download the model data</a>.</p>
          </div>
        </section>
        <section>
          <h2>How prices are checked</h2>
          <dl className="mt-3">
            {CHECKS.map((c) => {
              const n = models.filter((m) => m.priceCheck === c).length;
              return n > 0 && <div key={c} className="flex justify-between gap-6 border-t border-line py-2"><dt>{CHECK_TEXT[c]}</dt><dd className="shrink-0">{n} {n === 1 ? "model" : "models"}</dd></div>;
            })}
          </dl>
          <p className="mt-3 text-sm text-soft">Prices found on the lab&rsquo;s page look like <Money value={4} check="confirmed" /> across the site.</p>
        </section>
      </div>

      <h2 className="mt-14">Every source</h2>
      <div className="mt-4 grid items-start gap-x-16 gap-y-8 lg:grid-cols-2">
        {groups.map(([provides, list]) => (
          <section key={provides}>
            <h3 className="font-semibold">{provides}</h3>
            <ul className="mt-2">
              {list!.map((s) => (
                <li key={s.id} className="flex flex-wrap justify-between gap-x-6 border-t border-line py-2">
                  <a className="a" href={s.url}>{s.name}</a>
                  <span className={s.ok ? "text-soft" : "text-up"}>{s.ok ? `${s.records} ${s.records === 1 ? "record" : "records"}` : <>Failed{s.lastSuccess ? <>, last read <Ago iso={s.lastSuccess} /></> : ""}</>}</span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <h2 className="mt-14">Credits and limits</h2>
      <div className="mt-3 max-w-[68ch] space-y-3 text-soft">
        <p>Capability scores: <a className="a" href="https://epoch.ai/benchmarks">Epoch AI</a>, CC BY 4.0. Arena ratings: <a className="a" href="https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset">LMArena leaderboard dataset</a>, CC BY 4.0. Model details: <a className="a" href="https://models.dev">models.dev</a>, MIT.</p>
        <p>Science, maths and fact scores are each model&rsquo;s best result in tests run by Epoch AI. <a className="a" href="https://epoch.ai/benchmarks/frontiermath">FrontierMath</a>, the maths test, was funded by OpenAI, which has exclusive access to part of it.</p>
        <p>Prices are standard list prices. Caching, batch, long-context and regional prices can differ. Rupee prices are converted at the European Central Bank&rsquo;s daily rate. Release dates come from models.dev. This site is independent and not affiliated with any lab.</p>
      </div>
    </>
  );
}
