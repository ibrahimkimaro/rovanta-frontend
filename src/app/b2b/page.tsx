"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Code2,
  Compass,
  CreditCard,
  FileSignature,
  Globe,
  Hotel,
  Layers,
  Lock,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function B2BServicesPage() {
  const { lang } = useI18n();
  const isSw = lang === "sw";

  const verticals = [
    {
      icon: Building2,
      title: isSw ? "Makampuni ya Kukodisha Magari" : "Car Rental & Fleet Companies",
      desc: isSw
        ? "Pata tovuti yako ya white-label (/b/biashara-yako), dhibiti wafanyakazi kwa majukumu 6 ya RBAC, zuia tarehe za matengenezo na pokea malipo moja kwa moja."
        : "Launch your branded storefront (/b/your-slug), manage staff with 6 RBAC roles, block calendar dates, and collect payments directly.",
      points: [
        isSw ? "Chagua kuonekana Marketplace au binafsi" : "Opt in to Marketplace or run 100% private",
        isSw ? "Mikataba ya SHA-256 iliyosainiwa kwa OTP" : "SHA-256 OTP-signed rental contracts",
        isSw ? "Bei za Siku, Saa au Kilomita (KM)" : "Daily, Hourly & Per-KM flexible pricing",
      ],
    },
    {
      icon: Compass,
      title: isSw ? "Waendeshaji wa Utalii & Safari" : "Tour & Safari Operators",
      desc: isSw
        ? "Pata 4x4 zilizothibitishwa, madereva wenye uzoefu wa lugha mbili, vibali vya COMESA na risiti rasmi za QR kwa wageni wako."
        : "Source verified 4x4 safari fleets, bilingual professional drivers, COMESA cross-border workflows, and official QR receipts.",
      points: [
        isSw ? "Mipaka ya mikoa 27 ya Tanzania" : "27-region Tanzania travel coverage controls",
        isSw ? "Bima ya biashara na leseni za LATRA" : "Commercial insurance & LATRA compliance tracking",
        isSw ? "Malipo ya TZS na USD kwa uwazi" : "Transparent TZS & USD pricing display",
      ],
    },
    {
      icon: Hotel,
      title: isSw ? "Hoteli, Lodge & Mawakala wa Safari" : "Hotels, Lodges & Travel Agencies",
      desc: isSw
        ? "Weka huduma za usafiri wa uwanja wa ndege, kukodisha magari na madereva wataalamu moja kwa moja kwenye tovuti au dawati lako la mapokezi."
        : "Offer airport transfers, verified vehicle hire, and vetted chauffeurs straight from your concierge desk or website.",
      points: [
        isSw ? "Widget ya booking inayopachikwa kwenye tovuti" : "Embeddable booking widget for your site",
        isSw ? "Ufuatiliaji wa safari moja kwa moja (GPS)" : "Live GPS tracking & handover verification",
        isSw ? "Ushirikiano wa kamisheni na API" : "Partner API & commission-ready workflows",
      ],
    },
    {
      icon: Truck,
      title: isSw ? "Makampuni, NGO & Usafirishaji" : "Corporates, NGOs & Moving Logistics",
      desc: isSw
        ? "Ankara za Corporate LPO, malori na pickups kwa kuhamisha mizigo kwa bei ya saa au KM, na kumbukumbu kamili za ukaguzi."
        : "Corporate LPO billing, cargo/moving trucks priced per-hour or per-km, and complete audit trails for finance teams.",
      points: [
        isSw ? "Ankara maalum za LPO na risiti za QR" : "Custom Corporate LPO invoices & QR receipts",
        isSw ? "Amana salama na rekodi za ukaguzi" : "Deposit custody & pre/post trip inspections",
        isSw ? "Msaada wa haraka wa timu ya B2B" : "Dedicated B2B onboarding & support",
      ],
    },
  ];

  const capabilities = [
    {
      icon: Layers,
      title: isSw ? "Mfumo Mmoja wa Uhifadhi" : "Centralized Booking Engine",
      desc: isSw
        ? "Kila uhifadhi kutoka Marketplace, tovuti yako binafsi, simu au API unatumia kalenda moja kuzuia double-booking."
        : "Reservations from Marketplace, your white-label storefront, mobile app, and API share one locked PostgreSQL availability engine.",
    },
    {
      icon: Users,
      title: isSw ? "Majukumu 6 ya Timu (RBAC)" : "6-Role Staff Permissions (RBAC)",
      desc: isSw
        ? "Gawa ruhusa maalum kwa Owner, Admin, Manager, Booking Agent, Finance na Staff bila kuchanganya data."
        : "Assign scoped access for Owner, Admin, Manager, Booking Agent, Finance Officer, and Staff with strict tenant isolation.",
    },
    {
      icon: CreditCard,
      title: isSw ? "Mfumo wa Malipo Unaochagua" : "Flexible Revenue Models",
      desc: isSw
        ? "Chagua Agency Model (wateja wanalipa moja kwa moja M-Pesa/Airtel/Yas/HaloPesa) au Platform Collection."
        : "Operate on Agency Model (direct Mobile Money / Cash to your account) or Platform Collection with automated settlement tracking.",
    },
    {
      icon: FileSignature,
      title: isSw ? "Mikataba & Risiti za Kidijitali" : "Cryptographic Agreements & Receipts",
      desc: isSw
        ? "Kila safari inasainiwa kidijitali kwa OTP na kuwekewa alama ya SHA-256 pamoja na risiti yenye QR."
        : "Every rental includes dual OTP e-signatures, tamper-evident SHA-256 hashes, PDF contracts, and verifiable QR receipts.",
    },
    {
      icon: CalendarCheck,
      title: isSw ? "Kalenda ya Kuzuia Tarehe" : "3-Layer Availability Guard",
      desc: isSw
        ? "Inaunganisha safari zilizothibitishwa, tarehe ulizozuia kwa matengenezo na temporary holds za dakika 15."
        : "Combines confirmed bookings, owner-blocked maintenance windows, and 15-minute checkout holds automatically.",
    },
    {
      icon: Lock,
      title: isSw ? "Usalama & PDPA 2022" : "Enterprise Security & PDPA 2022",
      desc: isSw
        ? "Nyaraka za NIDA, leseni na uthibitisho zimesimbwa kwa siri (encrypted) na zinafuata sheria ya Tanzania."
        : "Encrypted KYC documents, strict cross-tenant isolation, audit logs, and full Tanzania PDPA 2022 alignment.",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Executive Hero */}
      <section className="border-b border-neutral-200/80 bg-white dark:border-zinc-800 dark:bg-[#0B0B0E]">
        <div className="mx-auto max-w-full px-4 py-16 sm:px-8 lg:px-12 lg:py-22">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="max-w-4xl"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              <Building2 className="h-3.5 w-3.5" />
              {isSw ? "MyRydeLink B2B & Washirika" : "MyRydeLink B2B & Fleet Partners"}
            </span>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-[-0.03em] sm:text-5xl">
              {isSw
                ? "Miundombinu ya Kidijitali kwa Biashara za Usafiri Tanzania."
                : "Digital Mobility Infrastructure for Fleets, Hotels & Enterprises."}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-neutral-600 dark:text-zinc-400">
              {isSw
                ? "Endesha biashara yako ya kukodisha magari, madereva wataalamu au usafiri wa mizigo kupitia mfumo mmoja — ukiwa na tovuti yako binafsi, usimamizi wa timu, mikataba ya kidijitali na API."
                : "Power your car rental company, tour operation, hotel transport desk, or moving fleet from one centralized booking engine — with white-label storefronts, staff RBAC, digital agreements, and Partner APIs."}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/auth?mode=register"
                className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-3 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A]"
              >
                {isSw ? "Fungua Akaunti ya Biashara" : "Register Your Business"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/developers"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-white"
              >
                <Code2 className="h-4 w-4" />
                {isSw ? "Tazama API za Washirika" : "Explore Partner API"}
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center gap-2 rounded-full px-4 py-3 text-xs font-semibold text-neutral-600 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
              >
                {isSw ? "Wasiliana na Timu ya B2B →" : "Talk to B2B Sales →"}
              </Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Two Operating Modes */}
      <section className="mx-auto max-w-full px-4 py-14 sm:px-8 lg:px-12">
        <div className="mb-8 max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
            {isSw ? "Njia Mbili za Kufanya Biashara" : "Two Flexible Operating Modes"}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {isSw
              ? "Uza kwenye Marketplace, Tovuti Yako Binafsi, au Vyote Viwili."
              : "Sell on the Marketplace, Your Own Branded Site, or Both."}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111113]">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              <Globe className="h-3.5 w-3.5" /> Mode 1 · Marketplace Exposure
            </span>
            <h3 className="mt-3 font-display text-xl font-bold">
              {isSw ? "MyRydeLink Public Marketplace" : "MyRydeLink Public Marketplace"}
            </h3>
            <p className="mt-2 text-sm text-neutral-600 dark:text-zinc-400">
              {isSw
                ? "Pata wateja wapya kutoka Dar es Salaam, Arusha, Zanzibar, Dodoma, Mwanza na mikoa yote 27 kupitia tovuti na app ya simu."
                : "Get discovered by verified renters, tourists, and corporate clients searching across all 27 regions on Web & Mobile."}
            </p>
            <ul className="mt-4 space-y-2 text-xs text-neutral-600 dark:text-zinc-300">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Instant visibility on Web, iOS &amp; Android</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Verified NIDA &amp; licence screening on renters</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Toggle opt-in / opt-out anytime per business</li>
            </ul>
          </div>

          <div className="rounded-3xl border border-neutral-200 bg-[#0A0A0A] p-6 text-white shadow-sm dark:border-zinc-700 dark:bg-zinc-900">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-1 text-[11px] font-bold text-blue-300">
              <Building2 className="h-3.5 w-3.5" /> Mode 2 · Independent White-Label
            </span>
            <h3 className="mt-3 font-display text-xl font-bold">
              {isSw ? "Tovuti & Mfumo Wako Binafsi" : "Independent White-Label Business Platform"}
            </h3>
            <p className="mt-2 text-sm text-zinc-300">
              {isSw
                ? "Tumia miundombinu ya MyRydeLink kuendesha biashara yako binafsi chini ya jina lako, rangi zako na timu yako — bila kuonyesha magari ya washindani."
                : "Run your own branded booking storefront under your logo, colors, and domain — zero competitor listings, 100% synced inventory."}
            </p>
            <ul className="mt-4 space-y-2 text-xs text-zinc-200">
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-blue-400" /> Dedicated storefront link (/b/your-business) &amp; custom domain support</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-blue-400" /> Embeddable booking widget &amp; Partner REST API</li>
              <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-blue-400" /> Strict tenant isolation for vehicles, clients &amp; reports</li>
            </ul>
          </div>
        </div>
      </section>

      {/* B2B Verticals */}
      <section className="border-y border-neutral-200/80 bg-white py-14 dark:border-zinc-800 dark:bg-[#0B0B0E]">
        <div className="mx-auto max-w-full px-4 sm:px-8 lg:px-12">
          <div className="mb-8 max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
              {isSw ? "Sekta Tunazohudumia" : "Built For Every Mobility Partner"}
            </p>
            <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {isSw ? "Suluhisho Maalum kwa Kila Aina ya Biashara" : "Tailored Solutions Across East Africa"}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {verticals.map((v) => {
              const Icon = v.icon;
              return (
                <div
                  key={v.title}
                  className="rounded-3xl border border-neutral-200 bg-neutral-50/70 p-6 dark:border-zinc-800 dark:bg-zinc-900/50"
                >
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-display text-lg font-bold">{v.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">{v.desc}</p>
                  <ul className="mt-4 space-y-1.5 text-xs font-medium">
                    {v.points.map((pt) => (
                      <li key={pt} className="flex items-center gap-2 text-neutral-700 dark:text-zinc-300">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Core Platform Capabilities */}
      <section className="mx-auto max-w-full px-4 py-14 sm:px-8 lg:px-12">
        <div className="mb-8 max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
            {isSw ? "Uwezo wa Mfumo" : "Platform Capabilities"}
          </p>
          <h2 className="mt-2 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {isSw ? "Kila Kitu Unachohitaji Kukuza Biashara Yako" : "Everything Required to Scale Operations"}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.title}
                className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
              >
                <Icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h3 className="mt-3 font-display text-sm font-bold">{c.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">{c.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Bottom CTA */}
        <div className="mt-12 flex flex-col items-start justify-between gap-6 rounded-3xl border border-neutral-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-[#111113] md:flex-row md:items-center">
          <div>
            <h3 className="font-display text-xl font-bold">
              {isSw ? "Uko Tayari Kujiunga na Mtandao wa MyRydeLink B2B?" : "Ready to Power Your Fleet with MyRydeLink B2B?"}
            </h3>
            <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
              {isSw
                ? "Fungua akaunti ya biashara bure au unganisha mfumo wako kupitia API leo."
                : "Create your business workspace in minutes or integrate directly using our REST API."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/auth?mode=register"
              className="rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
            >
              {isSw ? "Anza Sasa" : "Get Started Free"}
            </Link>
            <Link
              href="/developers"
              className="rounded-full border border-neutral-300 px-5 py-2.5 text-xs font-semibold dark:border-zinc-700"
            >
              {isSw ? "Nyaraka za API →" : "View API Docs →"}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
