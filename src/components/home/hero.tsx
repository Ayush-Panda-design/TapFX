import type { CSSProperties } from "react";
import { SceneShapes, WavesIcon } from "@/components/scene";
import { CardStand } from "@/components/stands";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";

/** The word of the headline that stands on its own line, in crimson. */
const KEY = "digitally";

export function Hero() {
  const words = BRAND.headline.split(" ");
  return (
    <section className="scene">
      <SceneShapes />
      <div className="mx-auto grid max-w-[78rem] items-center gap-10 px-4 pb-24 pt-10 sm:px-6 sm:pb-32 sm:pt-14 lg:min-h-[min(48rem,calc(100svh-4.75rem))] lg:grid-cols-[1fr_1.06fr] lg:gap-8 lg:pb-28 lg:pt-6">
        <div>
          <p className="rise inline-flex items-center gap-2.5 rounded-full bg-primary-soft px-4 py-2 text-sm font-semibold text-primary sm:text-base" style={{ "--delay": "0ms" } as CSSProperties}>
            <WavesIcon className="size-4" /> {BRAND.tagline}
          </p>
          <h1 className="headline mt-6 text-[2.55rem] leading-[1.04] sm:text-6xl xl:text-[4.5rem]">
            {words.map((w, i) => (
              <span key={i}>
                <span className={w === KEY ? "block" : undefined}>
                  <span className="word relative" style={{ "--i": i } as CSSProperties}>
                    {w === KEY ? <em className="text-[1.1em]">{w}</em> : w}
                    {w === KEY && (
                      <svg aria-hidden viewBox="0 0 200 20" className="absolute left-[98%] top-[66%] w-[1.6em] overflow-visible">
                        <path d="M0 14C60 4 130 2 200 7" pathLength={1} className="draw-once" fill="none" stroke="var(--primary-ink)" strokeWidth="4" strokeLinecap="round" />
                      </svg>
                    )}
                  </span>
                </span>{" "}
              </span>
            ))}
          </h1>
          <p className="rise mt-6 max-w-xl text-lg text-muted-foreground sm:text-xl">
            {BRAND.description} One tap or scan opens your Google reviews, all your links or your own branded page.
          </p>
          <div className="rise mt-8 flex flex-wrap gap-3 sm:gap-4" style={{ "--delay": "550ms" } as CSSProperties}>
            <LinkButton href="/cards" arrow className="h-14 gap-3 px-8 text-base sm:text-lg">
              TapFX Cards
            </LinkButton>
            <LinkButton href="/order" variant="secondary" className="h-14 px-8 text-base sm:text-lg">
              Order now
            </LinkButton>
          </div>
          <ul className="rise mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground" style={{ "--delay": "700ms" } as CSSProperties}>
            {["No app needed", "Change the link any time", "NFC and QR on every card"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span aria-hidden className="size-1.5 rounded-full bg-crimson" /> {t}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <CardStand priority className="mx-auto w-full max-w-[42rem]" />
          <p className="mt-5 hidden text-center text-sm text-muted-foreground lg:block">These QR codes work. Scan one with your phone.</p>
        </div>
      </div>
    </section>
  );
}
