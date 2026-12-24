import type { PriceCheck, Price as P } from "@/lib/types";
import { money } from "@/lib/format";

export const CHECK_TEXT: Record<PriceCheck, string> = {
  confirmed: "Read on the lab's price page, and a second source agrees",
  official: "Read on the lab's price page",
  catalogues: "Two catalogues agree; not found on the lab's page",
  single: "From one catalogue only",
  conflict: "Read on the lab's price page, but other sources show a different price",
  disputed: "Two catalogues disagree; not found on the lab's page",
  none: "No API price published",
};

export const isChecked = (c: PriceCheck) => c === "confirmed" || c === "official" || c === "conflict";

/** A figure, highlighted when it was read at the source, starred when sources disagree. */
export function Money({ value, check }: { value: number; check: PriceCheck }) {
  return (
    <span title={CHECK_TEXT[check]}>
      {isChecked(check) ? <span className="mark">{money(value)}</span> : money(value)}
      {(check === "conflict" || check === "disputed") && <span className="text-up" aria-label=", sources disagree">*</span>}
    </span>
  );
}

export function InOut({ price, check }: { price: P | null; check: PriceCheck }) {
  if (!price) return <span className="text-soft">No API price</span>;
  return <span className="whitespace-nowrap"><Money value={price.input} check={check} /> in, <Money value={price.output} check={check} /> out</span>;
}
