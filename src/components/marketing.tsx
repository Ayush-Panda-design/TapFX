import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { CARD_TEMPLATES } from "@/lib/cards/templates";
import { formatRupees, MASTER_DESIGNS, type Product, type ProductImage } from "@/lib/catalog";
import { Morph } from "./motion/page-main";
import { Reveal } from "./motion/reveal";
import { Tilt } from "./motion/tilt";
import { Curve } from "./scene";
import { ArrowIcon, Card, LinkButton } from "./ui";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

/** Standard width and side padding for public pages. */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("mx-auto max-w-6xl px-4 sm:px-6", className)}>{children}</div>;
}

const FAN = [MASTER_DESIGNS[3], MASTER_DESIGNS[0], MASTER_DESIGNS[5]];

/** Three cards held like a hand of cards, moving gently. Decoration only. */
export function CardFan({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cx("relative", className)}>
      {FAN.map((d, i) => (
        <div
          key={d.src}
          className="float absolute left-1/2 top-4 w-36 sm:top-14 sm:w-44"
          style={{ "--r": `${(i - 1) * 11}deg`, "--delay": `${i * -1700}ms`, marginLeft: `${(i - 1) * 5.2 - 5}rem`, zIndex: i === 1 ? 1 : 0 } as CSSProperties}
        >
          <ProductPhoto image={{ ...d, alt: "" }} className="shadow-2xl" />
        </div>
      ))}
    </div>
  );
}

/** A section's title with its crimson line, which draws itself. */
export function SectionHead({ title, intro, action }: { title: string; intro?: ReactNode; action?: ReactNode }) {
  return (
    <Reveal className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <h2 className="flex items-center gap-4 text-balance text-3xl sm:gap-6 sm:text-[2.6rem] sm:leading-tight">
          <span aria-hidden className="title-line h-[3px] w-8 shrink-0 rounded-full sm:w-16" />
          {title}
        </h2>
        {intro && <div className="mt-3 max-w-2xl text-lg text-muted-foreground sm:pl-[5.5rem]">{intro}</div>}
      </div>
      {action}
    </Reveal>
  );
}

export function Section({
  id,
  title,
  intro,
  muted,
  joined,
  children,
}: {
  id?: string;
  title?: string;
  intro?: ReactNode;
  /** On the darker cream, with wavy edges. */
  muted?: boolean;
  /** The part above already ends in this colour: no wave on top. */
  joined?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cx("scroll-mt-20", muted ? cx("relative isolate bg-sand pb-20 sm:pb-32", joined ? "pt-10" : "pt-20 sm:pt-32") : "py-14 sm:py-20")}>
      {muted && (
        <>
          {!joined && <Curve flip />}
          <Curve />
        </>
      )}
      <Container>
        {title && <SectionHead title={title} intro={intro} />}
        <div className={title ? "mt-9" : undefined}>{children}</div>
      </Container>
    </section>
  );
}

/** Offer price, with the MRP struck through and the saving, as Indian shops usually show it. */
export function Price({ product, size = "md" }: { product: Product; size?: "md" | "lg" }) {
  const saving = product.price - product.offerPrice;
  return (
    <div>
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className={cx("font-bold text-foreground", size === "lg" ? "text-3xl" : "text-2xl")}>
          {formatRupees(product.offerPrice)}
        </span>
        {saving > 0 && (
          <>
            <s className="text-muted-foreground" aria-label={`MRP ${formatRupees(product.price)}`}>
              {formatRupees(product.price)}
            </s>
            <span className="rounded-full bg-success-soft px-2 py-0.5 text-xs font-semibold text-success">
              Save {formatRupees(saving)}
            </span>
          </>
        )}
      </p>
      <p className="mt-0.5 text-sm text-muted-foreground">{product.priceNote}</p>
    </div>
  );
}

/** Where the white QR box is on each product picture: [x, y, width, height] as parts of the picture. */
const QR_BOX: Record<string, readonly number[]> = {
  ...Object.fromEntries(CARD_TEMPLATES.flatMap((t) => (t.image ? [[t.image.src, t.qrBox]] : []))),
  "/products/business-card.webp": [0.672, 0.355, 0.246, 0.39],
  "/products/menu-card-purple.webp": [0.235, 0.405, 0.53, 0.335],
};
const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

