"use client";

import { useEffect, useState, useCallback } from "react";
import { supabase, type Article, TIER_COLORS, TIER_SHORT } from "@/lib/supabase";
import { formatDistanceToNow } from "date-fns";
import { ExternalLink, RefreshCw, Rss, Github, Globe, Filter, Search } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { PageIntro } from "@/components/page-intro";
import { cleanCompanyDisplayName } from "@/lib/country-display";

const TIERS = ["All", "Tier 1", "Tier 2", "Tier 3", "Tier 4", "Tier 5", "Tier 6"];
const SOURCE_ICONS = {
  rss: Rss,
  github: Github,
  scrape: Globe,
};

export default function BriefPage() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [filtered, setFiltered] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [tierFilter, setTierFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  const hasActiveFilters = tierFilter !== "All";

  const fetchArticles = useCallback(async () => {
    setLoading(true);
    // Use created_at so ingested items appear even when published_at is years ago (e.g. GitHub releases).
    // 7-day window matches a weekly pipeline + backfills; tighten to 24h on created_at for "today only".
    const windowMs = 7 * 24 * 60 * 60 * 1000;
    const since = new Date(Date.now() - windowMs).toISOString();
    const { data, error } = await supabase
      .from("articles")
      .select(`*, companies(Company, Tier, Country, Website)`)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) {
      console.error("[brief] Supabase error:", error.message, error);
    }
    if (!error && data) {
      setArticles(data as Article[]);
      setLastRefresh(new Date());
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    fetchArticles();

    // Supabase Realtime — auto-refresh when n8n inserts new articles
    const channel = supabase
      .channel("articles-realtime")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "articles" }, () => {
        fetchArticles();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [fetchArticles]);

  useEffect(() => {
    let list = articles;
    if (tierFilter !== "All") {
      list = list.filter((a) => {
        const tier = a.companies?.Tier ?? "";
        return TIER_SHORT[tier] === tierFilter;
      });
    }
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter((a) => {
        const company = (a.companies?.Company ?? "").toLowerCase();
        const title = (a.title ?? "").toLowerCase();
        const summary = (a.summary ?? "").toLowerCase();
        return title.includes(q) || summary.includes(q) || company.includes(q);
      });
    }
    setFiltered(list);
  }, [articles, tierFilter, search]);

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <PageIntro
            eyebrow="Intelligence feed"
            title="Primary-source feed"
            description="Window: last 7 days • Updates on insert via Realtime"
            className="mb-0"
          />
          <div className="flex shrink-0 items-center gap-3">
            <span className="font-mono text-[11px] text-zinc-500">
              Updated {formatDistanceToNow(lastRefresh)} ago
            </span>
            <button
              type="button"
              onClick={fetchArticles}
              className="rounded-lg border border-white/[0.08] bg-white/[0.04] p-2 text-zinc-500 transition hover:border-white/[0.12] hover:text-zinc-300"
              aria-label="Refresh articles"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex min-w-0 flex-row items-center gap-2 sm:gap-3">
            <div className="relative min-w-0 flex-1">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-600" />
              <input
                type="text"
                placeholder="Search title, company, summary…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full min-w-0 rounded-lg border border-white/[0.08] bg-black py-2.5 pl-9 pr-4 text-sm text-zinc-100 placeholder-zinc-600 outline-none transition focus:border-white/[0.16] focus:ring-0"
              />
            </div>
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              aria-controls="feed-filters-panel"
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
              id="feed-filters-panel"
              className="max-h-[min(70vh,520px)] overflow-y-auto rounded-xl border border-white/[0.08] bg-[#050505] p-4 shadow-inner sm:max-h-none sm:overflow-visible"
            >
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
            </div>
          )}
        </div>

        {loading && articles.length === 0 ? (
          <div className="grid gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse rounded-xl border border-white/[0.04] bg-[#050505] p-5">
                <div className="mb-3 h-4 w-3/4 rounded bg-white/[0.04]" />
                <div className="mb-2 h-3 w-full rounded bg-white/[0.02]" />
                <div className="h-3 w-5/6 rounded bg-white/[0.02]" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.04] bg-[#050505] p-12 text-center">
            <p className="text-sm text-zinc-500">
              No articles in the last 7 days for this filter.
            </p>
            <p className="mt-2 text-xs text-zinc-600">
              The n8n pipeline runs on schedule; check Supabase env vars and RLS policies if this stays empty.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {filtered.map((article) => {
              const tier = article.companies?.Tier ?? "";
              const color = TIER_COLORS[tier] ?? "#6272f1";
              const SourceIcon = SOURCE_ICONS[article.source_type] ?? Globe;
              const companyLabel = cleanCompanyDisplayName(
                article.companies?.Company ?? "Unknown"
              );

              return (
                <a
                  key={article.id}
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block rounded-xl border border-white/[0.04] bg-[#050505] p-5 transition-all hover:border-white/[0.08] hover:bg-[#0A0A0A]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="mb-3 flex flex-wrap items-center gap-3">
                        <span
                          className="font-mono text-[10px] font-medium uppercase tracking-wider"
                          style={{ color }}
                        >
                          {companyLabel}
                        </span>
                        <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-zinc-600">
                          <SourceIcon size={12} />
                          {article.source_type === "scrape" ? "index" : article.source_type}
                        </span>
                        {article.published_at && (
                          <span className="font-mono text-[10px] uppercase text-zinc-600">
                            {formatDistanceToNow(new Date(article.published_at))} ago
                          </span>
                        )}
                      </div>
                      <h3 className="mb-2 line-clamp-2 text-[15px] font-medium leading-snug text-zinc-100 group-hover:text-white">
                        {article.title}
                      </h3>
                      {article.summary && (
                        <p className="line-clamp-3 text-sm leading-relaxed text-zinc-500">
                          {article.summary}
                        </p>
                      )}
                    </div>
                    <ExternalLink
                      size={14}
                      className="mt-1 shrink-0 text-zinc-700 transition-colors group-hover:text-zinc-400"
                    />
                  </div>
                </a>
              );
            })}
          </div>
        )}

        <p className="pt-2 text-center font-mono text-[11px] text-zinc-600">
          {filtered.length} articles · Supabase Realtime
        </p>
      </div>
    </AppShell>
  );
}
