"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { supabase, type Company, type ValuationHistory, TIER_COLORS, TIER_SHORT } from "@/lib/supabase";
import { AppShell } from "@/components/app-shell";
import { PageIntro } from "@/components/page-intro";
import { CountryChip } from "@/components/country-chip";
import { cleanCompanyDisplayName } from "@/lib/country-display";
import { format } from "date-fns";

const ValuationAreaChart = dynamic(
  () => import("./valuation-area-chart").then((m) => m.ValuationAreaChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-72 animate-pulse rounded-lg border border-white/[0.04] bg-[#0A0A0A]" />
    ),
  }
);

export default function ValuationsPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [history, setHistory] = useState<ValuationHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [chartData, setChartData] = useState<Record<string, unknown>[]>([]);
  const [top10, setTop10] = useState<string[]>([]);

  useEffect(() => {
    async function load() {
      const [{ data: comps }, { data: hist }] = await Promise.all([
        supabase.from("companies").select("*").order("id"),
        supabase.from("valuation_history")
          .select("*, companies(Company, Tier, Country)")
          .order("recorded_at", { ascending: true }),
      ]);
      if (comps) setCompanies(comps as Company[]);
      if (hist) {
        setHistory(hist as ValuationHistory[]);
        buildChart(comps as Company[], hist as ValuationHistory[]);
      }
      setLoading(false);
    }
    load();
  }, []);

  function buildChart(comps: Company[], hist: ValuationHistory[]) {
    if (!hist.length) return;
    // Group by date
    const byDate: Record<string, Record<string, number>> = {};
    hist.forEach((h) => {
      const date = format(new Date(h.recorded_at), "MMM d");
      if (!byDate[date]) byDate[date] = {};
      const name = (h.companies as unknown as Company)?.Company ?? `Co${h.company_id}`;
      byDate[date][name] = h.valuation_usd / 1_000_000_000; // billions
    });
    const rows = Object.entries(byDate).map(([date, vals]) => ({ date, ...vals }));
    setChartData(rows);

    // Top 10 by latest valuation
    const latest: Record<string, number> = {};
    hist.forEach((h) => {
      const name = (h.companies as unknown as Company)?.Company ?? `Co${h.company_id}`;
      latest[name] = h.valuation_usd;
    });
    const sorted = Object.entries(latest).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([n]) => n);
    setTop10(sorted);
  }

  // Latest valuation per company
  const latestByCompany: Record<number, ValuationHistory> = {};
  history.forEach((h) => {
    if (!latestByCompany[h.company_id] || new Date(h.recorded_at) > new Date(latestByCompany[h.company_id].recorded_at)) {
      latestByCompany[h.company_id] = h;
    }
  });

  // Build table rows from companies table (fallback if no history yet)
  const tableRows = companies.map((c) => {
    const latest = latestByCompany[c.id];
    return { company: c, latest };
  }).sort((a, b) => {
    const av = a.latest?.valuation_usd ?? 0;
    const bv = b.latest?.valuation_usd ?? 0;
    return bv - av;
  });

  return (
    <AppShell>
      <div className="space-y-10">
        <PageIntro
          eyebrow="Capital"
          title="Valuation tracker"
          description="Funding rounds and market cap over time — updated on the schedule you set in n8n."
        />

        <div className="rounded-2xl border border-white/[0.04] bg-[#050505] p-6 shadow-2xl">
          <h2 className="mb-6 font-sans text-[15px] font-medium tracking-tight text-white">
            Top companies — valuation over time ($B)
          </h2>
        {loading ? (
          <div className="h-72 animate-pulse rounded-lg border border-white/[0.04] bg-[#0A0A0A]" />
        ) : chartData.length === 0 ? (
          <div className="flex h-72 items-center justify-center text-sm text-zinc-500">
            No valuation history yet — n8n weekly tracker will populate this.
          </div>
        ) : (
          <ValuationAreaChart chartData={chartData} top10={top10} />
        )}
      </div>

        <div className="overflow-hidden rounded-2xl border border-white/[0.04] bg-[#050505] shadow-2xl">
          <div className="border-b border-white/[0.04] px-6 py-4">
            <h2 className="font-sans text-[15px] font-medium tracking-tight text-white">
              Latest valuations
            </h2>
          </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.04] bg-white/[0.02]">
                {[
                  { h: "#", align: "text-left" },
                  { h: "Company", align: "text-left" },
                  { h: "Tier", align: "text-right sm:text-left" },
                  { h: "Country", align: "text-left" },
                  { h: "Valuation", align: "text-right sm:text-left" },
                  { h: "Source", align: "text-left" },
                ].map(({ h, align }) => (
                  <th key={h} className={`whitespace-nowrap px-3 py-3 font-mono text-[10px] uppercase tracking-wider text-zinc-500 sm:px-6 ${align}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 10 }).map((_, i) => (
                  <tr key={i} className="border-b border-white/[0.04]">
                    {Array.from({ length: 6 }).map((__, j) => (
                      <td key={j} className="px-3 py-3 sm:px-6"><div className="h-3 bg-white/5 rounded animate-pulse" /></td>
                    ))}
                  </tr>
                ))
              ) : tableRows.map((row, idx) => {
                const color = TIER_COLORS[row.company.Tier] ?? "#6272f1";
                const valLabel = row.latest?.valuation_label ?? row.company.Valuation_USD ?? "—";
                const tierShort = TIER_SHORT[row.company.Tier] ?? row.company.Tier?.match(/Tier \d/)?.[0] ?? "—";
                return (
                  <tr
                    key={row.company.id}
                    className="border-b border-white/[0.04] transition-colors hover:bg-white/[0.02]"
                  >
                    <td className="px-3 py-3.5 font-mono text-[11px] text-zinc-600 sm:px-6">{idx + 1}</td>
                    <td className="whitespace-nowrap px-3 py-3.5 font-medium text-zinc-100 sm:px-6">
                      {cleanCompanyDisplayName(row.company.Company)}
                    </td>
                    <td className="px-3 py-3.5 text-right sm:px-6 sm:text-left">
                      <span
                        className="inline-flex max-w-full items-center justify-end whitespace-nowrap rounded-full px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums sm:justify-start"
                        style={{ color }}
                      >
                        {tierShort}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 sm:px-6">
                      <CountryChip country={row.company.Country} />
                    </td>
                    <td className="whitespace-nowrap px-3 py-3.5 text-right font-medium text-white sm:px-6 sm:text-left">{valLabel}</td>
                    <td className="px-3 py-3.5 font-mono text-[10px] uppercase tracking-wider text-zinc-500 sm:px-6">{row.latest ? "n8n tracked" : "seed data"}</td>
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
