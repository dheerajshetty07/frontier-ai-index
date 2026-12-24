import type { Metadata } from "next";
import { MyModels } from "@/components/my-models";
import { models, priceChanges } from "@/lib/data";

export const metadata: Metadata = { title: "My models", description: "Pick the models you use to see your monthly cost, price changes, and newer or cheaper models that score as well." };

export default function Page() {
  return (
    <>
      <h1>Are you on the right model?</h1>
      <p className="mb-8 mt-4 max-w-[62ch] text-lg text-soft">List the models you use and roughly how much. See your monthly cost, and what you could switch to.</p>
      <MyModels changes={priceChanges} models={models.map(({ id, slug, lab, name, released, price, upcomingPrice, priceCheck, epoch }) => ({ id, slug, lab, name, released, price, upcomingPrice, priceCheck, epoch }))} />
    </>
  );
}
