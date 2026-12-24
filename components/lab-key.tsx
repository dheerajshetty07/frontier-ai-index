import type { Lab } from "@/lib/labs";
import type { LabId } from "@/lib/types";

export const labColor = (lab: LabId) => `var(--lab-${lab})`;

/** Colour key and filter in one. Eleven colours can't all be told apart, so picking a lab fades the rest. */
export function LabKey({ labs, selected, onSelect }: { labs: Lab[]; selected: LabId | null; onSelect: (l: LabId | null) => void }) {
  return (
    <div className="-mx-2 mt-3 flex flex-wrap" role="group" aria-label="Highlight a lab">
      {labs.map((l) => (
        <button key={l.id} type="button" aria-pressed={selected === l.id} onClick={() => onSelect(selected === l.id ? null : l.id)}
          className={`flex min-h-9 items-center max-sm:min-h-10 gap-2 rounded-md px-2 text-[0.95rem] ${selected === l.id ? "font-semibold underline underline-offset-4" : selected ? "text-soft" : "hover:underline hover:underline-offset-4"}`}>
          <span aria-hidden className="size-2.5 rounded-full" style={{ background: labColor(l.id) }} />{l.name}
        </button>
      ))}
    </div>
  );
}
