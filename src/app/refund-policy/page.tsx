import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policy-page";

export const metadata: Metadata = {
  title: "Cancellation and refund policy",
  description: "How to cancel a TapFX order and when refunds are given.",
  alternates: { canonical: "/refund-policy" },
};

export default function RefundPolicyPage() {
  return (
    <PolicyPage title="Cancellation and refund policy">
      <h2>Cancelling an order</h2>
      <ul>
        <li>You can cancel an order for a full refund until it goes to print.</li>
        <li>
          Cards are made for you, with your own link, details or design, so an order cannot be cancelled once printing has
          started.
        </li>
      </ul>
      <h2>Damaged, faulty or wrong cards</h2>
      <p>
        If your card arrives damaged, its NFC chip or QR code does not work, or it is not what you ordered, tell us within 7
        days of delivery with a photo. We will replace it free of charge or refund you.
      </p>
      <h2>Subscriptions</h2>
      <p>
        You can stop a subscription at any time; it will not renew. Payments for a period that has already started are not
        refunded.
      </p>
      <h2>How refunds are paid</h2>
      <p>
        Approved refunds go back to the original payment method, usually within 5 to 7 working days, depending on your bank.
      </p>
      <h2>Contact</h2>
      <p>
        To cancel an order or report a problem, <Link href="/contact">contact us</Link> with your order number.
      </p>
    </PolicyPage>
  );
}