/** The sample QR code (a working one) in the empty box of a product picture. Not on paper: the booklet is printed from any address. */
export function SampleQr({ src }: { src: string }) {
  const box = QR_BOX[src];
  if (!box) return null;
  const [x, y, w, h] = box;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a small SVG of our own, nothing to optimise
    <img src="/sample-qr.svg" alt="" aria-hidden className="absolute object-contain p-[2%] print:hidden" style={{ left: pct(x), top: pct(y), width: pct(w), height: pct(h) }} />
  );
}

export function ProductPhoto({ image, className, priority }: { image: ProductImage; className?: string; priority?: boolean }) {
  return (
    <div className={cx("relative h-fit overflow-hidden rounded-2xl", className)}>
      <Image
        src={image.src}
        alt={image.alt}
        width={image.width}
        height={image.height}
        sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 90vw"
        preload={priority}
        className="h-auto w-full"
      />
      <SampleQr src={image.src} />
    </div>
  );
}

/**
 * Every Magic card is designed for one business, and real samples may only be shown with that business's
 * permission (guide page 13), so the product is shown as a neutral "your brand here" mock-up.
 */
export function MagicCardMock({ className }: { className?: string }) {
  return (
    // Sized in container units (cqw) so the mock-up keeps its proportions at any width, like a photo.
    <div className={cx("@container w-full", className, "rounded-2xl")}>
      <div
        role="img"
        aria-label="Magic card mock-up: your logo, business name and colours, with the QR code and NFC tap area"
        className="flex aspect-[2/3] w-full flex-col items-center justify-between rounded-2xl bg-brand-gradient p-[7cqw] text-white"
      >
        <div className="flex w-full flex-col items-center gap-[3cqw] pt-[3cqw]">
          <div className="grid size-[22cqw] place-items-center rounded-full border-2 border-dashed border-white/70 text-[5cqw] font-semibold">
            Logo
          </div>
          <p className="font-display whitespace-nowrap text-[10cqw] leading-none">Your Business</p>
          <p className="whitespace-nowrap text-[5cqw] text-white/80">Your colours · Your links</p>
        </div>
        <div className="flex w-full items-center justify-center gap-[6cqw]">
          <div className="grid size-[38cqw] place-items-center rounded-[4cqw] bg-white text-[6cqw] font-semibold text-wine">
            <span className="hidden print:inline">QR</span>
            {/* eslint-disable-next-line @next/next/no-img-element -- a small SVG of our own */}
            <img src="/sample-qr.svg" alt="" className="w-full p-[3cqw] print:hidden" />
          </div>
          <div className="text-center text-[5cqw] leading-tight">
            <NfcIcon className="mx-auto mb-[2cqw] size-[13cqw]" />
            Tap your
            <br />
            phone here
          </div>
        </div>
        <p className="whitespace-nowrap text-[5cqw] font-semibold tracking-wide text-white/90">{BRAND.poweredBy}</p>
      </div>
    </div>
  );
}

export function ProductVisual({ product, className, priority }: { product: Product; className?: string; priority?: boolean }) {
  return product.image ? (
    <ProductPhoto image={product.image} className={className} priority={priority} />
  ) : (
    <MagicCardMock className={className} />
  );
}

export function CheckList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ul className={cx("space-y-2", className)}>
      {items.map((item) => (
        <li key={item} className="flex gap-2.5">
          <CheckIcon className="mt-0.5 size-5 shrink-0 text-primary" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** A product tile: photo, name, price and the two actions every product has (details and order). */
export function ProductCard({ product, showDetails = true }: { product: Product; showDetails?: boolean }) {
  return (
    <Card className="group flex h-full flex-col overflow-hidden rounded-[2rem] p-5 shadow-[0_20px_50px_-36px_var(--warm-shadow)] transition-[box-shadow,transform] duration-500 hover:-translate-y-1.5 hover:shadow-[0_36px_60px_-30px_var(--warm-shadow)]">
      <div className="relative isolate grid h-80 place-items-center overflow-hidden rounded-[1.5rem] bg-gradient-to-b from-sand to-muted p-5">
        <span aria-hidden className="glow-disc absolute -bottom-16 -right-12 -z-10 size-52 rounded-full transition-transform duration-700 group-hover:scale-125" />
        <Tilt className={product.image && product.image.width > product.image.height ? "w-full max-w-64" : "w-[11.5rem]"}>
          <Morph name={`product-${product.slug}`}>
            <div className="shine rounded-2xl shadow-xl">
              <ProductVisual product={product} />
            </div>
          </Morph>
        </Tilt>
      </div>
      <p className="mt-5 text-sm font-semibold text-primary">{product.kind}</p>
      <h3 className="mt-1 font-display text-xl">{product.name}</h3>
      <p className="mt-2 flex-1 text-muted-foreground">{product.summary}</p>
      <div className="mt-4">
        <Price product={product} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <LinkButton href={`/order?product=${product.slug}`} arrow className="flex-1">
          Order now
        </LinkButton>
        {showDetails && (
          <LinkButton href={product.href} variant="secondary" className="flex-1">
            See details
          </LinkButton>
        )}
      </div>
    </Card>
  );
}

/** Numbered steps, e.g. "Tap or scan → Check → Open". */
export function Steps({ steps }: { steps: { title: string; text: string }[] }) {
  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(0,1fr))]">
      {steps.map((s, i) => (
        <Reveal as="li" key={s.title} delay={i * 90} className="flex items-center gap-4 rounded-3xl border border-border bg-card p-4 shadow-[0_18px_40px_-34px_var(--warm-shadow)] sm:block sm:p-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-gradient font-display text-white shadow-[0_8px_18px_-6px_var(--glow)]">
            {i + 1}
          </span>
          <div>
            <p className="font-semibold sm:mt-4">{s.title}</p>
            <p className="mt-0.5 text-sm text-muted-foreground sm:mt-1">{s.text}</p>
          </div>
        </Reveal>
      ))}
    </ol>
  );
}

