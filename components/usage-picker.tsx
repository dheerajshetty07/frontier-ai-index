"use client";
import { useState } from "react";
import { TASKS, taskOf, usageOf, type Plan } from "@/lib/usage";

/** Keeps what was typed, so the box can be emptied and refilled. */
function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(String(value));
  const parsed = (s: string) => Math.max(0, Number(s) || 0);
  return (
    <label><span className="mb-1 block text-sm text-soft">{label}</span>
      <input type="number" min={0} step="any" inputMode="decimal" className="field w-40" value={parsed(text) === value ? text : String(value)} onChange={(e) => { setText(e.target.value); onChange(parsed(e.target.value)); }} />
    </label>
  );
}

const amount = (millions: number) => {
  const n = millions * 1e6;
  return n >= 1e6 ? `${Number(millions.toFixed(1))} million` : Number(n.toPrecision(2)).toLocaleString("en-US");
};

export function UsagePicker({ plan, onChange }: { plan: Plan; onChange: (p: Plan) => void }) {
  const task = taskOf(plan), usage = usageOf(plan);
  const set = (patch: Partial<Plan>) => onChange({ ...plan, ...patch });
  return (
    <section aria-label="Your usage" id="usage" className="sheet scroll-mt-24 p-4 sm:p-6">
      <p id="usage-task" className="font-semibold">What do you use AI for?</p>
      <div className="-mx-1 mt-2 flex flex-wrap gap-1" role="group" aria-labelledby="usage-task">
        {TASKS.map((t) => (
          <button key={t.id} type="button" className="chip" aria-pressed={plan.task === t.id} onClick={() => set({ task: t.id, read: t.read, write: t.write })}>{t.label}</button>
        ))}
        <button type="button" className="chip" aria-pressed={!task} onClick={() => set({ task: "tokens", in: Number(usage.input.toFixed(3)), out: Number(usage.output.toFixed(3)) })}>I know my tokens</button>
      </div>

      {task ? (
        <>
          <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-3">
            <NumberField key={task.id} label={`How many ${task.many} a day?`} value={plan.day} onChange={(day) => set({ day })} />
            <p className="max-w-[56ch] sm:pb-1">
              About {Math.round(plan.day * 30).toLocaleString("en-US")} a month, each with {plan.read.toLocaleString("en-US")} words in and {plan.write.toLocaleString("en-US")} words out.{" "}
              <span className="text-soft">That is roughly {amount(usage.input)} tokens in and {amount(usage.output)} out.</span>
            </p>
          </div>
          <details className="mt-3 text-sm">
            <summary className="w-fit cursor-pointer py-1.5 text-link underline underline-offset-3">Change the word counts, or see how this works</summary>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-3 text-base" key={task.id}>
              <NumberField label="Words in, each time" value={plan.read} onChange={(read) => set({ read })} />
              <NumberField label="Words out, each time" value={plan.write} onChange={(write) => set({ write })} />
            </div>
            <div className="mt-3 max-w-[68ch] space-y-2 text-soft">
              <p>The word counts are our starting guesses, so change them to match your work. Words in covers everything the model reads, including instructions and earlier messages. We count 100 tokens as 75 English words, <a className="a" href="https://help.openai.com/en/articles/4936856-what-are-tokens-and-how-to-count-them">as OpenAI suggests</a>. Other languages often use more.</p>
              <p>These are costs for using a model through its API. A monthly ChatGPT or Claude plan is priced differently.</p>
              <p>Coding agents vary too much to estimate here. For Claude Code, <a className="a" href="https://code.claude.com/docs/en/costs">Anthropic reports</a> an average of about $13 per developer for each active day (read December 2026).</p>
            </div>
          </details>
        </>
      ) : (
        <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
          <NumberField label="Million input tokens a month" value={plan.in} onChange={(n) => set({ in: n })} />
          <NumberField label="Million output tokens a month" value={plan.out} onChange={(n) => set({ out: n })} />
        </div>
      )}
    </section>
  );
}
