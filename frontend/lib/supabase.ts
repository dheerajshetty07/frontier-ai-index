import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder-key";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ── Type definitions matching the DB schema ──────────────────────────────────

export type Company = {
  id: number;
  Company: string;
  Description: string;
  Top_Models: string;
  Why_It_Matters_for_AGI: string;
  Country: string;
  Valuation_USD: string;
  CEO_Founder: string;
  Website: string;
  Cost_of_Top_Products: string;
  Tier: string;
  Open_Source_Models: string;
  Architecture_Type: string;
  Primary_Modality: string;
  Agentic_Coding_Platform: string;
  Compute_Infrastructure: string;
  Safety_Alignment_Focus: string;
  rss_feed_url: string | null;
  source_type: "rss" | "github" | "scrape" | null;
  last_article_date: string | null;
  created_at: string;
};

export type Article = {
  id: number;
  company_id: number;
  title: string;
  url: string;
  summary: string | null;
  published_at: string;
  source_type: "rss" | "github" | "scrape";
  sentiment: "positive" | "neutral" | "negative" | null;
  tier_score: number;
  relevance_score: number;
  created_at: string;
  companies?: Pick<Company, "Company" | "Tier" | "Country" | "Website">;
};

export type ValuationHistory = {
  id: number;
  company_id: number;
  valuation_usd: number;
  valuation_label: string;
  source_url: string | null;
  source_note: string | null;
  recorded_at: string;
  companies?: Pick<Company, "Company" | "Tier" | "Country">;
};

export type ApiPricing = {
  id: number;
  company_id: number;
  model_name: string;
  input_price_per_1m: number;
  output_price_per_1m: number;
  context_window: number | null;
  notes: string | null;
  pricing_url: string | null;
  recorded_at: string;
  companies?: Pick<Company, "Company" | "Tier">;
};

// ── Computed AGI score ────────────────────────────────────────────────────────

export function computeAgiScore(company: Company): {
  total: number;
  compute: number;
  safety: number;
  openness: number;
  modality: number;
  research: number;
} {
  const infra = company.Compute_Infrastructure?.toLowerCase() ?? "";
  const safety = company.Safety_Alignment_Focus?.toLowerCase() ?? "";
  const openSource = company.Open_Source_Models?.toLowerCase() ?? "";
  const modality = company.Primary_Modality?.toLowerCase() ?? "";

  const compute =
    infra.includes("100k") || infra.includes("200k") ? 5 :
    infra.includes("50k") || infra.includes("150k") ? 4 :
    infra.includes("10k") || infra.includes("custom") ? 3 :
    infra.includes("aws") || infra.includes("azure") || infra.includes("google") ? 2 : 1;

  const safetyScore =
    safety.includes("extensive") || safety.includes("constitutional") ? 5 :
    safety.includes("moderate") || safety.includes("framework") ? 3 :
    safety.includes("limited") || safety.includes("minimal") ? 1 : 2;

  const opennessScore =
    openSource.includes("yes") || openSource.includes("fully open") ? 5 :
    openSource.includes("partial") ? 3 :
    openSource.includes("no") ? 1 : 2;

  const modalityScore =
    modality.includes("robotics") ? 5 :
    modality.includes("multimodal") ? 4 :
    modality.includes("text") && modality.includes("image") ? 3 : 2;

  const research = 3; // placeholder — will be enriched via GitHub API

  const total = compute + safetyScore + opennessScore + modalityScore + research;

  return { total, compute, safety: safetyScore, openness: opennessScore, modality: modalityScore, research };
}

// ── Tier color helpers ────────────────────────────────────────────────────────

export const TIER_COLORS: Record<string, string> = {
  "Tier 1 - US/UK Foundation Labs": "#6272f1",
  "Tier 2 - Enterprise & Open Source": "#22d3ee",
  "Tier 3 - Chinese Frontier Labs": "#f59e0b",
  "Tier 4 - Asian Sovereign AI": "#34d399",
  "Tier 5 - Cloud & Infrastructure": "#a78bfa",
  "Tier 6 - Embodied & Specialized": "#fb7185",
};

export const TIER_SHORT: Record<string, string> = {
  "Tier 1 - US/UK Foundation Labs": "Tier 1",
  "Tier 2 - Enterprise & Open Source": "Tier 2",
  "Tier 3 - Chinese Frontier Labs": "Tier 3",
  "Tier 4 - Asian Sovereign AI": "Tier 4",
  "Tier 5 - Cloud & Infrastructure": "Tier 5",
  "Tier 6 - Embodied & Specialized": "Tier 6",
};
