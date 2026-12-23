import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact RideFlare Tanzania — Offices, Support & Corporate LPO",
  description:
    "Reach RideFlare Support in Dar es Salaam (Masaki) and Arusha (Clock Tower). Support hours 07:00–21:00 EAT, WhatsApp +255 628 726 374, and email support@rideflare.com.",
  alternates: { canonical: "/contact" },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
