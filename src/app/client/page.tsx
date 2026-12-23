import type { Metadata } from "next";
import { AreaHeading } from "@/components/area-shell";
import { Card } from "@/components/ui";
import { requireRole } from "@/lib/session";

export const metadata: Metadata = { title: "Client area" };

export default async function ClientPage() {
  const user = await requireRole("client");
  return (
    <div className="space-y-6">
      <AreaHeading title="Client area" intro={`Hi ${user.name.split(" ")[0]}, this is where you prepare cards for your customers.`} />
      <Card className="p-8 text-center">
        <h2 className="text-lg">No cards yet</h2>
        <p className="mx-auto mt-1 max-w-md text-muted-foreground">
          When TapFX transfers cards to you, they appear here. You can then set each card&apos;s link, multi-link page and design
          before you hand it to your customer.
        </p>
      </Card>
    </div>
  );
}
