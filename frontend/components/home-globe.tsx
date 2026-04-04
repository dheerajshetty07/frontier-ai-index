"use client";

import dynamic from "next/dynamic";

const Globe = dynamic(() => import("@/components/ui/globe").then((m) => m.Globe), {
  ssr: false,
  loading: () => (
    <div className="aspect-square w-full animate-pulse rounded-full bg-white/[0.04]" aria-hidden />
  ),
});

export function HomeGlobe({ className }: { className?: string }) {
  return <Globe className={className} />;
}
