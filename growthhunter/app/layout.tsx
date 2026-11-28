import type { Metadata, Viewport } from "next";
import "./globals.css";
import { rubik } from "@/lib/fonts";
import { PRODUCT, SITE } from "@/lib/client-config";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: `${PRODUCT.hebrewName}: ${PRODUCT.tagline} | שבוע ניסיון חינם`,
  description: `${PRODUCT.oneLiner} ${PRODUCT.trial}. בדקו כמה שעות בחודש תחסכו.`,
  openGraph: { locale: "he_IL", type: "website" },
};

export const viewport: Viewport = { themeColor: "#4f46e5" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="he" dir="rtl" className={rubik.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
