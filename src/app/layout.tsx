import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { LayoutShell } from "@/components/LayoutShell";
import { RovantaAiWidget } from "@/components/ai/RovantaAiWidget";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rovanta-kappa.vercel.app").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "MyRydeLink — Tanzania Vehicle Rental & Professional Driver Marketplace",
    template: "%s | MyRydeLink Tanzania",
  },
  description:
    "Rent verified vehicles across Dar es Salaam, Arusha, Zanzibar, Dodoma, Moshi & Mwanza or hire a verified professional driver for your own car. Transparent pricing, digital agreements, direct Mobile Money & Cash payments, and QR receipts.",
  manifest: "/manifest.json",
  verification: {
    google: "PY3MqgqGSglI9VOmyhCduFta23VjYcl95ZnQb6Fkysk",
  },
  openGraph: {
    type: "website",
    locale: "en_TZ",
    url: SITE_URL,
    siteName: "MyRydeLink",
    title: "MyRydeLink — Tanzania Vehicle Rental & Professional Driver Marketplace",
    description:
      "Rent verified vehicles or hire a vetted professional driver across Tanzania with transparent pricing, digital agreements, and QR receipts.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#FAF9F6] text-[#141615] font-sans antialiased">
        <Providers>
          <LayoutShell>{children}</LayoutShell>
          <RovantaAiWidget />
          <CookieConsentBanner />
        </Providers>
      </body>
    </html>
  );
}
