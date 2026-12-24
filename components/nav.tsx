"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [["/", "Today"], ["/models", "Models"], ["/compare", "Compare"], ["/watchlist", "Watchlist"], ["/sources", "Sources"]] as const;

export function Nav() {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-10 border-b border-line bg-paper max-sm:-top-12">
      <div className="wrap flex flex-wrap items-center gap-x-4 py-2 max-sm:pb-0 sm:min-h-16">
        <Link href="/" className="mr-auto py-1 text-lg font-[680] tracking-tight [font-stretch:112%]">Frontier AI Index</Link>
        <nav aria-label="Main" className="order-last -mx-1.5 flex w-full max-sm:justify-between sm:order-none sm:mx-0 sm:w-auto">
          {LINKS.map(([href, label]) => {
            const on = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link key={href} href={href} aria-current={on ? "page" : undefined}
                className={`px-1.5 py-2 text-[0.95rem] max-sm:flex max-sm:min-h-11 max-sm:items-center max-[359px]:px-1 max-[359px]:text-[0.85rem] whitespace-nowrap underline-offset-[7px] sm:px-3 ${on ? "font-semibold underline decoration-[3px]" : "text-soft hover:text-ink"}`}>
                {label}
              </Link>
            );
          })}
        </nav>
        <ThemeButton />
      </div>
    </header>
  );
}

function ThemeButton() {
  const flip = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch {}
  };
  const icon = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", "aria-hidden": true } as const;
  return (
    <button type="button" onClick={flip} aria-label="Switch between light and dark" title="Switch between light and dark" className="-mr-2.5 grid size-10 place-items-center rounded-md text-soft hover:text-ink">
      <svg {...icon} className="only-light"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.500 10.500Z" strokeLinejoin="round" /></svg>
      <svg {...icon} className="only-dark"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400" /></svg>
    </button>
  );
}
