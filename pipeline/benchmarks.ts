import { parse as csv } from "csv-parse/sync";
import type { Score, TestId } from "../lib/types.ts";

/** Tests Epoch AI runs itself, the same way for every lab, that most current models have taken. */
export const EPOCH_TESTS: Record<TestId, string> = {
  science: "gpqa_diamond.csv",
  math: "frontiermath_tiers_1_3_v2.csv",
  facts: "simpleqa_verified.csv",
};

export type TestResult = Score & { test: TestId; name: string; setting: string; url: string | null };

const table = (s: string) => csv(s, { columns: true, relax_column_count: true }) as Record<string, string>[];
const percent = (n: number) => Math.round(n * 1000) / 10;

/** Each model's best run on one test, in percent, with a 95% range. */
export function epochResults(test: TestId, results: string, metadata: string): TestResult[] {
  const names = new Map(table(metadata).map((m) => [m.model_version, m.model_group]));
  const best = new Map<string, TestResult>();
  for (const r of table(results)) {
    const version = r["Model version"], name = names.get(version);
    const raw = r["Best score (across scorers)"], score = Number(raw), error = Number(r.stderr);
    if (!name || !raw || !(score >= 0 && score <= 1)) continue;
    if ((best.get(name)?.value ?? -1) >= percent(score)) continue;
    const log = r["Log viewer"];
    best.set(name, {
      test, name, setting: version, value: percent(score),
      low: percent(Math.max(0, score - 1.96 * error)), high: percent(Math.min(1, score + 1.96 * error)),
      url: log?.startsWith("https://logs.epoch.ai/") ? log : null,
    });
  }
  return [...best.values()];
}
