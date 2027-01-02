import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { PlatformIcon } from "@/components/link-page/icons";
import { CheckList, Container } from "@/components/marketing";
import { Reveal } from "@/components/motion/reveal";
import { DISHES } from "@/lib/photos";

const step = (i: number) => ({ "--i": i }) as CSSProperties;

/** A phone, sized in container units so it looks the same at any width. */
export function Phone({ className = "", children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`@container ${className}`}>
      <div className="relative aspect-[9/18.6] overflow-hidden rounded-[13cqw] border-[2.4cqw] border-night bg-white text-black shadow-2xl ring-1 ring-white/25">
        <div aria-hidden className="absolute left-1/2 top-[2.4cqw] z-10 h-[5.4cqw] w-[26cqw] -translate-x-1/2 rounded-full bg-black" />
        {children}
      </div>
    </div>
  );
}

const MENU = [
  { img: DISHES.kofta, name: "Malai Kofta", part: "Main course", price: 240 },
  { img: DISHES.pakora, name: "Veg Pakora", part: "Starters", price: 120 },
  { img: DISHES.rice, name: "Masala Rice", part: "Main course", price: 180 },
  { img: DISHES.chaat, name: "Dahi Chaat", part: "Starters", price: 90 },
];

/** A sample smart menu that scrolls by itself. */
export function MenuScreen() {
  return (
    <div className="h-full bg-menu-paper">
      <div className="relative z-10 bg-menu-paper px-[6cqw] pb-[3cqw] pt-[14cqw] shadow-sm">
        <p className="font-display text-[8cqw] leading-none">Sample Kitchen</p>
        <div className="mt-[3.5cqw] flex gap-[2cqw] text-[4cqw] font-semibold">
          <span className="rounded-full bg-black px-[4cqw] py-[1.4cqw] text-white">All</span>
          <span className="rounded-full bg-black/5 px-[4cqw] py-[1.4cqw]">Veg only</span>
          <span className="rounded-full bg-black/5 px-[4cqw] py-[1.4cqw]">हिन्दी</span>
        </div>
      </div>
      <ul className="menu-scroll space-y-[4cqw] px-[5cqw] py-[4cqw]">
        {MENU.map((d) => (
          <li key={d.name} className="overflow-hidden rounded-[5cqw] bg-white shadow-md">
            <Image src={d.img.src} alt="" width={d.img.width} height={d.img.height} sizes="280px" className="h-[42cqw] w-full object-cover" />
            <div className="flex items-center justify-between gap-2 p-[4cqw]">
              <div>
                <p className="text-[5.4cqw] font-semibold leading-tight">{d.name}</p>
                <p className="text-[3.8cqw] text-black/60">{d.part}</p>
              </div>
              <p className="text-[5.4cqw] font-bold text-crimson">₹{d.price}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

const CONTACT_ROWS = [
  { icon: "call", label: "+91 00000 00000" },
  { icon: "email", label: "name@example.com" },
  { icon: "whatsapp", label: "WhatsApp" },
  { icon: "website", label: "www.tapfx.in" },
];

/** A sample business card page, with the same made-up details as the printed sample. */
export function ProfileScreen() {
  return (
    <div className="h-full bg-white">
      <div className="h-[42cqw] bg-brand-gradient" />
      <div className="-mt-[15cqw] px-[6cqw] text-center">
        <div className="mx-auto grid size-[30cqw] place-items-center rounded-full border-[1.6cqw] border-white bg-petal font-display text-[12cqw] text-crimson">YN</div>
        <p className="mt-[3cqw] font-display text-[9cqw] leading-tight">Your Name</p>
        <p className="text-[4.8cqw] text-crimson">Your job title</p>
        <p className="pop mt-[5cqw] rounded-[4cqw] bg-crimson py-[4cqw] text-[5.2cqw] font-semibold text-white">Save contact</p>
        <ul className="mt-[3cqw] space-y-[2.6cqw] text-left">
          {CONTACT_ROWS.map((r, i) => (
            <li key={r.icon} style={step(i + 1)} className="pop flex h-[13cqw] items-center gap-[3cqw] rounded-[4cqw] bg-petal px-[4cqw] text-[4.6cqw] font-medium">
              <span className="grid size-[6cqw] shrink-0 place-items-center [&_svg]:size-full">
                <PlatformIcon platform={r.icon} mono="#000000" />
              </span>
              {r.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** A phone beside its explanation, on the dark stage. */
export function PhoneBand({ title, label, items, screen }: { title: string; label: string; items: string[]; screen: ReactNode }) {
  return (
    <section className="stage mx-3 my-6 rounded-[2.5rem] py-14 sm:mx-6 sm:rounded-[3.5rem] sm:py-20">
      <div aria-hidden className="stage-dots" />
      <Container className="grid items-center gap-12 md:grid-cols-2">
        <Reveal from="left" loop className="mx-auto w-60 sm:w-64">
          <div role="img" aria-label={label}>
            <Phone>{screen}</Phone>
          </div>
        </Reveal>
        <Reveal from="right">
          <h2 className="headline text-balance text-3xl sm:text-5xl sm:leading-[1.1]">{title}</h2>
          <CheckList items={items} className="mt-6 text-lg" />
        </Reveal>
      </Container>
    </section>
  );
}
