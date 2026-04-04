"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { supabase, type ApiPricing, type Company } from "@/lib/supabase";
import { AppShell } from "@/components/app-shell";
import { PageIntro } from "@/components/page-intro";
import { cleanCompanyDisplayName } from "@/lib/country-display";
import type { BarDatum } from "./pricing-input-price-chart";
import { format } from "date-fns";
import { Zap } from "lucide-react";

const PricingInputPriceChart = dynamic(
  () => import("./pricing-input-price-chart").then((m) => m.PricingInputPriceChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 animate-pulse rounded-lg border border-white/[0.04] bg-[#0A0A0A]" />
    ),
  }
);

function useIsNarrowChart() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return narrow;
}

function inputPriceNum(p: ApiPricing) {
  return Number(p.input_price_per_1m ?? NaN);
}

export default function PricingPage() {
  const isNarrowChart = useIsNarrowChart();
  const [pricing, setPricing] = useState<ApiPricing[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("api_pricing")
      .select("*, companies(Company, Tier)")
      .order("recorded_at", { ascending: false })
      .then(({ data, error }) => {
        if (error) {
          console.error("[pricing]", error.message);
          setFetchError(error.message);
        }
        if (data) setPricing(data as ApiPricing[]);
        setLoading(false);
      });
  }, []);

  const { latestByModel, latestPrices, withPrice } = useMemo(() => {
    const byModel: Record<string, ApiPricing> = {};
    pricing.forEach((p) => {
      const key = `${p.company_id}-${p.model_name}`;
      if (!byModel[key]) byModel[key] = p;
    });
    const sorted = Object.values(byModel).sort(
      (a, b) => (inputPriceNum(a) || 999) - (inputPriceNum(b) || 999)
    );
    const priced = sorted.filter((p) => Number.isFinite(inputPriceNum(p)));
    return { latestByModel: byModel, latestPrices: sorted, withPrice: priced };
  }, [pricing]);

  const barData = useMemo((): BarDatum[] =>
    withPrice.slice(0, 15).map((p) => {
      const fullName = p.model_name;
      return {
        name: fullName,
        fullName,
        company: (p.companies as unknown as Company)?.Company ?? "",
        input: Number(p.input_price_per_1m),
        output: Number(p.output_price_per_1m),
        tier: (p.companies as unknown as Company)?.Tier ?? "",
      };
    }), [withPrice]);

  const cheapest = withPrice[0];
  const mostExpensive = withPrice[withPrice.length - 1];

  return (
    <AppShell>
      <div className="space-y-10">
        <PageIntro
          eyebrow="Economics"
          title="API price monitor"
          description="Input and output price per 1M tokens — ingested on your n8n schedule."
        />

        <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.04] bg-[#050505] p-5">
          <div className="mb-1 flex items-center gap-1.5 text-xs text-zinc-500">
            <Zap size={11} className="text-emerald-400" /> Cheapest input
          </div>
          {fetchError ? (
            <div className="mt-2 text-sm text-amber-500">{fetchError}</div>
          ) : loading ? <div className="mt-2 h-8 animate-pulse rounded border border-white/[0.04] bg-white/[0.02]" /> : cheapest && Number.isFinite(inputPriceNum(cheapest)) ? (
            <>
              <div className="font-sans text-2xl font-medium tracking-tight text-emerald-400">${Number(cheapest.input_price_per_1m).toFixed(2)}<span className="text-sm font-normal text-zinc-600">/1M</span></div>
              <div className="mt-1 text-xs text-zinc-500">{cheapest.model_name} · {cleanCompanyDisplayName((cheapest.companies as unknown as Company)?.Company ?? "")}</div>
            </>
          ) : <div className="mt-2 flex h-8 items-center text-sm text-zinc-600">No data yet</div>}
        </div>
        <div className="rounded-xl border border-white/[0.04] bg-[#050505] p-5">
          <div className="mb-1 text-xs text-zinc-500">Models tracked</div>
          <div className="font-sans text-2xl font-medium tracking-tight text-white">{Object.keys(latestByModel).length || "—"}</div>
          <div className="mt-1 text-xs text-zinc-600">Across {new Set(withPrice.map(p => p.company_id)).size} companies</div>
        </div>
        <div className="rounded-xl border border-white/[0.04] bg-[#050505] p-5">
          <div className="mb-1 text-xs text-zinc-500">Most expensive</div>
          {loading ? <div className="mt-2 h-8 animate-pulse rounded border border-white/[0.04] bg-white/[0.02]" /> : mostExpensive && Number.isFinite(inputPriceNum(mostExpensive)) ? (
            <>
              <div className="font-sans text-2xl font-medium tracking-tight text-rose-400">${Number(mostExpensive.input_price_per_1m).toFixed(2)}<span className="text-sm font-normal text-zinc-600">/1M</span></div>
              <div className="mt-1 text-xs text-zinc-500">{mostExpensive.model_name} · {cleanCompanyDisplayName((mostExpensive.companies as unknown as Company)?.Company ?? "")}</div>
            </>
          ) : <div className="mt-2 flex h-8 items-center text-sm text-zinc-600">No data yet</div>}
        </div>
        </div>

        <div className="rounded-2xl border border-white/[0.04] bg-[#050505] p-3 shadow-2xl sm:p-6">
          <h2 className="mb-4 font-sans text-[15px] font-medium tracking-tight text-white sm:mb-6">
            Input price comparison ($/1M tokens)
          </h2>
        {loading ? (
          <div className="h-72 animate-pulse rounded-lg border border-white/[0.04] bg-[#0A0A0A]" />
        ) : barData.length === 0 ? (
          <div className="flex h-72 flex-col items-center justify-center gap-2 text-sm text-zinc-500">
            <p>No pricing data yet.</p>
            <p className="text-xs text-zinc-600">The n8n daily indexer will populate this once wired.</p>
          </div>
        ) : (
          <PricingInputPriceChart barData={barData} isNarrowChart={isNarrowChart} />
        )}
      </div>

        <div className="overflow-hidden rounded-2xl border border-white/[0.04] bg-[#050505] shadow-2xl">
          <div className="border-b border-white/[0.04] px-6 py-4">
            <h2 className="font-sans text-[15px] font-medium tracking-tight text-white">
              All models — latest prices
            </h2>
          </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.04] bg-white/[0.02]">
                {["Company", "Model", "Input $/1M", "Output $/1M", "Context", "Updated"].map((h) => (
                  <th key={h} className="whitespace-nowrap px-6 py-3 text-left font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-white/[0.04]">
                    {Array.from({ length: 6 }).map((__, j) => (
                      <td key={j} className="px-6 py-3.5"><div className="h-3 bg-white/[0.04] rounded animate-pulse" /></td>
                    ))}
                  </tr>
                ))
              ) : latestPrices.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-10 text-center text-sm text-zinc-500">No pricing data yet. Run the n8n &quot;API Pricing Monitor&quot; workflow or insert rows into api_pricing.</td></tr>
              ) : latestPrices.map((p) => {
                const company = (p.companies as unknown as Company);
                return (
                  <tr key={`${p.company_id}-${p.model_name}`} className="border-b border-white/[0.04] transition-colors hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-6 py-3.5 font-medium text-zinc-100">
                      {company?.Company ? cleanCompanyDisplayName(company.Company) : "—"}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs text-zinc-400">{p.model_name}</td>
                    <td className="px-6 py-3.5 font-medium text-emerald-400">
                      {p.input_price_per_1m != null ? `$${Number(p.input_price_per_1m).toFixed(2)}` : "—"}
                    </td>
                    <td className="px-6 py-3.5 font-medium text-rose-400">
                      {p.output_price_per_1m != null ? `$${Number(p.output_price_per_1m).toFixed(2)}` : "—"}
                    </td>
                    <td className="px-6 py-3.5 font-mono text-[10px] uppercase text-zinc-600">{p.context_window ? `${(p.context_window / 1000).toFixed(0)}K` : "—"}</td>
                    <td className="whitespace-nowrap px-6 py-3.5 font-mono text-[10px] uppercase text-zinc-600">
                      {p.recorded_at ? format(new Date(p.recorded_at), "MMM d") : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      </div>
    </AppShell>
  );
}