export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <Reveal className="divide-y divide-border rounded-[2rem] border border-border bg-card shadow-[0_20px_50px_-36px_var(--warm-shadow)]">
      {items.map((f) => (
        <details key={f.q} className="faq group p-5 sm:px-7">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
            {f.q}
            <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-soft text-xl leading-none text-primary transition-transform duration-300 group-open:rotate-45">
              +
            </span>
          </summary>
          <p className="max-w-3xl pt-3 text-muted-foreground">{f.a}</p>
        </details>
      ))}
    </Reveal>
  );
}

/** Closing call to action, with a fan of cards or the one product it is about. */
export function CtaBand({ title, text, href = "/order", label = "Order now", image }: { title: string; text: string; href?: string; label?: string; image?: ProductImage }) {
  return (
    <section className="py-12 sm:py-16">
      <Container>
        <Reveal from="zoom" loop>
          <div className="relative isolate grid items-center gap-4 overflow-hidden rounded-[2.5rem] bg-brand-gradient px-7 pt-10 text-white sm:grid-cols-[1.2fr_1fr] sm:px-12 sm:pt-0">
            <svg aria-hidden viewBox="0 0 1000 400" preserveAspectRatio="none" className="absolute inset-0 -z-10 size-full">
              <path d="M560 400C640 260 660 120 820 0h180v400z" fill="#fff" opacity="0.08" className="sway" />
              <path d="M0 330c180-70 360 40 560 10s300-60 440-20v80H0z" fill="#fff" opacity="0.06" className="sway-slow" />
            </svg>
            <div className="sm:py-16">
              <h2 className="text-balance text-3xl leading-tight sm:text-5xl">{title}</h2>
              <p className="mt-4 max-w-md text-lg text-white/85">{text}</p>
              <Link
                href={href}
                className="press mt-7 inline-flex h-13 items-center gap-2.5 rounded-full bg-white px-8 font-semibold text-wine shadow-lg hover:bg-petal"
              >
                {label} <ArrowIcon />
              </Link>
            </div>
            {image ? (
              <div aria-hidden className={cx("mx-auto pb-10 sm:py-10", image.width > image.height ? "w-72 max-w-full" : "w-44")}>
                <div className="float" style={{ "--r": "4deg" } as CSSProperties}>
                  <ProductPhoto image={{ ...image, alt: "" }} className="shadow-2xl" />
                </div>
              </div>
            ) : (
              <CardFan className="h-56 sm:h-full sm:min-h-80" />
            )}
          </div>
        </Reveal>
      </Container>
    </section>
  );
}

/** Plain long-form text for policy pages. */
export function Prose({ children }: { children: ReactNode }) {
  return (
    <Container className="pb-16">
      <div className="max-w-3xl space-y-4 leading-relaxed text-foreground/90 [&_a]:text-primary [&_a]:underline [&_h2]:pt-4 [&_h2]:text-xl [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
        {children}
      </div>
    </Container>
  );
}

export function CheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden className={className}>
      <path
        fillRule="evenodd"
        d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function NfcIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden className={className}>
      <rect x="5" y="3" width="9" height="18" rx="2" />
      <path d="M17 9a4 4 0 0 1 0 6M19.5 6.5a7.5 7.5 0 0 1 0 11" />
    </svg>
  );
}
