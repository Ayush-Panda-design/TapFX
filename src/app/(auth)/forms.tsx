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

export function EmailForm({ next }: { next?: string }) {
  return (
    <FormCard
      title="Log in or sign up"
      intro="Enter your email and we'll send you a 6-digit code. No password needed. New here? This creates your account."
      action={requestCode}
      submit="Send me a code"
    >
      {(state) => (
        <>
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
