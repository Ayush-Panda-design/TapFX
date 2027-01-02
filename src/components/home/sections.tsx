import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { PlatformIcon } from "@/components/link-page/icons";
import { CheckList, Container, Price, ProductPhoto, SampleQr } from "@/components/marketing";
import { Morph } from "@/components/motion/page-main";
import { Reveal } from "@/components/motion/reveal";
import { LinkButton } from "@/components/ui";
import { FREE_AI_MONTHS, MASTER_DESIGNS, productBySlug, type Product, type ProductImage } from "@/lib/catalog";
import { PHOTOS } from "@/lib/photos";
import { AiDemo } from "./ai-demo";
import { MenuScreen, Phone } from "./phone";

/** A photo that fills its box and drifts a little while the page scrolls. The box needs `relative overflow-hidden`. */
function Backdrop({ photo, sizes, className = "" }: { photo: ProductImage; sizes: string; className?: string }) {
  return (
    <div className={`absolute inset-0 -z-10 ${className}`}>
      <Image src={photo.src} alt={photo.alt} fill sizes={sizes} className="drift object-cover" />
    </div>
  );
}

const OPENS = [
  ["google_review", "Google reviews"],
  ["whatsapp", "WhatsApp"],
  ["instagram", "Instagram"],
  ["upi", "UPI payment"],
  ["menu", "Menu"],
  ["youtube", "YouTube"],
  ["location", "Location"],
  ["facebook", "Facebook"],
  ["call", "Phone call"],
  ["website", "Website"],
  ["linkedin", "LinkedIn"],
  ["contact", "Save contact"],
];

