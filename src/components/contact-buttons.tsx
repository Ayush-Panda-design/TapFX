import { CONTACT } from "@/lib/brand";
import { LinkButton } from "./ui";

export function hasContact() {
  return Boolean(CONTACT.whatsapp || CONTACT.phone || CONTACT.email);
}

/** WhatsApp, call and email buttons from lib/brand.ts; hidden until contact details are filled in. */
export function ContactButtons({ message, subject, whatsappLabel = "WhatsApp us", center = false }: { message: string; subject: string; whatsappLabel?: string; center?: boolean }) {
  if (!hasContact()) return null;
  return (
    <div className={`mt-4 flex flex-wrap gap-2 ${center ? "justify-center" : ""}`}>
      {CONTACT.whatsapp && <LinkButton href={`https://wa.me/${CONTACT.whatsapp}?text=${encodeURIComponent(message)}`}>{whatsappLabel}</LinkButton>}
      {CONTACT.phone && (
        <LinkButton href={`tel:${CONTACT.phone.replace(/\s/g, "")}`} variant="secondary">
          Call {CONTACT.phone}
        </LinkButton>
      )}
      {CONTACT.email && (
        <LinkButton href={`mailto:${CONTACT.email}?subject=${encodeURIComponent(subject)}`} variant="secondary">
          Email us
        </LinkButton>
      )}
    </div>
  );
}
