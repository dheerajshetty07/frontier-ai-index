import type { Usage } from "./compare.ts";

export type TaskId = "chat" | "documents" | "writing" | "support";
type Task = { id: TaskId; label: string; one: string; many: string; read: number; write: number };

/** Starting points, not measurements. Readers see the word counts and can change them. */
export const TASKS: Task[] = [
  { id: "chat", label: "Chat", one: "chat", many: "chats", read: 500, write: 300 },
  { id: "documents", label: "Long documents", one: "document", many: "documents", read: 5000, write: 300 },
  { id: "writing", label: "Writing drafts", one: "draft", many: "drafts", read: 300, write: 900 },
  { id: "support", label: "Customer support", one: "reply", many: "replies", read: 1500, write: 150 },
];

/** Either a task done so many times a day, in words, or exact millions of tokens a month. */
export type Plan = { task: TaskId | "tokens"; day: number; read: number; write: number; in: number; out: number };
export const START: Plan = { task: "chat", day: 20, read: 500, write: 300, in: 10, out: 2 };

export const taskOf = (p: Plan) => TASKS.find((t) => t.id === p.task) ?? null;

/** Million tokens a month: 30 days, and 100 tokens for every 75 words. */
export function usageOf(p: Plan): Usage {
  if (p.task === "tokens") return { input: p.in, output: p.out };
  const million = (words: number) => (words * p.day * 30) / 0.75 / 1e6;
  return { input: million(p.read), output: million(p.write) };
}

export const describe = (p: Plan) => {
  const t = taskOf(p);
  return t ? `${p.day.toLocaleString("en-US")} ${p.day === 1 ? t.one : t.many} a day` : `${p.in} million tokens in, ${p.out} million out`;
};

export const planQuery = (p: Plan) =>
  p.task === "tokens" ? `in=${p.in}&out=${p.out}` : `task=${p.task}&day=${p.day}&read=${p.read}&write=${p.write}`;

/** Reads a shared link. Links with only token amounts still work. Null when it holds no usage. */
export function planFrom(q: URLSearchParams): Plan | null {
  const n = (k: string, fallback: number) => { const v = Number(q.get(k)); return q.get(k) && Number.isFinite(v) && v >= 0 ? v : fallback; };
  const t = TASKS.find((x) => x.id === q.get("task"));
  if (t) return { ...START, task: t.id, day: n("day", START.day), read: n("read", t.read), write: n("write", t.write) };
  return q.has("in") || q.has("out") ? { ...START, task: "tokens", in: n("in", START.in), out: n("out", START.out) } : null;
}
