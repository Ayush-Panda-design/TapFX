import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { pendingLoginEmail } from "@/lib/login-code";
import { homeFor } from "@/lib/roles";
import { getSession, profileComplete } from "@/lib/session";
import { CodeForm, EmailForm } from "../forms";

export const metadata: Metadata = { title: "Log in", robots: { index: false } };

async function Gate() {
  const session = await getSession();
  if (session) redirect(session.needsSecondStep ? "/login/verify" : profileComplete(session.user) ? homeFor(session.user.role) : "/account");
  const email = await pendingLoginEmail();
  return email ? <CodeForm email={email} /> : <EmailForm />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}
