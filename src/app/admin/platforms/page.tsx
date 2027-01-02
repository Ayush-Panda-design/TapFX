import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PlatformIcon } from "@/components/link-page/icons";
import { Card } from "@/components/ui";
import { pageImageUrl } from "@/lib/pages/doc";
import { isBuiltIn } from "@/lib/pages/platforms";
import { loadPlatforms } from "@/lib/pages/service";
import { requireRole } from "@/lib/session";
import { setHiddenAction } from "./actions";
import { AddPlatformForm, ReplaceIconForm } from "./forms";

export const metadata: Metadata = { title: "Link platforms" };

/**
 * The platforms owners can pick for their multi-link page (guide page 29). Hiding one stops it being offered for
 * new links; buttons that already use it keep working.
 */
export default async function PlatformsPage() {
  await requireRole("admin");
  const platforms = await loadPlatforms();
  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-muted-foreground hover:text-foreground">
          ← Admin
        </Link>
        <h1 className="mt-2 text-3xl">Link platforms</h1>
        <p className="mt-1 max-w-2xl text-muted-foreground">
          What owners can add to their multi-link page. Platform logos come from an open icon library and are only shown in plain black or white. Replace any of them with the platform&apos;s own official icon file.
        </p>
      </div>
      <Card className="divide-y divide-border">
        {platforms.map((p) => (
          <div key={p.id} className="grid gap-3 p-4 md:grid-cols-[14rem_1fr_auto] md:items-center">
            <div className="flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-lg bg-muted">
                {p.iconImage ? <Image src={pageImageUrl(p.iconImage)} alt="" width={24} height={24} unoptimized className="size-6 object-contain" /> : <PlatformIcon platform={p.id} size={22} />}
              </span>
              <div>
                <p className="font-medium">{p.name}</p>
                <p className="text-xs text-muted-foreground">{isBuiltIn(p.id) ? p.field : p.urlFormat}</p>
              </div>
            </div>
            <ReplaceIconForm id={p.id} custom={!!p.iconImage} />
            <form action={setHiddenAction} className="flex items-center gap-3 md:justify-end">
              <input type="hidden" name="id" value={p.id} />
              <input type="hidden" name="hidden" value={p.hidden ? "0" : "1"} />
              <span className={`text-sm ${p.hidden ? "text-danger" : "text-success"}`}>{p.hidden ? "Hidden" : "Offered"}</span>
              <button type="submit" className="h-9 cursor-pointer rounded-full border border-border px-3 text-sm hover:bg-muted">
                {p.hidden ? "Offer again" : "Hide"}
              </button>
            </form>
          </div>
        ))}
      </Card>
      <Card className="max-w-xl p-6">
        <h2 className="mb-4 text-lg">Add a platform</h2>
        <AddPlatformForm />
      </Card>
    </div>
  );
}
