import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policy-page";
import { BRAND, CONTACT } from "@/lib/brand";

export const metadata: Metadata = {
  title: "Terms and conditions",
  description: "The terms for buying and using TapFX cards, pages and services.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PolicyPage title="Terms and conditions">
      <p>
        These terms apply when you use {BRAND.domain} or buy and use {BRAND.name} cards and pages, provided by {CONTACT.legalName}.
        By ordering or using them you agree to these terms.
      </p>
      <h2>Your account</h2>
      <p>Keep your login email secure. You are responsible for what is done from your account.</p>
      <h2>Orders and prices</h2>
      <ul>
        <li>Prices are shown in Indian rupees on the website at the time you order.</li>
        <li>An order is confirmed once payment succeeds. We may cancel and fully refund an order we cannot fulfil.</li>
        <li>
          Custom designs (such as Magic cards) are printed only after you approve the preview. Please check names, spelling
          and links carefully before approving.
        </li>
      </ul>
      <h2>How you may use TapFX</h2>
      <ul>
        <li>Links and content on your card and page must be lawful and must not mislead, harm or harass anyone.</li>
        <li>Do not use TapFX for scams, phishing, malware or content you do not have the right to share.</li>
        <li>We may switch off a card or page that breaks these rules. Anyone can report abuse on our website.</li>
      </ul>
      <h2>AI features</h2>
      <p>
        AI features only suggest text. Nothing is posted automatically: you and your customers decide what to post. Reviews
        must reflect a real experience, and no gift or discount may be offered for a review.
      </p>
      <h2>Subscriptions</h2>
      <p>
        Some features, such as AI tools and the smart menu, need a subscription after any free period. If a subscription
        ends, those features lock, but your card and page keep working.
      </p>
      <h2>Service</h2>
      <p>
        We work to keep cards and pages available at all times, but we cannot promise uninterrupted service. To the extent the
        law allows, our liability for any order is limited to the amount you paid for it.
      </p>
      <h2>Changes</h2>
      <p>We may update these terms. The date at the top shows the latest version.</p>
      <h2>Contact</h2>
      <p>
        Questions about these terms? <Link href="/contact">Contact us</Link>.
      </p>
    </PolicyPage>
  );
}
