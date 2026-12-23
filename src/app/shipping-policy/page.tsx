import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policy-page";

export const metadata: Metadata = {
  title: "Shipping and delivery policy",
  description: "How and when TapFX cards are printed and delivered.",
  alternates: { canonical: "/shipping-policy" },
};

export default function ShippingPolicyPage() {
  return (
    <PolicyPage title="Shipping and delivery policy">
      <ul>
        <li>We deliver within India.</li>
        <li>
          Ready-design cards are usually printed within 2 to 3 working days of payment. Custom designs (Magic cards) are
          printed after you approve the preview.
        </li>
        <li>Delivery usually takes 3 to 7 working days after printing, depending on your location.</li>
        <li>Any delivery charge is shown before you pay.</li>
        <li>When your order ships, you can follow it with the tracking number shown in your account.</li>
      </ul>
      <h2>Digital products</h2>
      <p>Digital menus, digital business cards and their QR codes are ready to use online at once; nothing is shipped.</p>
      <h2>Problems with delivery</h2>
      <p>
        If your order is late or arrives damaged, <Link href="/contact">contact us</Link> with your order number.
      </p>
    </PolicyPage>
  );
}
