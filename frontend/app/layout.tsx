import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Geist } from "next/font/google";
import { SiteHeader } from "@/components/site-header";
import "./globals.css";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jbMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Frontier AI Index",
  description: "Primary-source intelligence on the companies moving frontier AI.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#000000",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={cn(inter.variable, jbMono.variable, "font-sans", geist.variable)}
    >
      <body className="min-h-screen bg-black font-sans text-zinc-300 selection:bg-white/20 selection:text-white">
        <SiteHeader />
        <main className="min-h-[calc(100vh-3.5rem)] sm:min-h-[calc(100vh-4rem)]">{children}</main>
        <footer className="border-t border-white/[0.08] py-8 sm:py-12">
          <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:px-6 lg:px-8">
            <p className="text-sm text-zinc-500">
              <span className="font-medium text-zinc-300">Frontier AI Index</span>
              <span className="mx-3 text-zinc-700">|</span>
              Primary-source intelligence on the companies moving frontier AI.
            </p>
            <p className="text-[12px] text-zinc-600">
              Built on official sources, structured data, and live pipelines.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
