import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { pendingLoginEmail } from "@/lib/login-code";
import { homeFor } from "@/lib/roles";
import { safeNext } from "@/lib/safe-next";
import { getSession, profileComplete } from "@/lib/session";
import { CodeForm, EmailForm } from "../forms";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Gate({ searchParams }: { searchParams: SearchParams }) {
  const next = safeNext((await searchParams).next) ?? undefined;
  const session = await getSession();
  if (session) redirect(session.needsSecondStep ? "/login/verify" : profileComplete(session.user) ? (next ?? homeFor(session.user.role)) : "/account");
  const email = await pendingLoginEmail();
  return email ? <CodeForm email={email} /> : <EmailForm next={next} />;
}

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Gate searchParams={searchParams} />
    </Suspense>
  );
}
