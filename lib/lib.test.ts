import assert from "node:assert/strict";
import { test } from "node:test";
import { betterValue, cost, successor } from "./compare.ts";
import { buildFeed, listNames } from "./feed.ts";
import { leaders } from "./measures.ts";
import { money, tokens } from "./format.ts";
import type { Model, NewsItem } from "./types.ts";
import { START, planFrom, planQuery, usageOf } from "./usage.ts";

test("prices and context sizes read naturally", () => {
  assert.deepEqual([4, 2.5, 0.1, 0.07, 0.105].map(money), ["$4", "$2.50", "$0.10", "$0.07", "$0.105"]);
  assert.deepEqual([1048576, 1000000, 2000000, 262144].map(tokens), ["1M", "1M", "2M", "262K"]);
});

const model = (id: string, epoch: number, input: number, output: number) =>
  ({ id, slug: id, name: id, lab: "openai", released: "2026-12-11", price: { input, output }, priceCheck: "confirmed", epoch: { value: epoch, low: 0, high: 0 }, announcement: null }) as unknown as Model;

test("better value means cheaper and at least as capable", () => {
  const all = [model("a", 160, 5, 30), model("cheaper-better", 165, 1, 5), model("cheaper-worse", 150, 1, 5), model("dearer", 170, 9, 40)];
  assert.deepEqual(betterValue(all[0], all).map((m) => m.id), ["cheaper-better"]);
  assert.equal(cost({ input: 4, output: 20 }, { input: 10, output: 2 }), 80);
  // An output-heavy job can flip which model is cheaper.
  const cheapOut = [model("base", 150, 2, 10), model("dear-in", 150, 4, 4)];
  assert.equal(betterValue(cheapOut[0], cheapOut, { input: 1, output: 0 }).length, 0);
  assert.equal(betterValue(cheapOut[0], cheapOut, { input: 0, output: 1 }).length, 1);
});

test("a launch absorbs its own announcement and weights upload", () => {
  const m = { ...model("GPT-6", 1, 1, 1), announcement: { title: "Introducing GPT-6", url: "https://o/x", date: "2026-12-11" } };
  const item = (kind: NewsItem["kind"], title: string, url: string): NewsItem => ({ id: title, lab: "openai", kind, date: "2026-12-11", title, summary: "s", url });
  const feed = buildFeed([m], [item("news", "Introducing GPT-6", "https://o/x"), item("weights", "gpt-6", "https://h/g"), item("news", "Other", "https://o/y")], []);
  assert.deepEqual(feed.map((f) => [f.kind, f.summary]), [["launch", "s"], ["news", "s"]]);
  assert.equal(listNames(["A", "B", "C"]), "A, B and C");
});

test("successor is newer, same lab, higher scoring and similarly priced", () => {
  const old = { ...model("old", 150, 1, 1), released: "2026-01-01" };
  assert.equal(successor(old, [old, model("new", 160, 1, 1), model("weaker", 140, 1, 1), model("flagship", 175, 8, 40)])?.id, "new");
  assert.equal(successor(model("new", 160, 1, 1), [old]), null);
});

test("a leader needs a gap bigger than the margin of error", () => {
  const s = (value: number, margin: number) => ({ value, low: value - margin, high: value + margin });
  assert.deepEqual(leaders([s(90, 2), s(80, 2), null]), [0]);
  assert.deepEqual(leaders([s(80, 2), s(90, 2)]), [1]);
  assert.deepEqual(leaders([s(70, 2), s(90, 5), s(85, 5)]), [1, 2]);
  assert.deepEqual(leaders([s(90, 1), null]), []);
});

test("usage: tasks a day become tokens a month", () => {
  assert.deepEqual(usageOf(START), { input: 0.4, output: 0.24 });
  assert.equal(cost({ input: 5, output: 25 }, usageOf(START)), 8);
  assert.deepEqual(usageOf({ ...START, task: "tokens" }), { input: 10, output: 2 });
});

test("usage: a shared link brings back the same plan, and bad values fall back", () => {
  const read = (q: string) => planFrom(new URLSearchParams(q));
  const plan = { ...START, task: "documents" as const, day: 3, read: 4000, write: 0 };
  assert.deepEqual(read(planQuery(plan)), plan);
  assert.deepEqual(read("in=50&out=10"), { ...START, task: "tokens", in: 50, out: 10 });
  assert.deepEqual(read("task=chat&day=-4&read=abc"), START);
  assert.equal(read("m=x"), null);
});
