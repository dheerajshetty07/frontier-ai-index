import type { Model, Price } from "./types.ts";

export type Usage = { input: number; output: number };

/** Three input tokens per output token, a common mix when usage is unknown. */
export const TYPICAL: Usage = { input: 3, output: 1 };

/** Cost in dollars for a number of million tokens in and out. */
export const cost = (p: Price, u: Usage) => p.input * u.input + p.output * u.output;

type Comparable = Pick<Model, "id" | "lab" | "released" | "price" | "epoch">;

/** Models that score at least as well for at least 5% less money, best score first. */
export function betterValue<M extends Comparable>(model: M, all: M[], usage: Usage = TYPICAL, limit = 3): M[] {
  if (!model.price || !model.epoch) return [];
  const now = cost(model.price, usage), score = model.epoch.value;
  return all
    .filter((m) => m.id !== model.id && m.price && m.epoch && m.epoch.value >= score && cost(m.price, usage) < now * 0.95)
    .sort((a, b) => b.epoch!.value - a.epoch!.value)
    .slice(0, limit);
}

/** The best-scoring newer model from the same lab, at up to 1.5 times the cost. */
export function successor<M extends Comparable>(model: M, all: M[], usage: Usage = TYPICAL): M | null {
  if (!model.price || !model.epoch) return null;
  const limit = cost(model.price, usage) * 1.5;
  return all
    .filter((m) => m.lab === model.lab && m.released > model.released && m.epoch && m.epoch.value > model.epoch!.value && m.price && cost(m.price, usage) <= limit)
    .sort((a, b) => b.epoch!.value - a.epoch!.value)[0] ?? null;
}
