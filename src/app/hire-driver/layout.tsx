import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Hire a Verified Professional Driver in Tanzania",
  description:
    "Hire a vetted, licensed professional driver to drive your own vehicle in Dar es Salaam, Arusha, Zanzibar, Dodoma, Moshi & Mwanza. Live GPS route map, before/after inspection, and transparent TZS pricing.",
  alternates: { canonical: "/hire-driver" },
};

export default function HireDriverLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
