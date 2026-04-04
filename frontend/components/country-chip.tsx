import { cn } from "@/lib/utils";
import { getCountryDisplay } from "@/lib/country-display";

export function CountryChip({
  country,
  className,
}: {
  country: string | null | undefined;
  className?: string;
}) {
  const { flag, label } = getCountryDisplay(country);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-400",
        className
      )}
      title={label}
    >
      <span className="text-[13px] leading-none" aria-hidden>
        {flag}
      </span>
      <span className="max-w-[9rem] truncate normal-case tracking-normal text-zinc-500">
        {label}
      </span>
    </span>
  );
}
