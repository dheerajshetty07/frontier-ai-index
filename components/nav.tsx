"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/", "Today"], ["/models", "Models"], ["/my-models", "My models"], ["/sources", "Sources"]] as const;

export function Nav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-8 py-2 sm:min-h-16">
        <Link href="/" className="py-1 text-lg font-[680] tracking-tight [font-stretch:112%]">Frontier AI Index</Link>
        <nav aria-label="Main" className="-mx-2 flex">
          {LINKS.map(([href, label]) => {
            const on = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`px-2 py-2 text-[0.95rem] underline-offset-[7px] sm:px-3 ${on ? "font-semibold underline decoration-front decoration-[3px]" : "text-soft hover:text-ink"}`}>
                {label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}

export function ThemeButton() {
  const flip = () => {
    const set = document.documentElement.style.colorScheme;
    const dark = set ? set === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    const next = dark ? "light" : "dark";
    document.documentElement.style.colorScheme = next;
    try { localStorage.setItem("theme", next); } catch {}
  };
  return <button type="button" onClick={flip} className="a">Switch light or dark</button>;
}