/** A moving row of everything one tap can open. */
export function OpensStrip() {
  return (
    <section aria-label="What one tap can open" className="py-4">
      <Reveal from="none" loop className="marquee">
        <div className="marquee-row">
          {[0, 1].map((copy) => (
            <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0">
              {OPENS.map(([icon, label]) => (
                <li key={icon} className="mx-2 flex items-center gap-3 whitespace-nowrap rounded-full border border-blush bg-white px-5 py-3 font-medium text-tap-black">
                  <span className="grid size-5 place-items-center [&_svg]:size-full">
                    <PlatformIcon platform={icon} mono="#000000" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          ))}
        </div>
      </Reveal>
    </section>
  );
}

const PLACES: { photo: ProductImage; title: string; text: string; box: string; sizes: string }[] = [
  { photo: PHOTOS.cafe, title: "Cafés", text: "Reviews, Instagram and UPI from one card on the counter.", box: "sm:col-span-2 lg:row-span-2", sizes: "(min-width: 1024px) 560px, 95vw" },
  { photo: PHOTOS.salon, title: "Salons", text: "A review right after the haircut.", box: "", sizes: "(min-width: 640px) 300px, 95vw" },
  { photo: PHOTOS.gym, title: "Gyms", text: "Classes, WhatsApp and location.", box: "lg:row-span-2", sizes: "(min-width: 640px) 300px, 95vw" },
  { photo: PHOTOS.boutique, title: "Shops", text: "This week's offer on the same card.", box: "", sizes: "(min-width: 640px) 300px, 95vw" },
  { photo: PHOTOS.hotel, title: "Hotels", text: "Website, directions and a call to the front desk.", box: "sm:col-span-2 lg:col-span-4", sizes: "(min-width: 1024px) 1150px, 95vw" },
];

export function Places() {
  return (
    // On a phone the places are swiped sideways; from there up they are a grid.
    <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-3 sm:mx-0 sm:grid sm:auto-rows-[15rem] sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0 lg:auto-rows-[16rem] lg:grid-cols-4">
      {PLACES.map((p, i) => (
        <Reveal as="li" from="zoom" delay={i * 80} key={p.title} className={`group relative isolate h-80 w-[78vw] shrink-0 snap-start overflow-hidden rounded-[2rem] bg-night text-white sm:h-auto sm:w-auto ${p.box}`}>
          <Backdrop photo={p.photo} sizes={p.sizes} className="transition-transform duration-700 group-hover:scale-105" />
          <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-night-deep/90 via-night-deep/25 to-transparent" />
          <div className="flex h-full flex-col justify-end p-6">
            <h3 className="font-display text-2xl sm:text-3xl">{p.title}</h3>
            <p className="mt-1 max-w-sm text-white/85">{p.text}</p>
          </div>
        </Reveal>
      ))}
    </ul>
  );
}

/** All Master designs in an endless row. */
export function DesignRow() {
  return (
    <Reveal from="none" loop className="marquee -my-6 py-6">
      <div className="marquee-row" style={{ "--time": "55s" } as CSSProperties}>
        {[0, 1].map((copy) => (
          <ul key={copy} aria-hidden={copy === 1} className="flex shrink-0 items-center">
            {MASTER_DESIGNS.map((d, i) => (
              <li key={d.src} className={`relative mx-3 shrink-0 overflow-hidden rounded-2xl shadow-xl transition-transform duration-500 hover:-translate-y-3 ${i % 2 ? "mt-8" : "mb-8"}`}>
                <Image src={d.src} alt={copy ? "" : d.alt} width={d.width} height={d.height} sizes="230px" className="h-72 w-auto max-w-none sm:h-[21rem]" />
                <SampleQr src={d.src} />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </Reveal>
  );
}

export function AiSection() {
  return (
    <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
      <Reveal from="left">
        <p className="inline-block rounded-full bg-primary-soft px-4 py-1.5 text-sm font-semibold text-primary">Master and Magic cards</p>
        <h2 className="headline mt-4 text-balance text-3xl sm:text-5xl sm:leading-[1.1]">
          Happy customers often <em>don&apos;t know</em> what to write
        </h2>
        <p className="mt-5 text-lg text-muted-foreground">
          They tap what stood out, and AI suggests a short draft. They change it to their own words and post it on Google themselves.
        </p>
        <CheckList
          className="mt-6"
          items={[
            "Your customer picks the stars and posts it, never the AI",
            `Free for ${FREE_AI_MONTHS.master} months with Master and ${FREE_AI_MONTHS.magic} months with Magic`,
            "Magic cards also write in your customers' language",
          ]}
        />
        <LinkButton href="/cards#master" variant="secondary" arrow className="mt-8 h-12 px-6 text-base">
          See the Master card
        </LinkButton>
      </Reveal>
      <Reveal from="right">
        <AiDemo />
      </Reveal>
    </div>
  );
}

function Panel({ photo, shade, className = "", children }: { photo: ProductImage; shade: string; className?: string; children: ReactNode }) {
  return (
    <div className={`stage group h-full rounded-[2.5rem] before:hidden after:hidden ${className}`}>
      <Backdrop photo={photo} sizes="(min-width: 1024px) 1150px, 100vw" />
      <div aria-hidden className={`absolute inset-0 -z-10 ${shade}`} />
      {children}
    </div>
  );
}

function Actions({ product, free }: { product: Product; free?: { href: string; label: string } }) {
  return (
    <div className="mt-6 flex flex-wrap gap-3">
      {free ? <LinkButton href={free.href} className="h-12 px-6 text-base">{free.label}</LinkButton> : <LinkButton href={`/order?product=${product.slug}`} className="h-12 px-6 text-base">Order now</LinkButton>}
      <LinkButton href={product.href} variant="glass" className="h-12 px-6 text-base">
        See details
      </LinkButton>
    </div>
  );
}

/** The other products, each in the place it is used. */
export function MoreProducts() {
  const menu = productBySlug("menu")!;
  const small = [
    { product: productBySlug("business")!, photo: PHOTOS.handshake, free: { href: "/my-cards/new/business", label: "Make your free card" } },
    { product: productBySlug("vehicle")!, photo: PHOTOS.car, free: undefined },
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Reveal loop className="lg:col-span-2">
        <Panel photo={PHOTOS.restaurant} shade="bg-gradient-to-t from-night-deep via-night-deep/80 to-night-deep/40 md:bg-gradient-to-r md:from-night-deep/95 md:via-night/75 md:to-wine/15">
          <div className="grid items-center gap-8 px-6 pt-10 sm:px-10 md:grid-cols-[1.25fr_1fr] md:pt-0">
            <div className="md:py-16">
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-rose">{menu.kind}</p>
              <h3 className="mt-3 font-display text-3xl sm:text-5xl">{menu.name}</h3>
              <p className="mt-4 max-w-md text-lg text-white/85">{menu.summary}</p>
              <div className="mt-5">
                <Price product={menu} />
              </div>
              <Actions product={menu} free={{ href: "/my-cards/new/menu", label: "Make your free menu" }} />
            </div>
            <div role="img" aria-label="A sample menu with dish photos and prices on a phone" className="mx-auto h-80 w-56 md:h-[30rem] md:w-64 md:self-end md:pt-10">
              <Phone>
                <MenuScreen />
              </Phone>
            </div>
          </div>
        </Panel>
      </Reveal>
      {small.map(({ product, photo, free }, i) => (
        <Reveal key={product.slug} loop from={i ? "right" : "left"}>
          <Panel photo={photo} shade="bg-gradient-to-t from-night-deep via-night-deep/75 to-wine/30">
            <div className="flex h-full flex-col p-6 sm:p-10">
              <div className="float mx-auto mb-10 mt-2 w-64 max-w-full sm:w-72" style={{ "--r": i ? "3deg" : "-4deg" } as CSSProperties}>
                <Morph name={`product-${product.slug}`}>
                  <div>
                    <ProductPhoto image={product.image!} className="shadow-2xl" />
                  </div>
                </Morph>
              </div>
              <p className="mt-auto text-sm font-semibold uppercase tracking-[0.18em] text-rose">{product.kind}</p>
              <h3 className="mt-2 font-display text-3xl">{product.name}</h3>
              <p className="mt-3 text-white/85">{product.summary}</p>
              <div className="mt-4">
                <Price product={product} />
              </div>
              <Actions product={product} free={free} />
            </div>
          </Panel>
        </Reveal>
      ))}
    </div>
  );
}

export function BookletBand() {
  return (
    <Container>
      <Reveal className="relative grid items-center gap-8 rounded-[2rem] border border-border bg-card p-7 shadow-[0_24px_60px_-40px_var(--warm-shadow)] sm:grid-cols-[1fr_auto] sm:p-12">
        <div>
          <h2 className="text-3xl sm:text-4xl">TapFX Booklet</h2>
          <p className="mt-3 max-w-xl text-lg text-muted-foreground">
            Every card, its features and its price in one short read. Open it on your phone or download the PDF.
          </p>
          <LinkButton href="/booklet" arrow className="mt-6 h-12 px-6 text-base">
            Open booklet
          </LinkButton>
        </div>
        <BookDrawing />
      </Reveal>
    </Container>
  );
}

function BookDrawing() {
  const page = "M0 0h86v118H0z";
  return (
    <svg viewBox="0 0 220 160" aria-hidden className="mx-auto h-40 w-56">
      <ellipse cx="110" cy="146" rx="88" ry="8" fill="var(--primary)" opacity="0.14" />
      <g transform="translate(24 18) skewY(6)">
        <path d={page} fill="var(--wine)" />
        <path d="M14 20h46M14 32h34" stroke="#fff" strokeWidth="6" strokeLinecap="round" />
        <rect x="14" y="58" width="58" height="40" rx="6" fill="var(--rose)" />
      </g>
      <g transform="translate(110 27) skewY(-6)">
        <path d={page} fill="#fff" stroke="var(--blush)" />
        {[0, 1, 2].map((n) => (
          <g key={n} transform={`translate(12 ${16 + n * 33})`}>
            <rect width="20" height="24" rx="3" fill="var(--crimson)" opacity={1 - n * 0.25} />
            <path d="M28 6h34M28 16h22" stroke="var(--blush)" strokeWidth="5" strokeLinecap="round" />
          </g>
        ))}
      </g>
    </svg>
  );
}
