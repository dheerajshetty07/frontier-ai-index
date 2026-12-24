import type { Model, Score, TestScore } from "./types.ts";

export type Measured = Pick<Model, "epoch" | "coding" | "tests">;
export type Measure = {
  id: string;
  name: string;
  about: string;
  source: string;
  url: string;
  /** Ends of the scale. Percent tests run 0 to 100; ratings have no natural zero. */
  scale: [number, number] | null;
  read: (m: Measured) => Score | TestScore | null;
  show: (n: number) => string;
};

const whole = (n: number) => n.toFixed(0);
const percent = (n: number) => `${n.toFixed(0)}%`;

/** All independent: none of these numbers come from the labs being compared. */
export const MEASURES: Measure[] = [
  { id: "overall", name: "Overall", about: "Many tests combined into one score", source: "Epoch Capabilities Index", url: "https://epoch.ai/benchmarks", scale: null, read: (m) => m.epoch, show: whole },
  { id: "coding", name: "Coding", about: "People pick the better of two answers to coding questions", source: "Arena", url: "https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset", scale: null, read: (m) => m.coding, show: whole },
  { id: "science", name: "Science", about: "Graduate-level biology, physics and chemistry questions", source: "GPQA Diamond, run by Epoch AI", url: "https://epoch.ai/benchmarks/gpqa-diamond", scale: [0, 100], read: (m) => m.tests.science ?? null, show: percent },
  { id: "math", name: "Maths", about: "Hard, unpublished maths problems. OpenAI funded this test and can see part of it", source: "FrontierMath, run by Epoch AI", url: "https://epoch.ai/benchmarks/frontiermath", scale: [0, 100], read: (m) => m.tests.math ?? null, show: percent },
  { id: "facts", name: "Facts", about: "Short factual questions, answered from memory", source: "SimpleQA Verified, run by Epoch AI", url: "https://epoch.ai/benchmarks/simpleqa-verified", scale: [0, 100], read: (m) => m.tests.facts ?? null, show: percent },
];

/** Positions of the top scorer and any others whose margin of error reaches it. Empty with fewer than two scores. */
export function leaders(scores: (Score | null)[]): number[] {
  const ranked = scores.flatMap((s, i) => (s ? [{ s, i }] : [])).sort((a, b) => b.s.value - a.s.value);
  return ranked.length < 2 ? [] : ranked.filter((r) => r.s.high >= ranked[0].s.low).map((r) => r.i);
}
