import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(" ");

type Variant = "primary" | "secondary" | "ghost" | "danger" | "glass";
const VARIANTS: Record<Variant, string> = {
  primary: "btn-crimson bg-primary text-primary-foreground hover:bg-primary-hover",
  secondary: "bg-card text-foreground border border-border hover:bg-muted",
  ghost: "text-foreground hover:bg-muted",
  danger: "bg-danger-soft text-danger border border-danger/30 hover:bg-danger/10",
  // On dark stages and photos.
  glass: "border border-white/25 bg-white/10 text-white backdrop-blur hover:bg-white/20",
};
const BASE =
  "press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 h-10 text-sm font-medium disabled:opacity-50 disabled:pointer-events-none cursor-pointer";

export function Button({ variant = "primary", className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button {...p} className={cx(BASE, VARIANTS[variant], className)} />;
}

export function LinkButton({
  href,
  variant = "primary",
  arrow,
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  /** An arrow that moves on when the pointer is on the button. */
  arrow?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={cx(BASE, VARIANTS[variant], className)}>
      {children}
      {arrow && <ArrowIcon />}
    </Link>
  );
}

export function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="arrow size-[1.2em] shrink-0">
      <path d="M4 12h16M14 6l6 6-6 6" />
    </svg>
  );
}

const FIELD =
  "rounded-xl border border-border bg-card px-3.5 text-sm placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/30";
/** Fields fill the line unless a width is given: next to `w-full`, a class such as `w-auto` has no effect. */
const field = (own: string, className?: string) => cx(FIELD, !/(^|\s)w-/.test(className ?? "") && "w-full", own, className);

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={field("h-10", className)} />;
}
export function Textarea({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...p} className={field("py-2.5 min-h-24", className)} />;
}
export function Select({ className, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={field("h-10", className)} />;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("rounded-[var(--radius-card)] border border-border bg-card", className)}>{children}</div>;
}

export function Alert({ kind = "error", children }: { kind?: "error" | "success"; children: ReactNode }) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cx(
        "rounded-xl border px-3.5 py-2.5 text-sm",
        kind === "error" ? "border-danger/30 bg-danger-soft text-danger" : "border-success/30 bg-success-soft text-success",
      )}
    >
      {children}
    </div>
  );
}
