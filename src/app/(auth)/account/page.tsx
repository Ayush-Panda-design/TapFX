import type { Metadata } from "next";
import { Suspense } from "react";
import { requireLogin } from "@/lib/session";
import { ProfileForm } from "../forms";

export const metadata: Metadata = { title: "Account details", robots: { index: false } };

const ROLE_LABEL = { admin: "Admin", client: "Client", customer: "Customer" } as const;

async function Content() {
  const user = await requireLogin();
  return (
    <ProfileForm
      first={!user.name || !user.contactNumber}
      name={user.name}
      contactNumber={user.contactNumber ?? ""}
      email={user.email}
      role={ROLE_LABEL[user.role]}
    />
  );
}

export default function AccountPage() {
  return (
    <Suspense fallback={null}>
      <Content />
    </Suspense>
  );
}
