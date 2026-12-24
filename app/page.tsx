import Link from "next/link";
import { FeedList } from "@/components/feed-list";
import { FrontierChart } from "@/components/frontier-chart";
import { isChecked } from "@/components/price";
import { daysBefore, feed, models, scored, status } from "@/lib/data";
import { LABS, labById } from "@/lib/labs";
import { date, money } from "@/lib/format";
import { listNames } from "@/lib/feed";

export default function Today() {
  const month = daysBefore(30);
  const recent = models.filter((m) => m.released >= month);
  const newest = models.filter((m) => m.released === models[0].released);
  const checked = models.filter((m) => isChecked(m.priceCheck)).length;
  const top = models.filter((m) => m.epoch).sort((a, b) => b.epoch!.value - a.epoch!.value).slice(0, 5);
  const upcoming = models.filter((m) => m.upcomingPrice).sort((a, b) => a.upcomingPrice!.from.localeCompare(b.upcomingPrice!.from));

  return (
    <>
      <h1 className="max-w-[22ch]">{recent.length} new models from the top AI labs in 30 days</h1>
      <p className="mt-4 max-w-[62ch] text-lg text-soft">
        The latest: {listNames(newest.map((m) => m.name))}. This site follows {LABS.length} AI labs and reads launches and prices from their own pages. <span className="mark text-ink">Highlighted</span> prices were found on the lab&rsquo;s site.
      </p>
      <div className="mt-8"><FrontierChart points={scored.filter((p) => p.date >= daysBefore(540))} end={status.checkedAt.slice(0, 10)} /></div>

      <div className="mt-14 grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_19rem]">
        <section aria-labelledby="latest" className="min-w-0">
          <h2 id="latest" className="mb-3">Latest from the labs</h2>
          <FeedList entries={feed.filter((e) => e.date >= daysBefore(120) || e.kind === "price")} />
        </section>

        <aside className="space-y-10 lg:pt-1">
          <section>
            <h2>Most capable now</h2>
            <ol className="mt-3">
              {top.map((m) => (
                <li key={m.id} className="flex items-baseline justify-between gap-4 border-t border-line py-2">
                  <span><Link className="a" href={`/models/${m.slug}`}>{m.name}</Link> <span className="text-sm text-soft">{labById[m.lab].name}</span></span>
                  <span>{m.epoch!.value.toFixed(0)}</span>
                </li>
              ))}
            </ol>
            <p className="mt-2 text-sm text-soft">Epoch AI score, among models you can use today. Gaps of a few points are within the margin of error. <Link className="a" href="/compare">Compare models</Link></p>
          </section>
          {upcoming.length > 0 && (
            <section>
              <h2>Price changes ahead</h2>
              <ul className="mt-3">
                {upcoming.map((m) => (
                  <li key={m.id} className="border-t border-line py-2.5">
                    <Link className="a" href={`/models/${m.slug}`}>{m.name}</Link>
                    <p className="text-sm text-soft">From {date(m.upcomingPrice!.from)}, input goes from {money(m.price!.input)} to <span className="text-ink">{money(m.upcomingPrice!.input)}</span> and output from {money(m.price!.output)} to <span className="text-ink">{money(m.upcomingPrice!.output)}</span>.</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h2>How much to trust this</h2>
            <p className="mt-3 text-soft">{checked} of {models.filter((m) => m.price).length} prices were read on the lab&rsquo;s own page. {status.sources.filter((s) => s.ok).length} of {status.sources.length} sources answered at the last check. <Link className="a" href="/sources">See every source</Link></p>
          </section>
        </aside>
      </div>
    </>
  );
}
