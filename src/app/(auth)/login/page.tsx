import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { env } from "@/lib/env";
import { googleEnabled } from "@/lib/google-auth";
import { pendingLoginEmail } from "@/lib/login-code";
import { homeFor } from "@/lib/roles";
import { safeNext } from "@/lib/safe-next";
import { getSession, profileComplete } from "@/lib/session";
import { CodeForm, EmailForm } from "../forms";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Gate({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const next = safeNext(params.next) ?? undefined;
  const session = await getSession();
  if (session) redirect(session.needsSecondStep ? "/login/verify" : profileComplete(session.user) ? (next ?? homeFor(session.user.role)) : "/account");
  const email = await pendingLoginEmail();
  return email ? <CodeForm email={email} /> : (
    <EmailForm
      next={next}
      google={googleEnabled(env)}
      error={params.error === "google" ? "Google sign-in didn't work. Please try again, or use the email code." : undefined}
    />
  );
}

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}
