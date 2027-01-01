export type LabId =
  | "openai" | "anthropic" | "google" | "xai" | "meta" | "mistral"
  | "deepseek" | "qwen" | "moonshot" | "zai" | "minimax" | "cohere" | "sarvam";

export type Price = { input: number; output: number };

/** The price as printed, when the lab doesn't charge in dollars. */
export type LocalPrice = Price & { currency: "INR" };

/** A change the lab has already published, with the day it takes effect. */
export type UpcomingPrice = Price & { from: string };

/** Where a price was read. "official" is the lab's own price page. */
export type PriceSource = "official" | "models.dev" | "openrouter";
export type PriceReading = Price & { source: PriceSource; url: string; local?: LocalPrice };

/**
 * confirmed   the lab's page and at least one catalogue agree
 * official    read on the lab's page, nothing else to compare with
 * catalogues  not readable on the lab's page, but two catalogues agree
 * single      one catalogue only
 * conflict    read on the lab's page, but no catalogue matches it; the lab wins
 * disputed    not readable on the lab's page, and two catalogues disagree
 * none        no API price published
 */
export type PriceCheck = "confirmed" | "official" | "catalogues" | "single" | "conflict" | "disputed" | "none";

export type Score = { value: number; low: number; high: number };

/** Independent tests, scored 0 to 100 percent. */
export type TestId = "science" | "math" | "facts";
export type TestScore = Score & { url: string | null };

export type Model = {
  id: string;
  slug: string;
  lab: LabId;
  name: string;
  released: string;
  /** Found on the lab's price page before any catalogue listed it, so most details are unknown. */
  pending: boolean;
  /** The lab calls it a beta on its price page. */
  beta: boolean;
  openWeights: boolean;
  weightsUrl: string | null;
  context: number | null;
  maxOutput: number | null;
  inputs: string[];
  reasoning: boolean;
  price: Price | null;
  upcomingPrice: UpcomingPrice | null;
  /** The lab's own undiscounted price, when it prints one beside a discount. */
  listPrice: Price | null;
  localPrice: LocalPrice | null;
  /** The lab's own condition on the price, such as an introductory period. */
  priceNote: string | null;
  priceReadings: PriceReading[];
  priceCheck: PriceCheck;
  epoch: Score | null;
  arena: (Score & { variant: string }) | null;
  /** Arena rating from coding conversations only. */
  coding: Score | null;
  tests: Partial<Record<TestId, TestScore>>;
  announcement: { title: string; url: string; date: string } | null;
};

export type NewsKind = "news" | "api" | "weights";
export type NewsItem = {
  id: string;
  lab: LabId;
  kind: NewsKind;
  date: string;
  title: string;
  summary: string | null;
  url: string;
};

export type PriceChange = {
  modelId: string;
  lab: LabId;
  name: string;
  date: string;
  before: Price;
  after: Price;
  /** A printed discount ran out and the list price now applies. */
  discountEnded?: true;
  source: PriceSource;
  url: string;
};

export type SourceStatus = {
  id: string;
  name: string;
  url: string;
  provides: string;
  ok: boolean;
  checkedAt: string;
  lastSuccess: string | null;
  records: number;
  error: string | null;
};

export type Status = { checkedAt: string; sources: SourceStatus[] };
