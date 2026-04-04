"use client";

import { useEffect, useState } from "react";
import { supabase, type Company, TIER_COLORS, computeAgiScore } from "@/lib/supabase";
import { ExternalLink, Search, Globe, Code2, Shield, Cpu, Filter } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PageIntro } from "@/components/page-intro";
import { CountryChip } from "@/components/country-chip";
import { cleanCompanyDisplayName } from "@/lib/country-display";

const TIERS = ["All", "Tier 1", "Tier 2", "Tier 3", "Tier 4", "Tier 5", "Tier 6"];
const MODALITIES = ["All", "Text", "Multimodal", "Robotics", "Vision"];

function TierBadge({ tier }: { tier: string }) {
  const color = TIER_COLORS[tier] ?? "#6272f1";
  const short = tier.match(/Tier \d/)?.[0] ?? "Tier ?";
  return (
    <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: `${color}20`, color }}>
      {short}
    </span>
  );
}

function ScoreDot({ value, max = 5 }: { value: number; max?: number }) {
  return (
    <div className="flex gap-0.5">
      {Array.from({ length: max }).map((_, i) => (
        <div
          key={i}
          className="w-1.5 h-1.5 rounded-full"
          style={{ background: i < value ? "#6272f1" : "rgba(255,255,255,0.1)" }}
        />
      ))}
    </div>
  );
}

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([]);
  const [filtered, setFiltered] = useState<Company[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [tierFilter, setTierFilter] = useState("All");
  const [modalityFilter, setModalityFilter] = useState("All");
  const [openSourceOnly, setOpenSourceOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState<Company | null>(null);

  const hasActiveFilters =
    tierFilter !== "All" || modalityFilter !== "All" || openSourceOnly;

  useEffect(() => {
    supabase.from("companies").select("*").order("id").then(({ data }) => {
      if (data) setCompanies(data as Company[]);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    let result = companies;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) => c.Company.toLowerCase().includes(q) || c.Description?.toLowerCase().includes(q)
      );
    }
    if (tierFilter !== "All") {
      result = result.filter((c) => c.Tier?.includes(tierFilter));
    }
    if (modalityFilter !== "All") {
      result = result.filter((c) => c.Primary_Modality?.toLowerCase().includes(modalityFilter.toLowerCase()));
    }
    if (openSourceOnly) {
      result = result.filter((c) => c.Open_Source_Models?.toLowerCase().startsWith("yes"));
    }
    setFiltered(result);
  }, [companies, search, tierFilter, modalityFilter, openSourceOnly]);

  return (
    <AppShell>
      <div className="space-y-8">
        <PageIntro
          eyebrow="Lab universe"
          title="Company directory"
          description="34 frontier AI labs across six tiers — filter by modality, tier, or open-source posture."
        />

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Labs tracked", value: "34" },
            { label: "RSS feeds", value: "9" },
            { label: "GitHub feeds", value: "5" },
            { label: "Indexed", value: "20" },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-white/[0.04] bg-[#050505] p-4">
              <div className="font-sans text-2xl font-medium tracking-tight text-white">
                {s.value}
              </div>
              <div className="mt-0.5 text-xs text-zinc-500">{s.label}</div>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-3">
          {/* Same row on all breakpoints as desktop: search grows, Filters fixed width */}
          <div className="flex min-w-0 flex-row items-center gap-2 sm:gap-3">
            <div className="relative min-w-0 flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
              <input
                type="text"
                placeholder="Search companies..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-white/[0.08] bg-black py-2.5 pl-9 pr-4 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition focus:border-white/[0.16] focus:ring-0"
              />
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              aria-controls="labs-filters-panel"
              className={`flex h-[42px] min-w-[8.5rem] shrink-0 items-center justify-center gap-2 rounded-lg border px-3 text-sm font-medium transition-all sm:px-4 ${
                filtersOpen || hasActiveFilters
                  ? "border-white/[0.16] bg-white/[0.04] text-zinc-100"
                  : "border-white/[0.08] bg-black text-zinc-400 active:bg-white/[0.06] hover:border-white/[0.12] hover:text-zinc-200"
              }`}
            >
              <Filter size={16} className="shrink-0 opacity-80" aria-hidden />
              <span className="whitespace-nowrap">Filters</span>
              {hasActiveFilters && (
                <span className="rounded-full bg-teal-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-teal-400">
                  On
                </span>
              )}
            </button>
          </div>

          {filtersOpen && (
            <div
              id="labs-filters-panel"
              className="max-h-[min(70vh,520px)] overflow-y-auto rounded-xl border border-white/[0.08] bg-[#050505] p-4 shadow-inner sm:max-h-none sm:overflow-visible"
            >
              <div className="space-y-4">
                <div>
                  <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                    Tier
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {TIERS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTierFilter(t)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                          tierFilter === t
                            ? "border-teal-500/30 bg-teal-500/10 text-teal-400"
                            : "border-white/[0.04] bg-transparent text-zinc-500 hover:border-white/[0.08] hover:text-zinc-300"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                    Modality
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {MODALITIES.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setModalityFilter(m)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                          modalityFilter === m
                            ? "border-white/[0.12] bg-white/[0.04] text-zinc-200"
                            : "border-white/[0.04] bg-transparent text-zinc-500 hover:border-white/[0.08] hover:text-zinc-300"
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-zinc-600">
                    Other
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpenSourceOnly(!openSourceOnly)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${
                      openSourceOnly
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : "border-white/[0.04] bg-transparent text-zinc-500 hover:border-white/[0.08] hover:text-zinc-300"
                    }`}
                  >
                    Open source
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="animate-pulse rounded-xl border border-white/[0.04] bg-[#050505] p-5 h-40" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((company) => {
              const score = computeAgiScore(company);
              const displayName = cleanCompanyDisplayName(company.Company);
              const color = TIER_COLORS[company.Tier] ?? "#6272f1";
              return (
                <button
                  key={company.id}
                  type="button"
                  onClick={() => setSelected(company)}
                  className="group block rounded-xl border border-white/[0.04] bg-[#050505] p-5 text-left transition-all hover:border-white/[0.08] hover:bg-[#0A0A0A]"
                >
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-medium leading-snug text-zinc-100 transition-colors group-hover:text-white">
                        {displayName}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <CountryChip country={company.Country} />
                        <TierBadge tier={company.Tier} />
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-xs font-medium text-zinc-500">
                        {company.Valuation_USD || "—"}
                      </div>
                    </div>
                  </div>
                  <p className="mb-4 h-11 line-clamp-2 text-[13px] leading-relaxed text-zinc-500">{company.Description}</p>
                  
                  <div className="flex items-center justify-between border-t border-white/[0.04] pt-4">
                    <div>
                      <div className="mb-1 text-[10px] font-mono uppercase tracking-wider text-zinc-600">
                        AGI score
                      </div>
                      <ScoreDot value={Math.round(score.total / 4)} max={5} />
                    </div>
                    <div className="text-right">
                      <div className="mb-1 text-[10px] font-mono uppercase tracking-wider text-zinc-600">
                        Source
                      </div>
                      <div className="flex gap-2 text-xs text-zinc-500 font-mono text-[10px] uppercase">
                        {company.Open_Source_Models?.toLowerCase().startsWith("yes") && (
                          <span className="text-emerald-500">Open</span>
                        )}
                        <span style={{ color }}>{company.source_type === "scrape" ? "INDEX" : (company.source_type || "—")}</span>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
        <p className="text-center font-mono text-[11px] text-zinc-600">
          {filtered.length} of {companies.length} companies
        </p>

        {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div className="relative max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#0A0A0A] p-6 sm:p-8 shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-sans text-xl font-medium tracking-tight text-white">
                  {cleanCompanyDisplayName(selected.Company)}
                </h2>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <TierBadge tier={selected.Tier} />
                  <CountryChip country={selected.Country} />
                </div>
              </div>
              <button type="button" onClick={() => setSelected(null)} className="text-2xl leading-none text-zinc-600 hover:text-white transition-colors">
                ×
              </button>
            </div>
            
            <p className="mb-8 text-[15px] leading-relaxed text-zinc-400">{selected.Description}</p>
            
            <div className="grid grid-cols-2 gap-3 mb-6">
              {[
                { icon: Cpu, label: "Models", value: selected.Top_Models },
                { icon: Globe, label: "Valuation", value: selected.Valuation_USD },
                { icon: Shield, label: "Safety", value: selected.Safety_Alignment_Focus },
                { icon: Code2, label: "Open Source", value: selected.Open_Source_Models },
                { label: "Modality", value: selected.Primary_Modality },
                { label: "Architecture", value: selected.Architecture_Type },
                { label: "CEO/Founder", value: selected.CEO_Founder },
                { label: "Pricing", value: selected.Cost_of_Top_Products },
              ].map(({ label, value }) => value ? (
                <div key={label} className="rounded-xl border border-white/[0.04] bg-[#050505] p-4 text-left">
                  <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
                  <div className="line-clamp-2 text-sm font-medium text-zinc-200">{value}</div>
                </div>
              ) : null)}
            </div>
            
            {selected.Website && (
              <a href={selected.Website} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-zinc-300 transition-colors hover:text-white border border-white/[0.08] rounded-lg px-4 py-2 hover:bg-white/[0.02]">
                <ExternalLink size={14} /> Visit Website
              </a>
            )}
          </div>
        </div>
        )}
      </div>
    </AppShell>
  );
}
