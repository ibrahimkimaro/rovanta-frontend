"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  CalendarCheck,
  Car,
  CheckCircle2,
  Code2,
  Compass,
  CreditCard,
  FileSignature,
  Globe,
  Hotel,
  Layers,
  Lock,
  Palette,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Truck,
  Users,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function B2BServicesPage() {
  const { lang } = useI18n();
  const isSw = lang === "sw";
  const [activeVertical, setActiveVertical] = useState(0);

  const verticals = [
    {
      id: "fleets",
      icon: Building2,
      shortLabel: isSw ? "Kukodisha Magari" : "Car Rental Fleets",
      badge: isSw ? "Tovuti Binafsi + RBAC" : "White-Label + RBAC",
      title: isSw ? "Makampuni ya Kukodisha Magari & Fleets" : "Car Rental & Multi-Vehicle Fleet Companies",
      desc: isSw
        ? "Zindua tovuti yako ya white-label (/b/biashara-yako) yenye rangi na nembo yako, dhibiti wafanyakazi kwa majukumu 6 ya RBAC, zuia tarehe za matengenezo na pokea malipo moja kwa moja."
        : "Launch your own branded booking website (/b/your-slug) under your logo and colors, manage staff across 6 RBAC roles, block maintenance windows, and collect payments directly.",
      highlights: [
        isSw ? "Tovuti ya AI na kikoa maalum (Custom Domain)" : "AI-generated white-label website & custom domain support",
        isSw ? "Chagua kuonekana Marketplace au tovuti binafsi pekee" : "Opt into public Marketplace or operate 100% private",
        isSw ? "Mikataba ya SHA-256 iliyosainiwa kwa OTP pande mbili" : "Dual-party OTP e-signed SHA-256 rental contracts",
        isSw ? "Bei za Siku, Saa au Kilomita (KM)" : "Flexible Daily, Hourly, and Per-KM rate engines",
      ],
      metricValue: "0%",
      metricLabel: isSw ? "Double-Booking kwenye njia zote" : "Double-bookings across Web, App & API",
      sampleSlug: "executive-motors-dar",
    },
    {
      id: "safari",
      icon: Compass,
      shortLabel: isSw ? "Utalii & Safari" : "Safari & Tour Operators",
      badge: isSw ? "4x4 & COMESA" : "4x4 Overland & Tours",
      title: isSw ? "Waendeshaji wa Utalii, 4x4 & Safari" : "Tour, Overland & 4x4 Safari Operators",
      desc: isSw
        ? "Tangaza 4x4 Land Cruisers zako, madereva wenye uzoefu wa lugha mbili, mipaka ya mikoa 27 ya Tanzania na risiti rasmi za QR kwa watalii wa ndani na nje."
        : "Showcase expedition-ready 4x4 fleets, bilingual safari guides, 27-region travel-scope rules, COMESA cross-border readiness, and multi-currency TZS/USD quotes.",
      highlights: [
        isSw ? "Udhibiti wa mikoa inayoruhusiwa kwa kila gari" : "Per-vehicle 27-region & cross-border travel controls",
        isSw ? "Ufuatiliaji wa Bima ya Biashara na LATRA" : "Automated Commercial Insurance & LATRA expiry alerts",
        isSw ? "Onyesho la bei kwa TZS na USD papo hapo" : "Transparent TZS & USD currency display for international guests",
        isSw ? " Orodha ya madereva na waongozaji watalii" : "Dedicated roster of vetted bilingual safari chauffeurs",
      ],
      metricValue: "27",
      metricLabel: isSw ? "Mikoa ya Tanzania inayotumika" : "Tanzania regions with route-scope rules",
      sampleSlug: "serengeti-expeditions",
    },
    {
      id: "hotels",
      icon: Hotel,
      shortLabel: isSw ? "Hoteli & Mawakala" : "Hotels & Travel Desks",
      badge: isSw ? "Widget & API" : "Embed Widget & API",
      title: isSw ? "Hoteli, Lodge & Mawakala wa Usafiri" : "Hotels, Lodges & Concierge Travel Desks",
      desc: isSw
        ? "Pachika widget ya booking moja kwa moja kwenye tovuti ya hoteli yako au tumia dawati la mapokezi kuweka usafiri wa uwanja wa ndege, magari na madereva wataalamu."
        : "Embed a live booking widget directly inside your hotel or agency website—offering guests verified airport transfers, private cars, boats, and vetted chauffeurs.",
      highlights: [
        isSw ? "Iframe widget ya mstari mmoja kwa tovuti yoyote" : "1-line responsive iframe booking widget for any hotel site",
        isSw ? "REST API na Webhooks za HMAC kwa mifumo ya nje" : "Scoped Partner REST API & signed HMAC webhooks",
        isSw ? "PIN ya makabidhiano na uthibitisho wa dereva" : "Handover PIN verification & live trip tracking",
        isSw ? "Risiti rasmi za kidijitali zenye QR code" : "Instant verifiable QR digital receipts for guests",
      ],
      metricValue: "< 2 min",
      metricLabel: isSw ? "Kupachika widget kwenye tovuti yako" : "To embed live fleet booking on your site",
      sampleSlug: "zanzibar-resort-transfers",
    },
    {
      id: "logistics",
      icon: Truck,
      shortLabel: isSw ? "Mizigo & Mashirika" : "Cargo & Corporate LPO",
      badge: isSw ? "Kuhama & LPO" : "Per-KM Cargo & LPO",
      title: isSw ? "Makampuni, NGO & Usafirishaji wa Mizigo" : "Corporates, NGOs & Moving Logistics",
      desc: isSw
        ? "Toa huduma za kuhama nyumba/ofisi na kubeba mizigo kwa bei ya kilomita au saa, pamoja na ankara maalum za Corporate LPO na kumbukumbu kamili za ukaguzi."
        : "Run house-moving, pickup/Canter cargo dispatch priced per-kilometer or per-hour, complete with Corporate LPO invoicing, loading-helper options, and finance audit trails.",
      highlights: [
        isSw ? "Kikokotoo cha njia, umbali (KM) na aina ya mzigo" : "Interactive route, per-KM distance & cargo-type booking flow",
        isSw ? "Ankara maalum za Corporate LPO kwa timu za fedha" : "Custom Corporate LPO billing & itemized invoices",
        isSw ? "Amana salama na ukaguzi wa kabla/baada ya safari" : "Security deposit custody & pre/post-trip photo inspections",
        isSw ? "Majukumu maalum kwa Afisa Fedha (Finance RBAC)" : "Dedicated Finance Officer RBAC role for reconciliation",
      ],
      metricValue: "6 Roles",
      metricLabel: isSw ? "Udhibiti wa ruhusa za timu (RBAC)" : "Granular staff & finance access control",
      sampleSlug: "kuhama-cargo-express",
    },
  ];

  const launchSteps = [
    {
      step: "01",
      icon: Building2,
      title: isSw ? "Sajili Biashara Yako" : "Create Your Business Tenant",
      desc: isSw
        ? "Fungua akaunti ya mmiliki na upate kiungo chako cha kipekee (/b/jina-lako) chenye utengano kamili wa data."
        : "Claim your isolated multi-tenant workspace and dedicated `/b/your-company` storefront URL in under two minutes.",
    },
    {
      step: "02",
      icon: Palette,
      title: isSw ? "Sanifu Tovuti kwa AI" : "Design Your Branded Website",
      desc: isSw
        ? "Chagua template, rangi za kampuni, nembo na huduma zako (Magari, Mizigo, Boti, Madereva) au iache AI ikutengenezee."
        : "Pick an architectural template, upload your logo, toggle services (Cars, Cargo, Boats, Drivers), or prompt AI to generate copy & FAQs.",
    },
    {
      step: "03",
      icon: Users,
      title: isSw ? "Ongeza Magari & Timu" : "Add Fleet, Drivers & Staff",
      desc: isSw
        ? "Pakia magari yenye bei za siku/saa/KM na ualike timu yako kwa majukumu ya Admin, Manager, Agent au Finance."
        : "Publish vehicles with daily/hourly/per-km rates, attach vetted drivers, and assign 6-tier RBAC permissions to your team.",
    },
    {
      step: "04",
      icon: CreditCard,
      title: isSw ? "Pokea Uhifadhi & Malipo" : "Accept Bookings & Direct Pay",
      desc: isSw
        ? "Wateja wanaweka nafasi kwenye tovuti yako au app, wanasaini mkataba kwa OTP na kulipa moja kwa moja M-Pesa/Benki/LPO."
        : "Customers book on your site or mobile app, e-sign SHA-256 contracts via OTP, and pay you directly with instant QR receipts.",
    },
  ];

  const capabilities = [
    {
      icon: Layers,
      title: isSw ? "Injini Moja ya Upatikanaji" : "Unified Availability Engine",
      desc: isSw
        ? "Uhifadhi kutoka Marketplace, tovuti yako binafsi, app ya simu na API unatumia kalenda moja iliyofungwa kuzuia double-booking."
        : "Marketplace, your white-label website, mobile app, and Partner API share one row-locked PostgreSQL calendar with 15-minute checkout holds.",
    },
    {
      icon: Users,
      title: isSw ? "Majukumu 6 ya Timu (RBAC)" : "6-Role Staff RBAC",
      desc: isSw
        ? "Gawa ruhusa kwa Owner, Admin, Manager, Booking Agent, Finance na Staff ukiwa na kumbukumbu za ukaguzi."
        : "Scoped permissions for Owner, Admin, Manager, Booking Agent, Finance Officer, and Staff with strict cross-tenant isolation.",
    },
    {
      icon: CreditCard,
      title: isSw ? "Malipo ya Moja kwa Moja" : "Flexible Direct Settlement",
      desc: isSw
        ? "Endesha kwa Agency Model (malipo moja kwa moja M-Pesa, Airtel, Mixx by Yas, HaloPesa au Cash) au Platform Collection."
        : "Run on Agency Model (clients pay your Mobile Money / Bank / Cash directly) or Platform Collection with automated ledger tracking.",
    },
    {
      icon: FileSignature,
      title: isSw ? "Mikataba ya SHA-256 & OTP" : "Cryptographic Contracts",
      desc: isSw
        ? "Kila safari ina mkataba wa PDF uliosainiwa kwa OTP pande zote mbili na alama ya SHA-256 isiyoweza kughushiwa."
        : "Every trip generates a car-specific PDF contract with dual OTP signatures, SHA-256 tamper-evident hash, and QR receipt.",
    },
    {
      icon: Code2,
      title: isSw ? "Partner API & Webhooks" : "REST API & Embed Widget",
      desc: isSw
        ? "Funguo za API zenye upeo maalum kwa kusoma upatikanaji, kukokotoa bei, kuweka booking na kupokea webhooks za HMAC."
        : "Generate scoped API keys for live vehicle availability, instant rate quotes, atomic reservations, and HMAC-signed webhooks.",
    },
    {
      icon: Lock,
      title: isSw ? "Usalama & Sheria ya PDPA 2022" : "Enterprise Security & PDPA",
      desc: isSw
        ? "Nyaraka za NIDA, leseni na uthibitisho wa biashara zimesimbwa kwa siri na zinazingatia sheria ya Tanzania PDPA 2022."
        : "Encrypted NIDA & licence KYC vault, audit trails, Ephemeral SSE tickets, and full alignment with Tanzania PDPA 2022.",
    },
  ];

  const currentVertical = verticals[activeVertical];
  const CurrentVerticalIcon = currentVertical.icon;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* 1. Architectural Dark Enterprise Hero + Live Storefront Mockup */}
      <section className="relative overflow-hidden border-b border-white/10 bg-[#09090B] text-white">
        {/* Subtle Flare-Gold & Metallic Gold Ambient Glows + Grid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 82% 20%, rgba(232, 77, 37, 0.22) 0%, transparent 45%), radial-gradient(circle at 14% 85%, rgba(245, 158, 11, 0.14) 0%, transparent 42%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
            backgroundSize: "52px 52px",
          }}
        />

        <div className="relative mx-auto w-full max-w-full px-4 py-12 sm:px-8 sm:py-16 lg:px-12 lg:py-22 2xl:px-16">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Copy & Metrics */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-gradient-to-r from-[#E84D25]/15 to-[#F59E0B]/15 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300 backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5" />
                {isSw ? "RideFlare B2B SaaS & Miundombinu" : "RideFlare B2B Mobility OS"}
              </span>

              <h1 className="mt-4 font-display text-3xl font-bold leading-[1.12] tracking-[-0.03em] sm:text-5xl lg:text-[50px]">
                {isSw ? (
                  <>
                    Tovuti Yako Binafsi na Mfumo wa{" "}
                    <span className="bg-gradient-to-r from-[#E84D25] via-[#F26419] to-[#F59E0B] bg-clip-text text-transparent">
                      Usimamizi wa Fleet
                    </span>{" "}
                    Tanzania.
                  </>
                ) : (
                  <>
                    Your Own Branded Website &amp;{" "}
                    <span className="bg-gradient-to-r from-[#E84D25] via-[#F26419] to-[#F59E0B] bg-clip-text text-transparent">
                      Fleet Booking OS
                    </span>
                    .
                  </>
                )}
              </h1>

              <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-300 sm:text-base">
                {isSw
                  ? "Sanifu tovuti ya kampuni yako (/b/kampuni-yako) ndani ya dakika chache—ukiwa na utafutaji wa njia, mikataba ya kidijitali ya OTP, usimamizi wa timu (RBAC), malipo ya moja kwa moja na API."
                  : "Design and launch your white-label mobility website (/b/your-company) in minutes—complete with live route filtering, OTP digital agreements, 6-role team RBAC, direct Mobile Money payments, and Partner APIs."}
              </p>

              <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/business/auth"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-6 py-3.5 text-xs font-bold text-white shadow-lg shadow-amber-700/25 transition-all hover:brightness-110 sm:rounded-full"
                >
                  <span>{isSw ? "Fungua Akaunti ya Biashara" : "Launch Your Business Site"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/business/auth"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/[0.07] px-5 py-3.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/15 sm:rounded-full"
                >
                  <Building2 className="h-4 w-4 text-amber-400" />
                  <span>{isSw ? "Ingia Dashibodi ya B2B" : "B2B Sign In"}</span>
                </Link>
                <Link
                  href="/developers"
                  className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/[0.07] px-5 py-3.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/15 sm:rounded-full"
                >
                  <Code2 className="h-4 w-4 text-amber-400" />
                  <span>{isSw ? "Nyaraka za API" : "Partner REST API"}</span>
                </Link>
              </div>

              {/* Responsive 4-KPI Strip */}
              <div className="mt-9 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  { v: "White-Label", l: isSw ? "/b/biashara-yako" : "/b/your-brand URL" },
                  { v: "6 Roles", l: isSw ? "Timu & RBAC" : "Staff RBAC Access" },
                  { v: "SHA-256", l: isSw ? "Mikataba ya OTP" : "Signed Contracts" },
                  { v: "27 Regions", l: isSw ? "Tanzania Nzima" : "Nationwide Sync" },
                ].map((item) => (
                  <div
                    key={item.v}
                    className="rounded-2xl border border-white/12 bg-white/[0.05] px-3.5 py-3 backdrop-blur-sm"
                  >
                    <p className="font-display text-base font-bold text-white sm:text-lg">{item.v}</p>
                    <p className="mt-0.5 truncate text-[10px] font-medium text-slate-400">{item.l}</p>
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right Interactive Storefront Browser + Mobile Companion Preview */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-6"
            >
              <div className="relative w-full">
                {/* Browser Frame Mockup */}
                <div className="overflow-hidden rounded-3xl border border-white/15 bg-[#111113]/95 shadow-2xl backdrop-blur-xl">
                  {/* Browser Chrome Bar */}
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/[0.04] px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                    </div>
                    <div className="flex min-w-0 flex-1 items-center justify-center">
                      <span className="truncate rounded-full border border-white/10 bg-black/40 px-3.5 py-1 font-mono text-[10px] text-amber-200 sm:text-[11px]">
                        rideflare.com/b/{currentVertical.sampleSlug}
                      </span>
                    </div>
                    <span className="hidden rounded-full bg-amber-500/20 px-2 py-0.5 text-[9px] font-bold text-amber-300 sm:inline-block">
                      LIVE
                    </span>
                  </div>

                  {/* Mock Storefront Content */}
                  <div className="space-y-4 p-4 sm:p-6">
                    {/* Branded Storefront Top Row */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#E84D25] via-[#D97706] to-[#F59E0B] font-display text-xs font-black text-white">
                          B2B
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-display text-xs font-bold text-white sm:text-sm">
                            {isSw ? "Tovuti ya Biashara Yako" : "Your Branded Storefront"}
                          </p>
                          <p className="text-[10px] text-zinc-400">Dar es Salaam · Arusha · Zanzibar</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className="rounded-full border border-white/15 px-2.5 py-1 text-[10px] font-semibold text-white/80">
                          Sign In
                        </span>
                        <span className="rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-3 py-1 text-[10px] font-bold text-white">
                          Book Direct
                        </span>
                      </div>
                    </div>

                    {/* Mini Branded Hero Preview */}
                    <div className="rounded-2xl border border-amber-500/25 bg-gradient-to-br from-[#16120D] via-[#23180E] to-[#92400E]/80 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {["Cars & SUVs", "Moving & Cargo", "Boats", "Pro Drivers"].map((pill, i) => (
                          <span
                            key={pill}
                            className={`rounded-full px-2.5 py-0.5 text-[9px] font-bold ${
                              i === 0
                                ? "bg-white text-[#0A0A0A]"
                                : "bg-white/12 text-white/85"
                            }`}
                          >
                            {pill}
                          </span>
                        ))}
                      </div>
                      <p className="mt-3 font-display text-base font-bold leading-snug text-white sm:text-lg">
                        {isSw
                          ? "Rangi Zako, Nembo Yako, Bila Magari ya Washindani."
                          : "Your Logo, Your Colors, Zero Competitor Listings."}
                      </p>
                      <p className="mt-1 text-[11px] text-amber-100/80">
                        {isSw
                          ? "Inajumuisha utafutaji wa njia, mikataba ya kidijitali na malipo ya M-Pesa."
                          : "Includes AI Website Builder, Route Finder, Customer Portal & QR Receipts."}
                      </p>
                    </div>

                    {/* Mock Showroom Cards Row */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                        <div className="flex items-center justify-between text-[10px] text-zinc-400">
                          <span className="inline-flex items-center gap-1 font-semibold text-amber-300">
                            <Car className="h-3.5 w-3.5" /> Land Cruiser Prado TX
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-bold text-amber-400">
                            <Star className="h-3 w-3 fill-current" /> 4.9
                          </span>
                        </div>
                        <div className="mt-2.5 flex items-end justify-between">
                          <div>
                            <p className="text-[10px] text-zinc-400">Daily / Hourly / KM</p>
                            <p className="font-display text-sm font-bold text-white">TZS 220,000/day</p>
                          </div>
                          <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 text-[10px] font-bold text-amber-300">
                            Synced ✓
                          </span>
                        </div>
                      </div>

                      <div className="rounded-2xl border border-amber-500/25 bg-amber-500/[0.07] p-3.5">
                        <div className="flex items-center justify-between text-[10px]">
                          <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                            <QrCode className="h-3.5 w-3.5" /> Official QR Receipt
                          </span>
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[9px] text-amber-200">
                            SHA-256
                          </span>
                        </div>
                        <p className="mt-2 text-[11px] font-semibold text-white">
                          Direct M-Pesa / Corporate LPO
                        </p>
                        <p className="mt-0.5 text-[10px] text-zinc-300">
                          Dual OTP E-Signed Contract + Handover PIN
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Industry Verticals Switcher */}
      <section className="mx-auto w-full max-w-full px-4 py-12 sm:px-8 sm:py-16 lg:px-12 2xl:px-16">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C83D19] dark:text-amber-400">
            {isSw ? "Sekta Tunazohudumia" : "Tailored For Every Mobility Business"}
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {isSw
              ? "Mfumo Mmoja kwa Magari, Utalii, Hoteli na Mizigo"
              : "Purpose-Built Workflows Across Four Core Verticals"}
          </h2>
        </div>

        {/* Touch-Scrollable Industry Tabs */}
        <div className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-2 sm:mx-0 sm:flex-wrap sm:px-0">
          {verticals.map((v, idx) => {
            const Icon = v.icon;
            const active = activeVertical === idx;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => setActiveVertical(idx)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                  active
                    ? "border-transparent bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-md shadow-amber-700/20"
                    : "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400 dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-300"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{v.shortLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Active Industry Split Showcase Card */}
        <AnimatePresence mode="wait">
          <motion.div
            key={currentVertical.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="mt-5 grid grid-cols-1 gap-6 rounded-3xl border border-neutral-200/90 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111113] sm:p-8 lg:grid-cols-12"
          >
            <div className="space-y-4 lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-3 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
                <CurrentVerticalIcon className="h-3.5 w-3.5" />
                <span>{currentVertical.badge}</span>
              </div>
              <h3 className="font-display text-xl font-bold sm:text-2xl">
                {currentVertical.title}
              </h3>
              <p className="text-xs leading-relaxed text-neutral-600 dark:text-zinc-400 sm:text-sm">
                {currentVertical.desc}
              </p>

              <ul className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
                {currentVertical.highlights.map((pt) => (
                  <li
                    key={pt}
                    className="flex items-start gap-2 rounded-2xl bg-neutral-50 p-3 text-xs font-medium text-neutral-700 dark:bg-zinc-900/80 dark:text-zinc-200"
                  >
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#D97706]" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative flex flex-col justify-between gap-5 overflow-hidden rounded-3xl border border-amber-500/30 bg-gradient-to-br from-[#09090B] via-[#1B130C] to-[#09090B] p-6 text-white lg:col-span-5">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">
                  {isSw ? "Faida ya Mfumo" : "Operational Advantage"}
                </p>
                <p className="mt-3 font-display text-4xl font-black tracking-tight text-white">
                  {currentVertical.metricValue}
                </p>
                <p className="mt-1 text-xs text-zinc-300">{currentVertical.metricLabel}</p>

                <div className="mt-6 rounded-2xl border border-white/15 bg-white/[0.06] p-3.5 text-xs">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                    {isSw ? "Mfano wa Kiungo cha Tovuti Yako" : "Example Branded Storefront URL"}
                  </p>
                  <p className="mt-1 truncate font-mono text-xs font-bold text-white">
                    rideflare.com/b/{currentVertical.sampleSlug}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/business/auth"
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-3 text-xs font-bold text-white shadow-sm shadow-amber-700/25 transition-all hover:brightness-110"
                >
                  <span>{isSw ? "Anza na Sekta Hii" : "Start With This Setup"}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>
      </section>

      {/* 3. Two Flexible Operating Modes (Marketplace + Private White-Label) */}
      <section className="border-y border-neutral-200/80 bg-white py-12 dark:border-zinc-800/80 dark:bg-[#0B0B0E] sm:py-16">
        <div className="mx-auto w-full max-w-full px-4 sm:px-8 lg:px-12 2xl:px-16">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C83D19] dark:text-amber-400">
              {isSw ? "Njia Mbili za Usambazaji" : "Dual Distribution Architecture"}
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {isSw
                ? "Uza Kwenye Marketplace, Tovuti Yako Binafsi, au Vyote kwa Pamoja."
                : "Sell on the Public Marketplace, Your Private Branded Site, or Both."}
            </h2>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Mode 1 */}
            <div className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-[#FAFAFA] p-6 dark:border-zinc-800 dark:bg-[#111113] sm:p-8">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-200/80 px-3 py-1 text-[11px] font-bold text-[#0A0A0A] dark:bg-zinc-800 dark:text-zinc-200">
                  <Globe className="h-3.5 w-3.5 text-[#D97706]" /> Mode 01 · Public Marketplace
                </span>
                <h3 className="mt-4 font-display text-xl font-bold sm:text-2xl">
                  {isSw ? "Soko Kuu la RideFlare (Web & App)" : "RideFlare Public Marketplace"}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400 sm:text-sm">
                  {isSw
                    ? "Pata wateja wapya wanaotafuta magari, malori ya mizigo, boti na madereva kwenye mikoa yote 27 kupitia tovuti na app ya simu."
                    : "Tap into organic demand from verified renters, tourists, and corporate teams searching across all 27 regions on Web, iOS & Android."}
                </p>
                <ul className="mt-5 space-y-2.5 text-xs font-medium text-neutral-700 dark:text-zinc-300">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D97706]" />
                    <span>Instant nationwide discovery across Web &amp; Mobile App</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D97706]" />
                    <span>Automated NIDA &amp; driving licence KYC verification</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#D97706]" />
                    <span>1-click opt-in or opt-out toggle anytime from your dashboard</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Mode 2 */}
            <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-br from-[#09090B] via-[#1B130C] to-[#09090B] p-6 text-white shadow-lg sm:p-8">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-[11px] font-bold text-amber-300">
                  <Building2 className="h-3.5 w-3.5" /> Mode 02 · White-Label Storefront
                </span>
                <h3 className="mt-4 font-display text-xl font-bold sm:text-2xl">
                  {isSw ? "Tovuti & Mfumo Wako Binafsi wa Kampuni" : "Independent White-Label Brand Website"}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-zinc-300 sm:text-sm">
                  {isSw
                    ? "Endesha tovuti yako binafsi chini ya nembo yako, rangi zako na kikoa chako—bila kuonyesha magari ya washindani wako."
                    : "Operate your own standalone booking website under your logo, brand palette, and domain—zero competitor listings and full customer portal."}
                </p>
                <ul className="mt-5 space-y-2.5 text-xs font-medium text-zinc-200">
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                    <span>Custom templates, AI copy generator, Route Finder &amp; custom CTAs</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                    <span>Dedicated `/b/your-slug/portal` customer dashboard &amp; branded auth</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                    <span>Embeddable iframe booking widget &amp; scoped REST API keys</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. 4-Step Launch Pipeline */}
      <section className="mx-auto w-full max-w-full px-4 py-12 sm:px-8 sm:py-16 lg:px-12 2xl:px-16">
        <div className="max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C83D19] dark:text-amber-400">
            {isSw ? "Jinsi ya Kuanza" : "Fast Onboarding"}
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {isSw
              ? "Hatua 4 za Kuzindua Tovuti ya Biashara Yako"
              : "Go Live With Your B2B Website in 4 Steps"}
          </h2>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {launchSteps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.step}
                className="relative flex flex-col justify-between rounded-3xl border border-neutral-200/90 bg-white p-6 shadow-2xs dark:border-zinc-800 dark:bg-[#111113]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E84D25] via-[#D97706] to-[#F59E0B] text-white shadow-xs">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-bold text-neutral-400">
                      STEP {s.step}
                    </span>
                  </div>
                  <h3 className="mt-4 font-display text-base font-bold">{s.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                    {s.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. Core Enterprise Capabilities Bento */}
      <section className="mx-auto w-full max-w-full px-4 pb-16 sm:px-8 lg:px-12 2xl:px-16">
        <div className="mb-8 max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#C83D19] dark:text-amber-400">
            {isSw ? "Miundombinu ya Kiwango cha Juu" : "Enterprise-Grade Stack"}
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
            {isSw
              ? "Kila Kitu Unachohitaji Kuendesha Kampuni ya Usafiri"
              : "Built to Scale Multi-Branch Mobility Operations"}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((c) => {
            const Icon = c.icon;
            return (
              <div
                key={c.title}
                className="rounded-3xl border border-neutral-200/90 bg-white p-6 shadow-2xs transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-[#111113]"
              >
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-xs">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-base font-bold">{c.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                  {c.desc}
                </p>
              </div>
            );
          })}
        </div>

        {/* High-Contrast Responsive Enterprise CTA */}
        <div className="relative mt-12 overflow-hidden rounded-3xl border border-amber-500/30 bg-gradient-to-r from-[#09090B] via-[#1C140C] to-[#92400E] p-7 text-white shadow-xl sm:p-10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
          <div className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                <Smartphone className="h-3.5 w-3.5" /> Web + Mobile + White-Label + API
              </span>
              <h3 className="mt-3 font-display text-2xl font-bold leading-snug sm:text-3xl">
                {isSw
                  ? "Uko Tayari Kujenga Tovuti ya Biashara Yako kwenye RideFlare?"
                  : "Ready to Launch Your Branded B2B Mobility Website?"}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-zinc-200 sm:text-sm">
                {isSw
                  ? "Fungua akaunti ya mmiliki bure, sanifu tovuti yako ndani ya Owner Studio → Website Builder, na uanze kupokea uhifadhi leo."
                  : "Open your Owner Studio workspace for free, customize your site in the Website Builder, and start accepting direct reservations today."}
              </p>
            </div>

            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row">
              <Link
                href="/business/auth"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-6 py-3.5 text-xs font-bold text-white shadow-md shadow-amber-900/30 transition-all hover:brightness-110 sm:rounded-full"
              >
                <span>{isSw ? "Fungua Akaunti Sasa" : "Create Business Account"}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/developers"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 py-3.5 text-xs font-bold text-white backdrop-blur-sm transition-colors hover:bg-white/20 sm:rounded-full"
              >
                <Code2 className="h-4 w-4" />
                <span>{isSw ? "Tazama API Docs" : "Explore API Docs"}</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
