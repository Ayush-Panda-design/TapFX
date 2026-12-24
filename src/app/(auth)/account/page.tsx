import type { Metadata } from "next";
import { Suspense } from "react";
import { safeNext } from "@/lib/safe-next";
import { requireLogin } from "@/lib/session";
import { ProfileForm } from "../forms";

export const metadata: Metadata = { title: "Account details", robots: { index: false } };

const ROLE_LABEL = { admin: "Admin", client: "Client", customer: "Customer" } as const;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function Content({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireLogin();
  const next = safeNext((await searchParams).next) ?? undefined;
  return (
    <ProfileForm
      first={!user.name || !user.contactNumber}
      name={user.name}
      contactNumber={user.contactNumber ?? ""}
      email={user.email}
      role={ROLE_LABEL[user.role]}
      next={next}
    />
  );
}

export default function AccountPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={null}>
      <Content searchParams={searchParams} />
    </Suspense>
  );
}
