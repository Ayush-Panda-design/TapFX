import type { CSSProperties } from "react";
import { NfcIcon, ProductPhoto } from "@/components/marketing";
import { Tilt } from "@/components/motion/tilt";
import { LinkButton } from "@/components/ui";
import { BRAND } from "@/lib/brand";
import { MASTER_DESIGNS } from "@/lib/catalog";
import { LinkPageScreen, Phone, WaitingScreen } from "./phone";

export function Hero() {
  const words = BRAND.headline.split(" ");
  return (
    <section className="stage">
      <div aria-hidden className="stage-dots" />
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-12 sm:px-6 sm:pt-16 lg:min-h-[min(46rem,calc(100svh-4rem))] lg:grid-cols-[1.05fr_0.95fr] lg:pb-16">
        <div>
          <p className="rise inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-sm font-medium backdrop-blur" style={{ "--delay": "0ms" } as CSSProperties}>
            <NfcIcon className="size-4 text-sky-blue" /> {BRAND.tagline}
          </p>
          <h1 className="mt-6 text-balance text-[2.6rem] leading-[1.08] sm:text-6xl xl:text-[4.3rem]">
            {words.map((w, i) => (
              <span key={i}>
                <span className="word" style={{ "--i": i } as CSSProperties}>
                  {w === "digitally" || w === "unique" ? <span className="text-glow pr-[0.08em]">{w}</span> : w}
                </span>{" "}
              </span>
            ))}
          </h1>
          <p className="rise mt-6 max-w-xl text-lg text-white/75">
            {BRAND.description} One tap or scan opens your Google reviews, all your links or your own branded page.
          </p>
          <div className="rise mt-8 flex flex-wrap gap-3" style={{ "--delay": "550ms" } as CSSProperties}>
            <LinkButton href="/cards" className="h-13 px-7 text-base shadow-[0_10px_40px_-8px_var(--electric-blue)]">
              TapFX Cards
            </LinkButton>
            <LinkButton href="/order" variant="glass" className="h-13 px-7 text-base">
              Order now
            </LinkButton>
          </div>
          <ul className="rise mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/70" style={{ "--delay": "700ms" } as CSSProperties}>
            {["No app needed", "Change the link any time", "NFC and QR on every card"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <span aria-hidden className="size-1.5 rounded-full bg-sky-blue" /> {t}
              </li>
            ))}
          </ul>
        </div>

        <div className="rise" style={{ "--delay": "300ms" } as CSSProperties}>
          <Tilt max={6} className="mx-auto w-full max-w-[32rem]">
            <div className="relative aspect-[1/0.98]">
              <div className="absolute left-[1%] top-[9%] w-[51%] -rotate-6">
                <ProductPhoto image={{ ...MASTER_DESIGNS[0], alt: "TapFX Master card in classic blue, with a QR code that opens the cards page" }} priority className="shadow-2xl" />
                <div aria-hidden className="pointer-events-none absolute left-[76%] top-[52%] size-0">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="tap-ring absolute -left-24 -top-24 size-48 rounded-full border-2 border-sky-blue" style={{ "--i": i } as CSSProperties} />
                  ))}
                </div>
              </div>
              <div role="img" aria-label="A phone taps the card and a page opens with Google reviews, WhatsApp, Instagram, UPI and the menu" className="tap-phone absolute right-[2%] top-[2%] w-[43%]">
                <Phone>
                  <LinkPageScreen loop />
                  <WaitingScreen />
                </Phone>
              </div>
            </div>
          </Tilt>
          <p className="mt-4 hidden text-center text-sm text-white/60 lg:block">This QR code works. Scan it with your phone.</p>
        </div>
      </div>
    </section>
  );
}
