export function Amount({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label><span className="mb-1 block text-sm text-soft">{label}</span>
      <input type="number" min={0} step="any" inputMode="decimal" className="field w-40" value={value} onChange={(e) => onChange(Math.max(0, e.target.valueAsNumber || 0))} />
    </label>
  );
}
