import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { Ago } from "@/components/ago";
import { Credit } from "@/components/credit";
import { Nav } from "@/components/nav";
import { SITE, REPO } from "@/lib/site";
import { status } from "@/lib/data";
import "./globals.css";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Frontier AI Index: every frontier model, checked at the source", template: "%s | Frontier AI Index" },
  description: "Launches, prices and capability scores for frontier AI models, read from the labs' own pages and refreshed through the day.",
  alternates: { types: { "application/rss+xml": "/feed.xml" } },
  openGraph: { type: "website", siteName: "Frontier AI Index" },
};

/** Runs before first paint: the reader's choice, or their system setting. */
const theme = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})()`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <body className="flex min-h-dvh flex-col">
        <script dangerouslySetInnerHTML={{ __html: theme }} />
        <a href="#main" className="btn absolute left-4 top-3 z-20 -translate-y-20 focus:translate-y-0">Skip to content</a>
        <Nav />
        <main id="main" className="wrap flex-1 pb-20 pt-8 sm:pt-12">{children}</main>
        <footer className="border-t border-line py-8 text-sm text-soft">
          <div className="wrap flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
            <div className="space-y-3">
              <p>Data checked <Ago iso={status.checkedAt} />. Scores from <a className="a" href="https://epoch.ai/benchmarks">Epoch AI</a> and <a className="a" href="https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset">Arena</a> (CC BY 4.0).</p>
              <div className="flex items-center gap-5">
                <a className="a" href="/feed.xml">RSS</a>
                <a className="a" href={REPO}>Code on GitHub</a>
              </div>
            </div>
            <Credit />
          </div>
        </footer>
        <Analytics />
      </body>
    </html>
  );
}
