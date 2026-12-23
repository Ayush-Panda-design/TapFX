import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { formatRupees, type Product, type ProductImage } from "@/lib/catalog";
import { Card, LinkButton } from "./ui";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

/** Standard width and side padding for public pages. */
export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("mx-auto max-w-6xl px-4 sm:px-6", className)}>{children}</div>;
}

export function PageIntro({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <Container className="pb-8 pt-10 sm:pt-14">
      {eyebrow && <p className="text-sm font-semibold uppercase tracking-wide text-primary">{eyebrow}</p>}
      <h1 className="mt-2 max-w-3xl text-balance text-3xl leading-tight sm:text-5xl">{title}</h1>
      {children && <div className="mt-4 max-w-2xl text-lg text-muted-foreground">{children}</div>}
    </Container>
  );
}

export function Section({
  id,
  title,
  intro,
  muted,
  children,
}: {
  id?: string;
  title?: string;
  intro?: ReactNode;
  muted?: boolean;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cx("scroll-mt-20 py-12 sm:py-16", muted && "border-y border-border/70 bg-muted/50")}>
      <Container>
        {title && <h2 className="text-balance text-2xl sm:text-3xl">{title}</h2>}
        {intro && <div className="mt-3 max-w-2xl text-muted-foreground">{intro}</div>}
        <div className={cx(title || intro ? "mt-8" : undefined)}>{children}</div>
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

export function ProductPhoto({ image, className, priority }: { image: ProductImage; className?: string; priority?: boolean }) {
  return (
    <Image
      src={image.src}
      alt={image.alt}
      width={image.width}
      height={image.height}
      sizes="(min-width: 1024px) 320px, (min-width: 640px) 45vw, 90vw"
      preload={priority}
      className={cx("h-auto w-full rounded-2xl", className)}
    />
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
          <div className="grid size-[38cqw] place-items-center rounded-[4cqw] bg-white text-[6cqw] font-semibold text-deep-blue">QR</div>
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
    <Card className="flex flex-col overflow-hidden p-5">
      <div className="mx-auto w-full max-w-60">
        <ProductVisual product={product} />
      </div>
      <p className="mt-5 text-sm font-semibold text-primary">{product.kind}</p>
      <h3 className="mt-1 font-display text-xl">{product.name}</h3>
      <p className="mt-2 flex-1 text-muted-foreground">{product.summary}</p>
      <div className="mt-4">
        <Price product={product} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <LinkButton href={`/order?product=${product.slug}`} className="flex-1">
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
        <li key={s.title} className="rounded-2xl border border-border bg-card p-4">
          <span className="grid size-8 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
            {i + 1}
          </span>
          <p className="mt-3 font-semibold">{s.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{s.text}</p>
        </li>
      ))}
    </ol>
  );
}

export function FaqList({ items }: { items: { q: string; a: string }[] }) {
  return (
    <div className="divide-y divide-border rounded-2xl border border-border bg-card">
      {items.map((f) => (
        <details key={f.q} className="group p-5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
            {f.q}
            <span aria-hidden className="text-xl text-primary transition-transform group-open:rotate-45">
              +
            </span>
          </summary>
          <p className="mt-3 text-muted-foreground">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

/** Closing call to action on the brand gradient. */
export function CtaBand({ title, text, href = "/order", label = "Order now" }: { title: string; text: string; href?: string; label?: string }) {
  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div className="flex flex-col items-start gap-5 rounded-3xl bg-brand-gradient p-8 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <h2 className="text-balance text-2xl sm:text-3xl">{title}</h2>
            <p className="mt-2 max-w-xl text-white/85">{text}</p>
          </div>
          <Link
            href={href}
            className="inline-flex h-11 shrink-0 items-center rounded-xl bg-white px-6 text-sm font-semibold text-deep-blue shadow-sm hover:bg-mist"
          >
            {label}
          </Link>
        </div>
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
