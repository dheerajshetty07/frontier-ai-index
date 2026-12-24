import type { Metadata } from "next";
import { Watchlist } from "@/components/watchlist";
import { models, priceChanges } from "@/lib/data";

export const metadata: Metadata = { title: "Watchlist", description: "Pick the models you use to see your monthly cost, price changes, and newer or cheaper models that score as well." };

export default function Page() {
  return (
    <>
      <h1>Keep an eye on the models you use</h1>
      <p className="mb-8 mt-4 max-w-[62ch] text-lg text-soft">Add them with your rough monthly usage to see what you pay, price changes, and what you could switch to.</p>
      <Watchlist changes={priceChanges} models={models.map(({ id, slug, lab, name, released, price, upcomingPrice, priceCheck, epoch }) => ({ id, slug, lab, name, released, price, upcomingPrice, priceCheck, epoch }))} />
    </>
  );
}
