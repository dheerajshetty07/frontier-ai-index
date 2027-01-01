import type { Metadata } from "next";
import { Compare } from "@/components/compare";
import { models } from "@/lib/data";
import { MEASURES } from "@/lib/measures";

export const metadata: Metadata = { title: "Compare", description: "Put up to four AI models side by side on independent performance tests, price and context size." };

export default function Page() {
  // Open on something useful: the best fully tested model from three different labs.
  const tested = models.filter((m) => m.price && MEASURES.every((k) => k.read(m))).sort((a, b) => b.epoch!.value - a.epoch!.value);
  const start = tested.filter((m, i) => tested.findIndex((x) => x.lab === m.lab) === i).slice(0, 3).map((m) => m.id);
  return (
    <>
      <h1>Compare models side by side</h1>
      <p className="mb-8 mt-4 max-w-[62ch] text-lg text-soft">See how models perform in independent tests, and what that performance costs.</p>
      <Compare start={start} models={models.map(({ id, slug, lab, name, released, pending, beta, price, priceCheck, localPrice, priceNote, epoch, coding, tests, context, maxOutput, openWeights }) => ({ id, slug, lab, name, released, pending, beta, price, priceCheck, localPrice, priceNote, epoch, coding, tests, context, maxOutput, openWeights }))} />
    </>
  );
}
