import type { Metadata, Viewport } from "next";
import { Montserrat, Poppins } from "next/font/google";
import { BRAND } from "@/lib/brand";
import { env } from "@/lib/env";
import { THEME_BOOT_SCRIPT } from "@/lib/theme-script";
import "./globals.css";
import "./motion.css";

// Brand fonts (guide, page 3): Montserrat ExtraBold Italic for headlines, Poppins for text and buttons.
const montserrat = Montserrat({ variable: "--font-montserrat", subsets: ["latin"], weight: "800", style: "italic" });
const poppins = Poppins({ variable: "--font-poppins", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  metadataBase: new URL(env.APP_URL),
  title: { default: `${BRAND.name}: ${BRAND.headline}`, template: `%s · ${BRAND.name}` },
  description: BRAND.description,
  applicationName: BRAND.name,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#000000" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${montserrat.variable} ${poppins.variable} h-full antialiased`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
