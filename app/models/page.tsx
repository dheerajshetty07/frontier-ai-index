import type { Metadata } from "next";
import { ModelTable, type Row } from "@/components/model-table";
import { models } from "@/lib/data";

export const metadata: Metadata = { title: "Models", description: "Prices, capability scores and context sizes for every current frontier model, sortable and checked at the source." };

export default function Models() {
  const rows: Row[] = models.map(({ id, slug, lab, name, released, pending, beta, openWeights, context, price, priceCheck, epoch, arena }) => ({ id, slug, lab, name, released, pending, beta, openWeights, context, price, priceCheck, epoch, arena }));
  return (
    <>
      <h1>Compare every model</h1>
      <p className="mb-8 mt-4 max-w-[62ch] text-lg text-soft">Prices are in US dollars per million tokens. <span className="mark text-ink">Highlighted</span> prices were read on the lab&rsquo;s own page. An asterisk means sources disagree.</p>
      <ModelTable rows={rows} />
    </>
  );
}
