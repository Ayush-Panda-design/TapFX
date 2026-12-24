import type { Metadata } from "next";
import { and, eq, isNull } from "drizzle-orm";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { db, schema } from "@/db";
import { BRAND } from "@/lib/brand";
import { renderSvg } from "@/lib/qr/render";
import { homeFor } from "@/lib/roles";
import { getSession } from "@/lib/session";
import { newTotpSecret, totpUri } from "@/lib/totp";
import { SecondStepForm } from "../../forms";

export const metadata: Metadata = { title: "Security step", robots: { index: false } };

async function Content() {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!session.needsSecondStep) redirect(homeFor(session.user.role));
  const { id, email } = session.user;

  const u = schema.users;
  const [row] = await db.select({ secret: u.totpSecret, enabled: u.totpEnabledAt }).from(u).where(eq(u.id, id)).limit(1);
  if (row?.enabled) return <SecondStepForm />;

  // First admin login: create the app secret once, and keep it until the first code turns it on.
  if (!row?.secret) await db.update(u).set({ totpSecret: newTotpSecret() }).where(and(eq(u.id, id), isNull(u.totpSecret)));
  const [{ secret }] = await db.select({ secret: u.totpSecret }).from(u).where(eq(u.id, id)).limit(1);
  const svg = renderSvg(totpUri(secret!, email, BRAND.name), { ecc: "M" });

  return (
    <SecondStepForm
      setup={
        <div className="space-y-3">
          <div
            className="mx-auto size-48 overflow-hidden rounded-xl border border-border bg-white p-2"
            role="img"
            aria-label="QR code for your authenticator app"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          <p className="text-center text-xs text-muted-foreground">
            Can&apos;t scan? Enter this key in the app:
            <span className="mt-1 block break-all font-mono text-sm text-foreground select-all">{secret!.match(/.{1,4}/g)!.join(" ")}</span>
          </p>
        </div>
      }
    />
  );
}

export default function VerifyPage() {
  return (
    <Suspense fallback={null}>
      <Content />
    </Suspense>
  );
}
