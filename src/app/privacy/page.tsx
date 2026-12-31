import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policy-page";
import { BRAND, CONTACT } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How TapFX collects, uses and protects your information.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <PolicyPage title="Privacy policy">
      <p>
        {CONTACT.legalName} (&quot;{BRAND.name}&quot;, &quot;we&quot;) runs {BRAND.domain}. This policy explains what information we
        collect, why, and the choices you have. We collect only what we need to provide our cards and pages.
      </p>
      <h2>What we collect</h2>
      <ul>
        <li>Account details: your name, email address and contact number.</li>
        <li>Order details: the products you order, delivery name and address, and order status.</li>
        <li>Card and page content you add: links, logo, colours, menu photos and profile details.</li>
        <li>
          Scan information: when a TapFX card or QR code is scanned we record the time, approximate country, device type and
          browser, so owners can see how their card is used. We do not store full IP addresses in readable form.
        </li>
      </ul>
      <h2>Payments</h2>
      <p>
        Payments are handled by our payment gateway. Your card, UPI or bank details go directly to the gateway; we never see or
        store them.
      </p>
      <h2>How we use it</h2>
      <ul>
        <li>To make, deliver and support your cards and pages.</li>
        <li>To send you login codes, order updates and important account messages.</li>
        <li>To keep the service safe, for example by limiting misuse and investigating abuse reports.</li>
      </ul>
      <p>We do not sell your personal information.</p>
      <h2>Vehicle contact cards</h2>
      <p>
        Messages and calls made through a vehicle contact card stay private. Phone numbers are never shown to either side.
      </p>
      <h2>Who we share it with</h2>
      <p>
        Only the service providers we need to run TapFX (hosting, database, email, payments, delivery and AI writing help), and
        only for that purpose, or when the law requires it.
      </p>
      <h2>Your choices</h2>
      <ul>
        <li>You can view and update your details in your account.</li>
        <li>You can ask us to delete your account and its data.</li>
        <li>We use cookies only to log you in and keep you logged in. Your light or dark theme choice is saved only on your own device.</li>
      </ul>
      <h2>Contact</h2>
      <p>
        For any privacy question or request, <Link href="/contact">contact us</Link>.
      </p>
    </PolicyPage>
  );
}
