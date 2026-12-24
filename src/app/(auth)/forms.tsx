"use client";

import { useActionState, type ReactNode } from "react";
import { Alert, Button, Card, Field, Input } from "@/components/ui";
import { requestCode, saveProfile, useDifferentEmail, verifyCode, verifySecondStep, type FormState } from "./actions";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

function FormCard({ title, intro, action, submit, children, footer }: { title: string; intro: ReactNode; action: Action; submit: string; children: ReactNode | ((state: FormState) => ReactNode); footer?: ReactNode }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <Card className="w-full max-w-md p-6 sm:p-8">
      <h1 className="text-2xl">{title}</h1>
      <div className="mt-1.5 text-sm text-muted-foreground">{intro}</div>
      <form action={formAction} className="mt-6 space-y-4">
        {state?.error && <Alert>{state.error}</Alert>}
        {typeof children === "function" ? children(state) : children}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Please wait…" : submit}
        </Button>
      </form>
      {footer}
    </Card>
  );
}

const CodeInput = ({ label, autoComplete }: { label: string; autoComplete?: string }) => (
  <Field label={label}>
    <Input
      name="code"
      inputMode="numeric"
      autoComplete={autoComplete}
      pattern="[0-9 ]{6,7}"
      maxLength={7}
      required
      autoFocus
      className="text-center font-mono text-lg tracking-[0.4em]"
    />
  </Field>
);

/** Google's own "G", unchanged, as its sign-in branding asks. */
const GoogleG = () => (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2c-2 1.5-4.5 2.4-7.2 2.4-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

function GoogleButton({ next }: { next?: string }) {
  const href = next ? `/api/auth/google/start?next=${encodeURIComponent(next)}` : "/api/auth/google/start";
  return (
    <div className="mt-6">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>
      {/* A plain link, not a form or next/link: it leaves the site for Google and must never be prefetched. */}
      <a
        href={href}
        className="mt-4 flex w-full items-center justify-center gap-2.5 rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-medium transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <GoogleG />
        Continue with Google
      </a>
    </div>
  );
}

export function EmailForm({ next, google, error }: { next?: string; google?: boolean; error?: string }) {
  return (
    <FormCard
      title="Log in or sign up"
      intro="Enter your email and we'll send you a 6-digit code. No password needed. New here? This creates your account."
      action={requestCode}
      submit="Send me a code"
      footer={google ? <GoogleButton next={next} /> : undefined}
    >
      {(state) => (
        <>
        {!state?.error && error && <Alert>{error}</Alert>}
        {next && <input type="hidden" name="next" value={next} />}
        <Field label="Email">
          <Input name="email" type="email" autoComplete="email" required maxLength={254} autoFocus defaultValue={state?.values?.email} />
        </Field>
        </>
      )}
    </FormCard>
  );
}

export function CodeForm({ email }: { email: string }) {
  return (
    <FormCard
      title="Check your email"
      intro={
        <>
          We sent a 6-digit code to <span className="font-medium text-foreground">{email}</span>. It expires in 10 minutes.
        </>
      }
      action={verifyCode}
      submit="Log in"
      footer={
        <form action={useDifferentEmail} className="mt-6 text-center text-sm text-muted-foreground">
          No email? Check spam, or{" "}
          <button type="submit" className="cursor-pointer font-medium text-primary hover:underline">
            use a different email
          </button>
        </form>
      }
    >
      <CodeInput label="Login code" autoComplete="one-time-code" />
    </FormCard>
  );
}

export function SecondStepForm({ setup }: { setup?: ReactNode }) {
  return (
    <FormCard
      title={setup ? "Set up your security step" : "Admin security step"}
      intro={setup ? "Admin accounts need a second step. Scan this with an authenticator app (Google Authenticator, Microsoft Authenticator or similar), then enter the code it shows." : "Enter the 6-digit code from your authenticator app."}
      action={verifySecondStep}
      submit={setup ? "Turn on and continue" : "Continue"}
    >
      {setup}
      <CodeInput label="Authenticator code" />
    </FormCard>
  );
}

export function ProfileForm({ name, contactNumber, email, role, first, next }: { name: string; contactNumber: string; email: string; role: string; first: boolean; next?: string }) {
  return (
    <FormCard
      title={first ? "Welcome to TapFX" : "Account details"}
      intro={first ? "One last step: tell us your name and contact number, so we can reach you about your cards and orders." : `${email} · ${role}`}
      action={saveProfile}
      submit={first ? "Continue" : "Save"}
    >
      {(state) => (
        <>
          {next && <input type="hidden" name="next" value={next} />}
          <Field label="Name">
            <Input name="name" autoComplete="name" required maxLength={80} defaultValue={state?.values?.name ?? name} />
          </Field>
          <Field label="Contact number" hint="Mobile number. Add the country code if it isn't Indian, for example +44.">
            <Input name="contactNumber" type="tel" autoComplete="tel" inputMode="tel" required maxLength={30} defaultValue={state?.values?.contactNumber ?? contactNumber} />
          </Field>
        </>
      )}
    </FormCard>
  );
}
