import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HomeGlobe } from "@/components/home-globe";

export default function HomePage() {
  return (
    <div className="bg-black text-zinc-300">
      {/* Hero: split layout — copy and globe never stack on the same z-layer (no text blocking the sphere) */}
      <section className="relative overflow-hidden bg-black">
        {/* Ambient depth — subtle vignette + hairline grid (very low contrast) */}
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(255,255,255,0.06),transparent_55%)]"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:72px_72px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_45%,black,transparent)]"
          aria-hidden
        />

        <div className="relative mx-auto flex min-h-[calc(100vh-3.5rem)] w-full max-w-[1600px] flex-col justify-start px-4 pb-14 pt-5 sm:min-h-[calc(100vh-4rem)] sm:px-6 sm:pb-20 sm:pt-8 lg:min-h-[min(100vh-4rem,900px)] lg:px-10 lg:pb-20 lg:pt-4">
          <div className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-12 lg:items-center lg:gap-10 xl:gap-14">
            {/* Copy — desktop left; mobile below globe for a clear visual hierarchy */}
            <div className="animate-hero-reveal order-2 flex flex-col justify-center text-center text-balance lg:order-1 lg:col-span-5 lg:text-left xl:col-span-5">
              <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-zinc-500 sm:text-[11px] sm:tracking-[0.2em]">
                Frontier AI Index
              </p>
              <h1 className="mt-4 font-sans text-[1.75rem] font-semibold leading-[1.15] tracking-tight text-white sm:mt-5 sm:text-[2.5rem] sm:leading-[1.12] md:text-5xl lg:text-[3.25rem] lg:leading-[1.1] xl:text-[3.5rem]">
                Intelligence on the labs moving the frontier.
              </h1>
              <p className="mx-auto mt-5 max-w-md text-[15px] leading-relaxed text-zinc-400 sm:mt-6 sm:text-lg lg:mx-0 lg:max-w-lg">
                Track primary-source signals, capital, and model economics across the companies shaping frontier AI.
              </p>

              <div className="mt-8 flex flex-col items-stretch gap-3 sm:mt-9 sm:flex-row sm:items-center sm:justify-center lg:justify-start">
                <Link
                  href="/brief"
                  className="group inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-white px-6 text-[14px] font-medium text-black transition-colors hover:bg-zinc-200 sm:px-8 touch-manipulation"
                >
                  Open the Feed
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-1" />
                </Link>
                <Link
                  href="/companies"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-md border border-white/[0.12] bg-white/[0.03] px-6 text-[14px] font-medium text-zinc-200 backdrop-blur-sm transition-colors hover:border-white/20 hover:bg-white/[0.06] sm:px-8 touch-manipulation"
                >
                  Explore Labs
                </Link>
              </div>

              <p className="mt-8 font-mono text-[9px] uppercase tracking-[0.18em] text-zinc-600 sm:mt-10 sm:text-[11px] sm:tracking-[0.2em]">
                Official sources · Structured tracking · Live pipeline
              </p>
            </div>

            {/* Globe — larger, dedicated column; radial only softens edges */}
            <div className="order-1 flex min-h-[220px] items-center justify-center sm:min-h-[260px] lg:order-2 lg:col-span-7 lg:min-h-0 lg:justify-end">
              <div className="relative w-full max-w-[min(100%,420px)] sm:max-w-[min(92vw,520px)] md:max-w-[min(90vw,580px)] lg:max-w-none lg:w-[min(100%,min(760px,52vw))] xl:w-[min(100%,min(820px,50vw))]">
                <div className="relative aspect-square w-full">
                  <HomeGlobe className="h-full w-full opacity-[0.92]" />
                  <div
                    className="pointer-events-none absolute inset-[-8%] rounded-full bg-[radial-gradient(circle_at_50%_55%,transparent_0%,rgba(0,0,0,0.2)_45%,rgba(0,0,0,0.75)_100%)]"
                    aria-hidden
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Frontier AI & Features Structure */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8 lg:py-32">
        <div className="grid grid-cols-1 gap-10 sm:gap-14 lg:grid-cols-2 lg:gap-24">
          <div>
            <h2 className="text-sm font-medium uppercase tracking-wider text-zinc-500">
              Why Frontier AI Index
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-zinc-300 text-balance sm:mt-6 sm:text-xl sm:leading-relaxed md:text-2xl md:leading-snug">
              Most AI coverage is recycled commentary. Frontier AI Index stays closer to the source company feeds, release channels, and structured monitoring built for serious tracking.
            </p>
          </div>

          <div className="flex flex-col gap-12">
            <div>
              <h3 className="text-sm font-semibold text-zinc-100 uppercase tracking-widest">
                Primary-source feed
              </h3>
              <p className="mt-4 text-[15px] leading-relaxed text-zinc-400">
                A live view of new signals from official feeds, releases, and source pages.
              </p>
            </div>
            <div className="h-px w-8 bg-zinc-800" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-100 uppercase tracking-widest">
                Lab universe
              </h3>
              <p className="mt-4 text-[15px] leading-relaxed text-zinc-400">
                A structured directory of the companies shaping the frontier of AI.
              </p>
            </div>
            <div className="h-px w-8 bg-zinc-800" />
            <div>
              <h3 className="text-sm font-semibold text-zinc-100 uppercase tracking-widest">
                Capital and economics
              </h3>
              <p className="mt-4 text-[15px] leading-relaxed text-zinc-400">
                Valuations and model pricing in one operating surface.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Monitor Detail Section */}
      <section className="border-t border-white/[0.04] bg-[#050505] py-16 sm:py-24 lg:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl md:text-3xl">
              What you can monitor
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 sm:mt-16 sm:grid-cols-2 sm:gap-10 lg:mt-20 lg:grid-cols-3 lg:gap-12">
            {[
              { title: "Feed", copy: "The newest primary-source signals across tracked labs." },
              { title: "Labs", copy: "Tier, modality, openness, and source coverage at a glance." },
              { title: "Valuations", copy: "Capital history and comparative scale." },
              { title: "Economics", copy: "API pricing and context-window positioning." },
              { title: "Frontier Score", copy: "A transparent heuristic for comparing frontier posture." },
            ].map(({ title, copy }) => (
              <div key={title} className="flex flex-col">
                <div className="mb-6 h-px w-full bg-gradient-to-r from-teal-500/50 to-transparent" />
                <h3 className="text-lg font-medium text-zinc-100">{title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-zinc-500">{copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer CTA */}
      <section className="px-4 py-16 sm:px-6 sm:py-24 lg:py-32">
        <div className="mx-auto max-w-7xl text-center lg:px-8">
          <p className="mx-auto max-w-2xl text-base leading-relaxed text-zinc-400 text-balance sm:text-lg">
            Built for investors, operators, researchers, and anyone who needs a cleaner view of the frontier than the tech press can provide.
          </p>
          <h2 className="mt-8 text-2xl font-semibold tracking-tight text-white text-balance sm:mt-12 sm:text-3xl md:text-4xl">
            See the frontier with less noise.
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-[15px] leading-relaxed text-zinc-500 sm:mt-6">
            Move from scattered headlines to a structured view of the labs, signals, and economics that matter.
          </p>
          <div className="mt-8 flex justify-center text-center sm:mt-10">
            <Link
              href="/brief"
              className="group flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-white px-8 text-[14px] font-medium text-black transition-all hover:bg-zinc-200 touch-manipulation"
            >
              Open the Feed
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
