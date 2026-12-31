import { MASTER_DESIGNS, type Product } from "@/lib/catalog";

/**
 * What the checkout asks for, per product ("fields change with the card type", guide page 22).
 * The same list drives the form, the server validation and how an order's details are shown.
 */
export type FieldSpec = {
  key: string;
  label: string;
  type: "text" | "url" | "textarea" | "color" | "select" | "logo" | "tel" | "email";
  required?: boolean;
  max?: number;
  hint?: string;
  /** Printed on the card as text, so only letters the print file has (lib/cards/print-text.ts). */
  printed?: boolean;
  options?: { value: string; label: string }[];
};

/** Largest logo the server takes; bigger pictures are made smaller in the browser first (components/logo-input.tsx). */
export const MAX_LOGO_BYTES = 300_000;

const designId = (src: string) => src.replace(/^.*\/|\.webp$/g, "");
export const MASTER_DESIGN_OPTIONS = MASTER_DESIGNS.map((d) => ({ value: designId(d.src), label: d.alt.replace(/^Master card(?: Edition design)?,?:? ?/, "") }));

const link = (n: number, required = false): FieldSpec => ({
  key: `link${n}`,
  label: n === 1 ? "Main link" : `Link ${n}`,
  type: "url",
  required,
  max: 500,
  hint: n === 1 ? "For example your Google review link, WhatsApp, Instagram or website. You can change it later." : undefined,
});

const name: FieldSpec = { key: "name", label: "Name or business name", type: "text", required: true, max: 80, hint: "As it should appear on the card." };
/** The same, on the designs that print the name. */
const printedName: FieldSpec = { ...name, printed: true, hint: "As it should appear on the card, in English letters. For a name in another language, upload it as your logo picture." };
const logo = (required = false): FieldSpec => ({ key: "logo", label: "Logo", type: "logo", required, hint: "PNG, JPG or WebP." });
const notes: FieldSpec = { key: "notes", label: "Anything else we should know", type: "textarea", max: 1000 };

export const ORDER_FIELDS: Record<Product["slug"], FieldSpec[]> = {
  common: [name, link(1, true)],
  master: [
    name,
    { key: "design", label: "Design", type: "select", required: true, options: MASTER_DESIGN_OPTIONS },
    logo(),
    link(1, true),
    link(2),
    link(3),
    link(4),
  ],
  magic: [
    printedName,
    logo(true),
    { key: "colour1", label: "Main brand colour", type: "color", required: true },
    { key: "colour2", label: "Second colour", type: "color" },
    link(1, true),
    link(2),
    link(3),
    { ...notes, hint: "Style ideas, the language your customers speak, anything to include." },
  ],
  menu: [printedName, logo(), { ...notes, label: "Menu details", hint: "Number of tables, or a link to your menu." }],
  business: [
    { ...printedName, label: "Name" },
    { key: "jobTitle", label: "Job title", type: "text", max: 80, printed: true },
    { key: "phone", label: "Phone on the card", type: "tel", required: true, max: 30 },
    { key: "cardEmail", label: "Email on the card", type: "email", max: 254, printed: true },
    { key: "website", label: "Website", type: "url", max: 500 },
    logo(),
  ],
  vehicle: [
    {
      key: "format",
      label: "Format",
      type: "select",
      required: true,
      options: [
        { value: "windshield", label: "Car windshield sticker" },
        { value: "dashboard", label: "Car dashboard sticker" },
        { value: "bike", label: "Bike or scooter sticker" },
        { value: "nfc-card", label: "Premium NFC + QR card" },
      ],
    },
  ],
};

/** Customers approve a preview before printing only for custom designs (guide page 22, step 8). */
export const needsApproval = (slug: string) => slug === "magic";

export const INDIAN_STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya",
  "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura",
  "Uttar Pradesh", "Uttarakhand", "West Bengal",
];

export const DELIVERY_FIELDS: FieldSpec[] = [
  { key: "fullName", label: "Full name", type: "text", required: true, max: 80 },
  { key: "contactNumber", label: "Contact number", type: "tel", required: true, max: 30 },
  { key: "line1", label: "Address", type: "text", required: true, max: 120, hint: "House or shop number, street" },
  { key: "line2", label: "Area or landmark", type: "text", max: 120 },
  { key: "city", label: "City", type: "text", required: true, max: 60 },
  { key: "state", label: "State", type: "select", required: true, options: INDIAN_STATES.map((s) => ({ value: s, label: s })) },
  { key: "pincode", label: "PIN code", type: "text", required: true, max: 6 },
];

export const MAX_QUANTITY = 50;
