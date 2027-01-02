import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { MASTER_DESIGNS, productBySlug, type Product, type ProductImage } from "@/lib/catalog";
import { Container, ProductPhoto, ProductVisual } from "./marketing";
import { Morph } from "./motion/page-main";
import { Reveal } from "./motion/reveal";
import { Tilt } from "./motion/tilt";
import { Accent, Around, SceneShapes, Stand } from "./scene";

const ON_STAND: { image: ProductImage; place: string; turn: string }[] = [
  { image: productBySlug("common")!.image!, place: "left-[6.5%] bottom-[16%] w-[27%]", turn: "9deg" },
  { image: MASTER_DESIGNS[0], place: "left-[35.5%] bottom-[20.5%] w-[28%]", turn: "0deg" },
  { image: MASTER_DESIGNS[1], place: "left-[65%] bottom-[15.5%] w-[28%]", turn: "-9deg" },
];

/** Three cards on the stand, each with a QR code that works. */
export function CardStand({ className = "", priority }: { className?: string; priority?: boolean }) {
  return (
    <Tilt max={4} className={className}>
      <Reveal from="none" loop className="relative aspect-[76/60]">
        <Around tile="left-[60%] top-0" />
        <Stand />
        {ON_STAND.map((c, i) => (
          <div key={c.image.src} className={`stand-up absolute ${c.place}`} style={{ "--i": i, "--turn": c.turn } as CSSProperties}>
            <ProductPhoto image={c.image} priority={priority && i === 1} className="sweep rounded-[8%] shadow-[0_22px_34px_-14px_var(--warm-shadow)]" />
          </div>
        ))}
      </Reveal>
    </Tilt>
  );
}

/** One product on the stand, in front of the place it is used in. */
export function ProductStand({ product, photo }: { product: Product; photo: ProductImage }) {
  const wide = !!product.image && product.image.width > product.image.height;
  return (
    <Reveal from="none" loop className="relative aspect-[76/74]">
      <Around tile="left-[2%] top-[24%]" />
      <div className="blob absolute right-[1%] top-[3%] h-[72%] w-[80%] overflow-hidden shadow-[0_30px_60px_-30px_var(--warm-shadow)]">
        <Image src={photo.src} alt={photo.alt} fill preload sizes="(min-width: 1024px) 460px, 85vw" className="object-cover" />
      </div>
      <Stand />
      <div className={`stand-up absolute ${wide ? "bottom-[14%] left-[16%] w-[66%]" : "bottom-[14%] left-[13%] w-[37%]"}`} style={{ "--i": 1, "--turn": wide ? "0deg" : "7deg" } as CSSProperties}>
        <Morph name={`product-${product.slug}`}>
          <div>
            <ProductVisual product={product} priority className="sweep shadow-[0_26px_44px_-14px_rgb(40_10_10/0.55)]" />
          </div>
        </Morph>
      </div>
    </Reveal>
  );
}

/** The top of a public page. `cards` adds the stand with three cards. One part of the title may be *marked* for crimson. */
export function PageIntro({ eyebrow, title, cards, next, children }: { eyebrow?: string; title: string; cards?: boolean; next?: "background" | "sand"; children?: ReactNode }) {
  return (
    <div className="scene">
      <SceneShapes next={next} />
      <Container className={`pb-20 pt-12 sm:pb-28 sm:pt-20 ${cards ? "grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]" : ""}`}>
        <div>
          {eyebrow && <p className="rise inline-block rounded-full bg-primary-soft px-4 py-1.5 text-sm font-semibold text-primary">{eyebrow}</p>}
          <h1 className="headline rise mt-5 max-w-3xl text-balance text-4xl leading-[1.06] sm:text-6xl">
            <Accent text={title} />
          </h1>
          {children && <div className="rise mt-5 max-w-2xl text-lg text-muted-foreground">{children}</div>}
        </div>
        {cards && <CardStand priority className="mx-auto w-full max-w-[34rem]" />}
      </Container>
    </div>
  );
}
