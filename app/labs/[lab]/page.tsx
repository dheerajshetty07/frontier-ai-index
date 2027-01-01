import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FeedList } from "@/components/feed-list";
import { ModelTable } from "@/components/model-table";
import { feed, models } from "@/lib/data";
import { LABS, fullName, labById } from "@/lib/labs";
import type { LabId } from "@/lib/types";

type Props = { params: Promise<{ lab: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => LABS.map((l) => ({ lab: l.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lab = labById[(await params).lab as LabId];
  return lab ? { title: fullName(lab), description: `Current ${fullName(lab)} models with prices and scores, plus its latest launches and announcements.` } : {};
}

export default async function LabPage({ params }: Props) {
  const lab = labById[(await params).lab as LabId];
  if (!lab) notFound();
  const own = models.filter((m) => m.lab === lab.id);
  const rows = own.map(({ id, slug, lab, name, released, pending, beta, openWeights, context, price, priceCheck, epoch, arena }) => ({ id, slug, lab, name, released, pending, beta, openWeights, context, price, priceCheck, epoch, arena }));
  return (
    <>
      <h1>{lab.name}</h1>
      <p className="mt-3 text-lg text-soft">{lab.formerly && `Formerly ${lab.formerly}. `}Based in {lab.country === "United States" ? "the United States" : lab.country}, with {own.length} current {own.length === 1 ? "model" : "models"}. <a className="a" href={lab.site}>Visit its site</a>.</p>
      <div className="mt-8"><ModelTable rows={rows} filters={false} /></div>
      <h2 className="mb-3 mt-14">Latest from {lab.name}</h2>
      <FeedList entries={feed.filter((e) => e.lab === lab.id)} showLab={false} />
    </>
  );
}
