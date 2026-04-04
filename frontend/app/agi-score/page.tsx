"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useCallback } from "react";
import { supabase, type Company, TIER_COLORS, computeAgiScore } from "@/lib/supabase";
import { AppShell } from "@/components/app-shell";
import { PageIntro } from "@/components/page-intro";
import { cleanCompanyDisplayName } from "@/lib/country-display";
import type { ScoredCompany } from "./agi-breakdown-card";
import { AXES } from "./agi-axes";
import { Trophy, X } from "lucide-react";

const AgiBreakdownCard = dynamic(
  () => import("./agi-breakdown-card").then((m) => m.AgiBreakdownCard),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-2xl border border-white/[0.04] bg-[#050505] p-6">
        <div className="h-[260px] animate-pulse rounded-lg bg-white/[0.03]" />
        <div className="mt-4 grid grid-cols-5 gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded bg-white/[0.03]" />
          ))}
        </div>
      </div>
    ),
  }
);

const MEDALS = ["🥇", "🥈", "🥉"];

function useIsBelowLg() {
  const [below, setBelow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setBelow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return below;
}

function AlgorithmCard() {
  return (
    <div className="rounded-2xl border border-white/[0.04] bg-[#050505] p-5">
      <h3 className="mb-3 font-mono text-xs font-semibold uppercase tracking-wider text-zinc-500">
        Scoring algorithm
      </h3>
      <div className="space-y-2 text-xs text-zinc-600">
        <p><span className="text-zinc-400">Compute:</span> GPU cluster size + custom silicon (1–5)</p>
        <p><span className="text-zinc-400">Safety:</span> Safety framework maturity (1–5)</p>
        <p><span className="text-zinc-400">Openness:</span> Open weights / open source (1–5)</p>
        <p><span className="text-zinc-400">Modality:</span> Text=2 · Multimodal=4 · Robotics=5</p>
        <p><span className="text-zinc-400">Research:</span> Placeholder 3 — will use GitHub API</p>
        <p className="pt-1 text-zinc-700">Max score: 25 · Auto-updated from company data</p>
      </div>
    </div>
  );
}

export default function AgiScorePage() {
  const [companies, setCompanies] = useState<ScoredCompany[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ScoredCompany | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const isBelowLg = useIsBelowLg();

  useEffect(() => {
    supabase.from("companies").select("*").then(({ data }) => {
      if (data) {
        const scored = (data as Company[]).map((c) => ({
          ...c,
          scores: computeAgiScore(c),
        })).sort((a, b) => b.scores.total - a.scores.total);
        setCompanies(scored);
        setSelected(scored[0] ?? null);
      }
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (!isBelowLg) setDetailOpen(false);
  }, [isBelowLg]);

  useEffect(() => {
    if (!detailOpen || !isBelowLg) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDetailOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [detailOpen, isBelowLg]);

  const closeDetail = useCallback(() => setDetailOpen(false), []);

  const handleSelectRow = (company: ScoredCompany) => {
    setSelected(company);
    if (isBelowLg) setDetailOpen(true);
  };

  const rowHighlighted = (company: ScoredCompany) => {
    if (selected?.id !== company.id) return false;
    if (isBelowLg) return detailOpen;
    return true;
  };

  return (
    <AppShell>
      <div className="space-y-10">
        <PageIntro
          eyebrow="Scoring"
          title="AGI readiness"
          description="Heuristic scores across five dimensions from your company rows — useful for ranking, not prophecy."
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {AXES.map(({ key, label, icon: Icon, color }) => (
            <div key={key} className="flex items-center gap-2 rounded-xl border border-white/[0.04] bg-[#050505] p-3">
              <Icon size={14} style={{ color }} />
              <div>
                <div className="text-xs font-medium text-[#e8e6e3]">{label}</div>
                <div className="text-xs text-zinc-600">max 5</div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-white/[0.04] bg-[#050505]">
            <div className="border-b border-white/[0.04] px-5 py-4">
              <h2 className="flex items-center gap-2 font-display text-sm font-semibold text-[#e8e6e3]">
                <Trophy size={14} className="text-[#f59e0b]" /> Ranking
              </h2>
            </div>
            <div className="divide-y divide-white/[0.04]">
              {loading
                ? Array.from({ length: 10 }).map((_, i) => (
                    <div key={i} className="flex items-center gap-3 px-5 py-3 animate-pulse">
                      <div className="h-6 w-6 rounded-full bg-white/5" />
                      <div className="h-4 flex-1 rounded bg-white/5" />
                      <div className="h-4 w-10 rounded bg-white/5" />
                    </div>
                  ))
                : companies.map((company, idx) => {
                    const color = TIER_COLORS[company.Tier] ?? "#6272f1";
                    const pct = Math.round((company.scores.total / 25) * 100);
                    return (
                      <button
                        type="button"
                        key={company.id}
                        onClick={() => handleSelectRow(company)}
                        className={`flex w-full items-center gap-3 px-5 py-4 text-left transition-all hover:bg-white/[0.02] ${rowHighlighted(company) ? "bg-white/[0.04]" : ""}`}
                      >
                        <span className="w-6 text-center font-mono text-sm text-white/30">
                          {MEDALS[idx] ?? <span className="text-xs">{idx + 1}</span>}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-medium text-[#e8e6e3]">
                              {cleanCompanyDisplayName(company.Company)}
                            </span>
                            <span className="shrink-0 rounded-full px-1.5 py-0.5 text-xs" style={{ background: `${color}20`, color }}>
                              {company.Tier?.match(/Tier \d/)?.[0]}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center gap-2">
                            <div className="h-1 flex-1 overflow-hidden rounded-full bg-white/10">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{ width: `${pct}%`, background: color }}
                              />
                            </div>
                            <span className="shrink-0 text-xs text-zinc-600">{pct}%</span>
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-display text-lg font-semibold text-[#f4f1ec]">{company.scores.total}</div>
                          <div className="text-xs text-zinc-600">/ 25</div>
                        </div>
                      </button>
                    );
                  })}
            </div>
          </div>

          {/* Desktop & tablet: inline detail + algorithm (unchanged UX) */}
          <div className="hidden space-y-4 lg:block">
            {selected && (
              <>
                <AgiBreakdownCard company={selected} />
                <AlgorithmCard />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Mobile / narrow: full breakdown in overlay */}
      {isBelowLg && detailOpen && selected && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Company score breakdown"
          onClick={closeDetail}
        >
          <div
            className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-white/[0.08] bg-[#0A0A0A] shadow-2xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex justify-end border-b border-white/[0.06] bg-[#0A0A0A]/95 px-3 py-3 backdrop-blur-sm sm:px-4">
              <button
                type="button"
                onClick={closeDetail}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] text-zinc-500 transition hover:border-white/[0.12] hover:text-white"
                aria-label="Close details"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-4 p-4 pb-6">
              <AgiBreakdownCard company={selected} />
              <AlgorithmCard />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
