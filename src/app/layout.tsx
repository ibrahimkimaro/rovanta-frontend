import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/Providers";
import { LayoutShell } from "@/components/LayoutShell";
import { RovantaAiWidget } from "@/components/ai/RovantaAiWidget";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "ROVANTA — Tanzania Vehicle Rental & Mobility Platform",
  description:
    "Rent verified vehicles across Dar es Salaam, Arusha, Zanzibar, Dodoma, and Moshi. Transparent pricing, LATRA & insurance compliance, and live direct chat.",
  manifest: "/manifest.json",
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
