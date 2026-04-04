"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/brief", label: "Feed" },
  { href: "/companies", label: "Labs" },
  { href: "/valuations", label: "Valuations" },
  { href: "/pricing", label: "Economics" },
  { href: "/agi-score", label: "Frontier Score" },
];

function MobileMenuPortal({
  open,
  pathname,
  onClose,
}: {
  open: boolean;
  pathname: string;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !open || typeof document === "undefined") return null;

  const linkClass = (active: boolean) =>
    cn(
      "flex min-h-[52px] w-full items-center rounded-lg px-3 text-[16px] font-medium transition-colors",
      active
        ? "bg-white/[0.08] text-white"
        : "text-zinc-200 hover:bg-white/[0.06] hover:text-white"
    );

  return createPortal(
    <div className="md:hidden" data-mobile-nav-root>
      <button
        type="button"
        className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm"
        aria-label="Close menu"
        onClick={onClose}
      />
      <div
        id="mobile-nav"
        className="fixed inset-y-0 right-0 z-[110] flex h-[100dvh] w-[min(100vw-2.5rem,20rem)] max-w-[20rem] flex-col border-l border-white/[0.1] bg-[#0a0a0a] shadow-[0_0_40px_rgba(0,0,0,0.9)]"
        role="dialog"
        aria-modal="true"
        aria-label="Navigation menu"
      >
        <div className="flex shrink-0 items-center justify-between border-b border-white/[0.08] px-4 py-4">
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-zinc-400">
            Menu
          </span>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-300 hover:bg-white/[0.08] hover:text-white"
            aria-label="Close menu"
            onClick={onClose}
          >
            <X size={22} strokeWidth={1.75} />
          </button>
        </div>
        <nav
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4"
          aria-label="Main"
        >
          <ul className="flex flex-col gap-1">
            {NAV.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={linkClass(active)}
                    onClick={onClose}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="shrink-0 border-t border-white/[0.08] px-4 py-4">
          <p className="flex items-center gap-2 text-[12px] text-zinc-400">
            <span className="font-mono text-zinc-300">34</span>
            <span>labs tracked</span>
            <span
              className="h-1.5 w-1.5 rounded-full bg-teal-500/90 shadow-[0_0_8px_rgba(20,184,166,0.4)]"
              aria-hidden
            />
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mobileOpen]);

  const desktopLinkClass = (active: boolean) =>
    cn(
      "rounded-md px-3.5 py-1.5 text-[13px] font-medium transition-all duration-200",
      active
        ? "bg-white/[0.04] text-zinc-100"
        : "text-zinc-500 hover:bg-white/[0.02] hover:text-zinc-300"
    );

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.04] bg-black/80 backdrop-blur-xl supports-[backdrop-filter]:bg-black/60">
      <div className="mx-auto flex h-14 min-h-[3.5rem] max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:min-h-[4rem] sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex min-w-0 shrink items-center gap-2 transition-opacity hover:opacity-80 sm:gap-3"
          onClick={() => setMobileOpen(false)}
        >
          <div className="flex min-w-0 flex-col leading-none">
            <span className="truncate font-sans text-[14px] font-medium tracking-tight text-zinc-100 sm:text-[15px]">
              Frontier AI Index
            </span>
          </div>
        </Link>

        <nav
          className="hidden min-w-0 flex-1 items-center justify-center gap-1 md:flex"
          aria-label="Main"
        >
          {NAV.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={desktopLinkClass(active)}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden text-[11px] font-medium text-zinc-500 md:inline">
            <span className="font-mono text-zinc-400">34</span> labs tracked
          </span>
          <span
            className="hidden h-1.5 w-1.5 rounded-full bg-teal-500/90 shadow-[0_0_8px_rgba(20,184,166,0.4)] md:inline"
            aria-hidden
          />

          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-zinc-200 transition-colors hover:bg-white/[0.08] md:hidden"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            onClick={() => setMobileOpen((o) => !o)}
          >
            {mobileOpen ? <X size={22} strokeWidth={1.75} /> : <Menu size={22} strokeWidth={1.75} />}
          </button>
        </div>
      </div>

      <MobileMenuPortal open={mobileOpen} pathname={pathname} onClose={() => setMobileOpen(false)} />
    </header>
  );
}
