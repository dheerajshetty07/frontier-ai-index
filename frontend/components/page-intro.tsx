import { cn } from "@/lib/utils";

export function PageIntro({
  eyebrow,
  title,
  description,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  className?: string;
}) {
  return (
    <div className={cn("mb-12 md:mb-16", className)}>
      {eyebrow ? (
        <p className="mb-3 font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-teal-500">
          {eyebrow}
        </p>
      ) : null}
      <h1 className="font-sans text-3xl font-medium tracking-tight text-white md:text-[2.25rem]">
        {title}
      </h1>
      {description ? (
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-zinc-400">
          {description}
        </p>
      ) : null}
    </div>
  );
}
