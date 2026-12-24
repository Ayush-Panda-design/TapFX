import { type NextRequest } from "next/server";
import { SHORT_CODE_RE } from "@/lib/ids";
import { loadPublicPage } from "@/lib/pages/service";
import { buildPayload } from "@/lib/qr/content";

/** "Save contact": the contact file (.vcf) for one button of a live page (guide page 29). */
export async function GET(_req: NextRequest, { params }: RouteContext<"/p/[code]/contact/[link]">) {
  const { code, link: id } = await params;
  const page = SHORT_CODE_RE.test(code) ? await loadPublicPage(code) : null;
  const link = page?.state === "active" && !page.stoppedAt ? page.doc?.links.find((l) => l.id === id && l.platform === "contact") : undefined;
  if (!page?.doc || !link?.name) return new Response("Not found", { status: 404 });
  // A business card is named after the person, with the shop or business as the company.
  const org = page.doc.name === link.name ? page.doc.tagline : page.doc.name;
  const vcf = buildPayload({ type: "vcard", firstName: link.name, org, phone: link.value, email: link.email ?? "" });
  // Inline, so an iPhone shows the contact at once; Android and computers save the file and open it from there.
  const file = link.name.replace(/[^A-Za-z0-9 _-]/g, "").trim() || "contact";
  return new Response(vcf, { headers: { "Content-Type": "text/vcard; charset=utf-8", "Content-Disposition": `inline; filename="${file}.vcf"`, "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
