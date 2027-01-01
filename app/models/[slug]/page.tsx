import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CHECK_TEXT, InOut, Money } from "@/components/price";
import { betterValue, successor } from "@/lib/compare";
import { modelBySlug, models, priceChanges } from "@/lib/data";
import { labById } from "@/lib/labs";
import { date, money, rupees, tokens } from "@/lib/format";
import type { Model, PriceSource } from "@/lib/types";
import { MEASURES } from "@/lib/measures";

type Props = { params: Promise<{ slug: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => models.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const m = modelBySlug.get((await params).slug);
  if (!m) return {};
  const price = m.price ? ` ${money(m.price.input)} in and ${money(m.price.output)} out per million tokens.` : "";
  return { title: m.name, description: `${m.name} from ${labById[m.lab].name}, ${m.beta ? "in beta, " : ""}${listedOnly(m) ? "first listed" : "released"} ${date(m.released)}.${price}` };
}

/** Seen on the price page, with no launch post found. */
const listedOnly = (m: Model) => m.pending && !m.announcement;

const SOURCE: Record<PriceSource, string> = { official: "", "models.dev": "models.dev", openrouter: "OpenRouter" };

export default async function ModelPage({ params }: Props) {
  const m = modelBySlug.get((await params).slug);
  if (!m) notFound();
  const lab = labById[m.lab];
  const next = successor(m, models);
  const value = betterValue(m, models).filter((v) => v.id !== next?.id);
  const history = priceChanges.filter((c) => c.modelId === m.id);

  return (
    <>
      <p><Link className="a" href="/models">All models</Link></p>
      <h1 className="mt-3">{m.name}</h1>
      <p className="mt-3 max-w-[62ch] text-lg text-soft">
        {listedOnly(m) ? "First listed" : m.beta ? "Released in beta" : "Released"} by <Link className="a" href={`/labs/${m.lab}`}>{lab.name}</Link> on {date(m.released, { month: "long", day: "numeric", year: "numeric" })}.
        {m.announcement && <> Read the <a className="a" href={m.announcement.url}>lab&rsquo;s announcement</a>.</>}
      </p>
      {m.pending && <p className="mt-2 max-w-[62ch] text-soft">This model is new. We have its price from {lab.name}&rsquo;s own page, and will add the rest once an independent catalogue lists it.</p>}

      <div className="mt-10 grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-12">
          <section className="sheet p-5 sm:p-7">
            <h2>Price per million tokens</h2>
            {m.price ? (
              <>
                <dl className="mt-4 flex flex-wrap gap-x-14 gap-y-4">
                  {(["input", "output"] as const).map((k) => (
                    <div key={k} className="flex flex-col-reverse"><dt className="capitalize text-soft">{k}</dt><dd className="text-4xl font-[640] tracking-tight"><Money value={m.price![k]} check={m.priceCheck} /></dd></div>
                  ))}
                </dl>
                {m.localPrice && <p className="mt-5">{lab.name} charges in rupees: {rupees(m.localPrice.input)} in and {rupees(m.localPrice.output)} out. The dollar figure moves with the exchange rate.</p>}
                {m.priceNote && <p className={m.localPrice ? "mt-1" : "mt-5"}>{m.priceNote}.</p>}
                {m.upcomingPrice && <p className="mt-5">From {date(m.upcomingPrice.from)} this becomes {money(m.upcomingPrice.input)} in and {money(m.upcomingPrice.output)} out.</p>}
                <h3 className="mt-7 font-semibold">Where we read it</h3>
                <p className="text-soft">{CHECK_TEXT[m.priceCheck]}.</p>
                <table className="mt-3 w-full border-collapse max-[359px]:text-sm">
                  <thead className="sr-only"><tr><th>Source</th><th>Input</th><th>Output</th></tr></thead>
                  <tbody>
                    {m.priceReadings.map((r) => (
                      <tr key={r.source} className="border-t border-line">
                        <td className="py-2.5 max-sm:pr-3"><a className="a" href={r.url}>{r.source === "official" ? `${lab.name}'s price page` : SOURCE[r.source]}</a></td>
                        <td className="num py-2.5">{money(r.input)} in</td>
                        <td className="num py-2.5 pl-4">{money(r.output)} out</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : <p className="mt-3 text-soft">{lab.name} has not published an API price for this model{m.openWeights ? ". Its weights are free to download, so the cost depends on where you run it" : ""}.</p>}
            {history.length > 0 && (
              <>
                <h3 className="mt-7 font-semibold">Past changes</h3>
                <ul className="mt-2">
                  {history.map((c) => <li key={c.date + c.after.input} className="border-t border-line py-2.5"><a className="a" href={c.url}>{date(c.date)}</a>: input {money(c.before.input)} to {money(c.after.input)}, output {money(c.before.output)} to {money(c.after.output)}</li>)}
                </ul>
              </>
            )}
          </section>

          {(next || value.length > 0) && (
            <section>
              <h2>Worth considering instead</h2>
              <ul className="mt-3">
                {next && <Alternative m={next} why={`Newer from ${lab.name}, higher score at a similar price`} />}
                {value.map((v) => <Alternative key={v.id} m={v} why="Scores as well or better, and costs less" />)}
              </ul>
              <p className="mt-2 text-sm text-soft">Based on Epoch scores, and three input tokens for every output token. Test on your own work before switching.</p>
            </section>
          )}
        </div>

        <aside className="space-y-10">
          <section>
            <h2>Scores</h2>
            <dl className="mt-3">
              {MEASURES.map((k) => {
                const s = k.read(m);
                return <Fact key={k.id} term={k.name}>{s ? <>{k.show(s.value)} <span className="text-soft">({k.show(s.low)} to {k.show(s.high)})</span></> : <span className="text-soft">Not tested yet</span>}</Fact>;
              })}
            </dl>
            <p className="mt-2 text-sm text-soft">Independent results, not the lab&rsquo;s own. Ranges show the likely margin of error. <Link className="a" href="/compare">What each one measures</Link></p>
          </section>
          <section>
            <h2>Details</h2>
            <dl className="mt-3">
              <Fact term="Context">{tokens(m.context)}</Fact>
              <Fact term="Longest answer">{tokens(m.maxOutput)}</Fact>
              <Fact term="Accepts">{m.inputs.join(", ") || "Not stated"}</Fact>
              <Fact term="Weights">{m.pending ? "Not stated" : m.openWeights ? (m.weightsUrl ? <a className="a" href={m.weightsUrl}>Open</a> : "Open") : "Closed"}</Fact>
              {!m.pending && <Fact term="API name">{m.id}</Fact>}
            </dl>
          </section>
          <div className="space-y-2">
            <Link className="btn w-full" href={`/compare?m=${[m, next, ...value].filter((x) => x !== null).slice(0, 3).map((x) => x.id).join(",")}`}>Compare it</Link>
            <Link className="btn btn-quiet w-full" href={`/watchlist?add=${m.id}`}>Add to watchlist</Link>
          </div>
        </aside>
      </div>
    </>
  );
}

const Fact = ({ term, children }: { term: string; children: React.ReactNode }) => (
  <div className="flex justify-between gap-6 border-t border-line py-2"><dt className="text-soft">{term}</dt><dd className="min-w-0 text-right wrap-anywhere">{children}</dd></div>
);

const Alternative = ({ m, why }: { m: Model; why: string }) => (
  <li className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-line py-3">
    <span><Link className="a" href={`/models/${m.slug}`}>{m.name}</Link><span className="block text-sm text-soft">{why}</span></span>
    <span className="sm:text-right"><InOut price={m.price} check={m.priceCheck} /><span className="block text-sm text-soft">Score {m.epoch!.value.toFixed(0)}</span></span>
  </li>
);
