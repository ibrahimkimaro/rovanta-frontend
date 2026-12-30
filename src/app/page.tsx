"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  ShieldCheck,
  FileCheck2,
  Wallet,
  KeyRound,
  ArrowRight,
  MessageSquare,
  CheckCircle2,
  XCircle,
  Check,
  Lock,
  Gauge,
  Scale,
  Award,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Phone,
  Mail,
  Send,
  Building2,
  CarFront,
  Mountain,
  QrCode,
  FileSignature,
  Camera,
} from "lucide-react";
import { apiFetch, Vehicle } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { VehicleCard } from "@/components/VehicleCard";
import { OwnerEarningsCalculator } from "@/components/OwnerEarningsCalculator";
import { MobileAppDownloadSection } from "@/components/MobileAppDownloadSection";
import {
  ALL_VEHICLE_CATEGORIES,
  TANZANIA_REGIONS,
  type VehicleCategoryOption,
} from "@/lib/vehicleCategories";

const CITIES = TANZANIA_REGIONS;

const MAINTAIN_ICONS = [Lock, Wallet, Award, Gauge, MessageSquare, Scale];
const PILLAR_ICONS = [CarFront, Mountain, Building2];
const STAGE_ICONS = [QrCode, Wallet, FileSignature, Camera];

interface TeamMember {
  name: string;
  role: string;
  bio: string;
  phone: string;
  telHref: string;
  email?: string;
  photo?: string;
  gradient: string;
  glow: string;
  badgeClass: string;
}

const ROVANTA_TEAM: TeamMember[] = [
  {
    name: "Ibrahim Issa Kimaro",
    role: "Founder & Chief Executive Officer (CEO)",
    bio: "Leads RideFlare's vision and strategic direction, building Tanzania's transparent vehicle rental and professional driver marketplace.",
    phone: "+255 628 726 374",
    telHref: "tel:+255628726374",
    email: "ibrahimkimaro01@gmail.com",
    photo: "/rovanta%20team/No1.jpeg",
    gradient: "from-blue-600 via-indigo-500 to-amber-500",
    glow: "group-hover:shadow-blue-500/20",
    badgeClass: "bg-blue-500/10 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  },
  {
    name: "Isack Justice",
    role: "Head of Business Development & Partnerships",
    bio: "Forges strategic partnerships with fleet owners, corporate accounts, and regional mobility operators to grow verified supply.",
    phone: "+255 755 720 171",
    telHref: "tel:+255755720171",
    email: "Isackhaule1903@gmail.com",
    gradient: "from-emerald-500 via-teal-500 to-cyan-500",
    glow: "group-hover:shadow-emerald-500/20",
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  },
  {
    name: "Johnson Herman Mjwahuzi",
    role: "Chief Technology Officer (CTO)",
    bio: "Architects RideFlare's secure cloud platform, real-time messaging, digital rental agreements, and live trip tracking infrastructure.",
    phone: "+255 762 916 047",
    telHref: "tel:+255762916047",
    email: "johnsonherman371@gmail.com",
    photo: "/rovanta%20team/no.3.jpeg",
    gradient: "from-violet-600 via-indigo-500 to-sky-500",
    glow: "group-hover:shadow-violet-500/20",
    badgeClass: "bg-violet-500/10 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  },
  {
    name: "Tamimu Hamisi",
    role: "Marketing & Communications Manager",
    bio: "Drives brand growth, customer engagement, and community trust campaigns connecting renters, owners, and pro drivers nationwide.",
    phone: "+255 618 950 563",
    telHref: "tel:+255618950563",
    gradient: "from-amber-500 via-orange-500 to-rose-500",
    glow: "group-hover:shadow-amber-500/20",
    badgeClass: "bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
  },
  {
    name: "Saidi Munir Mdee",
    role: "Head of Operations",
    bio: "Oversees fleet quality standards, driver verification workflows, and seamless daily vehicle handover and support operations.",
    phone: "+255 657 609 243",
    telHref: "tel:+255657609243",
    email: "mdeesaid90@gmail.com",
    photo: "/rovanta%20team/No.5.jpeg",
    gradient: "from-sky-500 via-blue-600 to-indigo-600",
    glow: "group-hover:shadow-sky-500/20",
    badgeClass: "bg-sky-500/10 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300",
  },
];

export default function HomePage() {
  const router = useRouter();
  const { t } = useI18n();
  const { formatPrice } = useCurrency();

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [categories, setCategories] = useState<VehicleCategoryOption[]>(ALL_VEHICLE_CATEGORIES);
  const [livePlans, setLivePlans] = useState<
    Array<{
      id: string;
      code: string;
      name: string;
      target_role: string;
      description: string;
      monthly_price_tzs: number;
      annual_price_tzs: number;
      features?: { highlights?: string[] };
    }>
  >([]);
  const [liveRules, setLiveRules] = useState<Record<string, number>>({});
  const [planRoleFilter, setPlanRoleFilter] = useState<"all" | "individual_owner" | "fleet_owner" | "driver">("all");
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeStage, setActiveStage] = useState(0);
  const [annualBilling, setAnnualBilling] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [teamIndex, setTeamIndex] = useState(0);
  const [teamPaused, setTeamPaused] = useState(false);

  // Auto-advance Leadership Team carousel right-to-left every 4 seconds (pauses on hover)
  useEffect(() => {
    if (teamPaused) return;
    const timer = window.setInterval(() => {
      setTeamIndex((prev) => (prev + 1) % ROVANTA_TEAM.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [teamPaused]);

  // Hero search state
  const [heroQuery, setHeroQuery] = useState("");
  const [city, setCity] = useState("All");
  const [category, setCategory] = useState("All");
  const [mode, setMode] = useState("all");

  // Contact form state
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactTopic, setContactTopic] = useState("fleet");
  const [contactMsg, setContactMsg] = useState("");
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    apiFetch<Vehicle[]>("/api/vehicles")
      .then((data) => {
        if (Array.isArray(data)) setVehicles(data);
      })
      .catch(() => { })
      .finally(() => setLoadingVehicles(false));
    apiFetch<{ categories?: VehicleCategoryOption[] }>("/api/vehicles/categories")
      .then((res) => {
        if (Array.isArray(res?.categories) && res.categories.length > 0) {
          setCategories(res.categories);
        }
      })
      .catch(() => { });
    apiFetch<{
      plans?: Array<{
        id: string;
        code: string;
        name: string;
        target_role: string;
        description: string;
        monthly_price_tzs: number;
        annual_price_tzs: number;
        features?: { highlights?: string[] };
      }>;
      commission_rules?: Array<{ service_type: string; provider_commission_pct: number }>;
    }>("/api/monetization/plans")
      .then((res) => {
        if (Array.isArray(res?.plans) && res.plans.length > 0) setLivePlans(res.plans);
        if (Array.isArray(res?.commission_rules)) {
          const map: Record<string, number> = {};
          for (const r of res.commission_rules) map[r.service_type] = r.provider_commission_pct;
          setLiveRules(map);
        }
      })
      .catch(() => { });
  }, []);

  const categoryGroups = Array.from(new Set(categories.map((c) => c.group)));

  const filtered =
    activeCategory === "All"
      ? vehicles
      : vehicles.filter((v) => v.category === activeCategory);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (heroQuery.trim()) params.set("q", heroQuery.trim());
    if (city !== "All") params.set("city", city);
    if (category !== "All") params.set("category", category);
    if (mode !== "all") params.set("rental_mode", mode);
    router.push(`/explore${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setContactSent(true);
    setContactName("");
    setContactEmail("");
    setContactMsg("");
  };

  const stage = t.home.systemStages[activeStage];
  const StageIcon = STAGE_ICONS[activeStage] || QrCode;

  return (
    <div className="overflow-x-clip bg-white text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* 1. CINEMATIC HERO */}
      <section className="relative overflow-hidden border-b border-neutral-200 bg-[#09090B] dark:border-zinc-800">
        <div className="absolute inset-0">
          <img
            src="/images/hero-tanzania.jpg"
            alt="Toyota Land Cruiser Prado on a paved highway in northern Tanzania"
            className="h-full w-full object-cover object-center opacity-70"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090B]/95 via-[#09090B]/55 to-[#09090B]/35" />
        </div>

        <div className="relative mx-auto max-w-full px-4 pb-24 pt-24 sm:px-6 sm:pb-28 sm:pt-32 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-3xl"
          >
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/95 backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-gradient-to-r from-[#E84D25] to-[#F59E0B]" />
              {t.hero.eyebrow}
            </p>
            <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.05] tracking-[-0.035em] text-white sm:text-5xl lg:text-[60px]">
              {t.hero.title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
              {t.hero.subtitle}
            </p>
            {/* Above-the-Fold 3-Way Lead Capture CTAs (Quiet Luxury: Black, White, Metallic Gold) */}
            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <Link
                href="/hire-driver"
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0A0A0A] shadow-xs transition-opacity hover:opacity-90"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-[#D97706]" />
                Hire a Pro Driver
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/auth?mode=register&role=owner"
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white shadow-sm shadow-amber-600/25 transition-all hover:brightness-110"
              >
                Onboard My Vehicle
              </Link>
              <Link
                href="/#contact"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/20"
              >
                Corporate &amp; LPO
              </Link>
              <Link
                href="/auth?mode=register&role=driver"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-4 py-2 text-xs font-semibold text-white/85 backdrop-blur-sm transition-colors hover:bg-white/15"
              >
                Become a Pro Driver
              </Link>
            </div>
          </motion.div>

          {/* Enhanced Horizontal Vehicle Search Bar (All Tanzania Regions + All Vehicle Types) */}
          <motion.form
            onSubmit={handleHeroSearch}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="relative mt-10 grid max-w-6xl grid-cols-1 gap-2.5 overflow-hidden rounded-2xl border border-white/15 bg-white p-2.5 shadow-2xl sm:grid-cols-2 lg:grid-cols-12 dark:bg-[#141417] dark:border-zinc-700/80"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#0A0A0A] via-neutral-500 to-[#F59E0B] dark:from-white dark:via-zinc-400 dark:to-[#F59E0B]" />
            <label className="flex flex-col rounded-xl px-3.5 py-2 hover:bg-neutral-50 dark:hover:bg-zinc-900 transition-colors lg:col-span-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-zinc-400">
                Search Vehicle
              </span>
              <input
                type="text"
                value={heroQuery}
                onChange={(e) => setHeroQuery(e.target.value)}
                placeholder="Prado, Tractor, Boat, Bajaji…"
                className="mt-1 bg-transparent text-sm font-medium text-[#0A0A0A] placeholder:text-neutral-400 dark:text-white focus:outline-none"
              />
            </label>

            <label className="flex flex-col rounded-xl px-3.5 py-2 lg:col-span-3 lg:border-l lg:border-neutral-200 dark:lg:border-zinc-800 hover:bg-neutral-50 dark:hover:bg-zinc-900 transition-colors">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-zinc-400">
                Tanzania Region ({CITIES.length - 1})
              </span>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 bg-transparent text-sm font-medium text-[#0A0A0A] dark:text-white focus:outline-none cursor-pointer"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c} className="text-[#0A0A0A]">
                    {c === "All" ? t.hero.allCities : c}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col rounded-xl px-3.5 py-2 lg:col-span-2 lg:border-l lg:border-neutral-200 dark:lg:border-zinc-800 hover:bg-neutral-50 dark:hover:bg-zinc-900 transition-colors">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-zinc-400">
                Vehicle Type ({categories.length})
              </span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 bg-transparent text-sm font-medium text-[#0A0A0A] dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="All" className="text-[#0A0A0A]">
                  {t.hero.allCategories}
                </option>
                {categoryGroups.map((grp) => (
                  <optgroup key={grp} label={grp} className="text-[#0A0A0A]">
                    {categories.filter((c) => c.group === grp).map((c) => (
                      <option key={c.id} value={c.id} className="text-[#0A0A0A]">
                        {c.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </label>

            <label className="flex flex-col rounded-xl px-3.5 py-2 lg:col-span-2 lg:border-l lg:border-neutral-200 dark:lg:border-zinc-800 hover:bg-neutral-50 dark:hover:bg-zinc-900 transition-colors">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-zinc-400">
                {t.hero.modeLabel}
              </span>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="mt-1 bg-transparent text-sm font-medium text-[#0A0A0A] dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="all" className="text-[#0A0A0A]">{t.hero.anyMode}</option>
                <option value="self_drive" className="text-[#0A0A0A]">{t.hero.selfDrive}</option>
                <option value="chauffeur" className="text-[#0A0A0A]">{t.hero.chauffeur}</option>
              </select>
            </label>

            <button
              type="submit"
              className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-3.5 text-sm font-bold text-white shadow-md shadow-amber-600/25 transition-all hover:brightness-110 cursor-pointer lg:col-span-2"
            >
              <Search className="h-4 w-4" />
              {t.hero.searchBtn}
            </button>
          </motion.form>
        </div>
      </section>

      {/* 2. TRUST STRIP */}
      <section className="border-b border-neutral-200 bg-[#FAFAFA] dark:border-zinc-800 dark:bg-[#111113]">
        <div className="mx-auto grid max-w-full grid-cols-1 gap-4 px-4 py-5 sm:grid-cols-2 lg:grid-cols-4 sm:px-6 lg:px-8">
          {[
            { icon: ShieldCheck, text: t.trust.verified },
            { icon: FileCheck2, text: t.trust.compliance },
            { icon: Wallet, text: t.trust.payments },
            { icon: KeyRound, text: t.trust.handover },
          ].map(({ icon: Icon, text }, i) => (
            <div key={i} className="flex items-center gap-3 text-xs font-medium text-neutral-700 dark:text-zinc-300">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white">
                <Icon className="h-4 w-4" />
              </span>
              <span>{text}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 3. INTERACTIVE 4-STAGE SYSTEM EXPLAINER ("HOW THE SYSTEM WORKS") */}
      <section id="how-it-works" className="mx-auto max-w-full px-4 py-24 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.45 }}
          className="max-w-3xl"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500 dark:text-zinc-400">
            {t.home.systemEyebrow}
          </p>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            {t.home.systemTitle}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-zinc-400 sm:text-base">
            {t.home.systemSub}
          </p>
        </motion.div>

        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Interactive Stepper */}
          <div className="space-y-2.5 lg:col-span-5">
            {t.home.systemStages.map((st, idx) => {
              const active = activeStage === idx;
              return (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => setActiveStage(idx)}
                  className={`flex w-full items-start gap-4 rounded-2xl border p-4 text-left transition-all cursor-pointer ${active
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 bg-white text-[#0A0A0A] hover:border-neutral-400 dark:border-zinc-800 dark:bg-[#111113] dark:text-white dark:hover:border-zinc-600"
                    }`}
                >
                  <span
                    className={`font-mono text-xs font-bold pt-0.5 ${active ? "opacity-75" : "text-neutral-400 dark:text-zinc-500"
                      }`}
                  >
                    {st.step}
                  </span>
                  <div>
                    <p
                      className={`text-[11px] font-semibold uppercase tracking-wider ${active ? "opacity-75" : "text-neutral-500 dark:text-zinc-400"
                        }`}
                    >
                      {st.tag}
                    </p>
                    <p className="mt-1 font-display text-sm font-semibold leading-snug">
                      {st.title}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Live System Detail Card */}
          <div className="lg:col-span-7">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeStage}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.24 }}
                className="flex h-full flex-col justify-between rounded-3xl border border-neutral-200 bg-[#FAFAFA] p-8 dark:border-zinc-800 dark:bg-[#111113]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                      <StageIcon className="h-5 w-5" />
                    </span>
                    <span className="font-mono text-xs font-semibold uppercase tracking-widest text-neutral-400 dark:text-zinc-500">
                      STAGE {stage.step} / 04
                    </span>
                  </div>

                  <p className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500 dark:text-zinc-400">
                    {stage.tag}
                  </p>
                  <h3 className="mt-2 font-display text-2xl font-semibold tracking-[-0.02em]">
                    {stage.title}
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-zinc-400">
                    {stage.desc}
                  </p>

                  <ul className="mt-6 space-y-3 border-t border-neutral-200 pt-6 dark:border-zinc-800">
                    {stage.bullets.map((b, i) => (
                      <li key={i} className="flex items-start gap-3 text-sm font-medium">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                          <Check className="h-3 w-3" />
                        </span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 pt-5 dark:border-zinc-800">
                  <div className="flex gap-1.5">
                    {t.home.systemStages.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveStage(idx)}
                        className={`h-1.5 rounded-full transition-all cursor-pointer ${activeStage === idx
                          ? "w-8 bg-[#0A0A0A] dark:bg-white"
                          : "w-2 bg-neutral-300 dark:bg-zinc-700"
                          }`}
                        aria-label={`Stage ${idx + 1}`}
                      />
                    ))}
                  </div>
                  <Link
                    href="/auth?mode=register"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold hover:underline"
                  >
                    {t.nav.getStarted}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* 4. PROBLEMS WE SOLVE (BEFORE VS. RideFlare) */}
      <section
        id="problems"
        className="border-y border-neutral-200 bg-[#FAFAFA] py-24 dark:border-zinc-800 dark:bg-[#111113]"
      >
        <div className="mx-auto max-w-full px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500 dark:text-zinc-400">
              {t.home.problemsEyebrow}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              {t.home.problemsTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-zinc-400 sm:text-base">
              {t.home.problemsSub}
            </p>
          </div>

          <div className="mt-12 overflow-hidden rounded-3xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#09090B]">
            <div className="hidden grid-cols-12 border-b border-neutral-200 bg-neutral-50 px-6 py-3.5 text-[11px] font-semibold uppercase tracking-wider dark:border-zinc-800 dark:bg-zinc-900 md:grid">
              <span className="col-span-5 text-neutral-500 dark:text-zinc-400">
                {t.home.beforeLabel}
              </span>
              <span className="col-span-7 text-[#0A0A0A] dark:text-white">
                {t.home.afterLabel}
              </span>
            </div>

            <div className="divide-y divide-neutral-200 dark:divide-zinc-800">
              {t.home.problems.map((row, idx) => (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-30px" }}
                  transition={{ duration: 0.35, delay: idx * 0.04 }}
                  className="grid grid-cols-1 gap-4 px-6 py-5 md:grid-cols-12 md:items-center"
                >
                  <div className="flex items-start gap-3 md:col-span-5">
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-neutral-400 dark:text-zinc-500" />
                    <p className="text-sm text-neutral-500 line-through decoration-neutral-300 dark:text-zinc-400 dark:decoration-zinc-700">
                      {row.issue}
                    </p>
                  </div>
                  <div className="flex items-start gap-3 md:col-span-7">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                      <Check className="h-3 w-3" />
                    </span>
                    <p className="text-sm font-medium leading-relaxed">{row.solution}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. ATMOSPHERIC HIGHLANDS BACKGROUND — THREE MARKETS */}
      <section className="relative overflow-hidden bg-[#09090B] py-24 text-white">
        <div className="absolute inset-0">
          <img
            src="/images/bg-highlands.jpg"
            alt="Northern Tanzania misty highland track"
            className="h-full w-full object-cover object-center opacity-40 grayscale-[35%]"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#09090B]/85 via-[#09090B]/70 to-[#09090B]/92" />
        </div>

        <div className="relative mx-auto max-w-full px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
              {t.home.pillarsEyebrow}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              {t.home.pillarsTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-zinc-300 sm:text-base">
              {t.home.pillarsSub}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {t.home.pillars.map((pillar, idx) => {
              const Icon = PILLAR_ICONS[idx] || CarFront;
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-40px" }}
                  transition={{ duration: 0.42, delay: idx * 0.08 }}
                  className="rounded-2xl border border-white/15 bg-white/[0.06] p-7 backdrop-blur-md transition-colors hover:bg-white/[0.1]"
                >
                  <div className="flex items-center justify-between">
                    <span className="rounded-full border border-white/20 px-3 py-1 text-[11px] font-medium text-white/90">
                      {pillar.tag}
                    </span>
                    <Icon className="h-5 w-5 text-white/80" />
                  </div>
                  <h3 className="mt-6 font-display text-xl font-semibold">{pillar.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-zinc-300">{pillar.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. LIVE VERIFIED FLEET */}
      <section id="fleet" className="mx-auto max-w-full px-4 py-24 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-end">
          <div>
            <h2 className="font-display text-3xl font-semibold tracking-[-0.03em]">
              {t.home.fleetHeading}
            </h2>
            <p className="mt-2 max-w-xl text-sm text-neutral-600 dark:text-zinc-400">
              {t.home.fleetSub}
            </p>
          </div>

          {/* Clean Compact Single-Row Filter: Top Quick Pills + Full Category Dropdown */}
          <div className="flex flex-wrap items-center gap-2">
            {(["All", "SUV", "Safari 4x4", "Sedan", "Luxury"] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setActiveCategory(cat)}
                className={`relative rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${activeCategory === cat
                  ? "text-white"
                  : "border border-neutral-200 bg-white text-neutral-600 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-white dark:hover:text-white"
                  }`}
              >
                {activeCategory === cat && (
                  <motion.span
                    layoutId="home-cat-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] shadow-xs"
                  />
                )}
                <span className="relative z-10">
                  {cat === "All" ? t.hero.allCategories : cat}
                </span>
              </button>
            ))}

            <select
              value={activeCategory}
              onChange={(e) => setActiveCategory(e.target.value)}
              aria-label="Filter by vehicle category"
              className={`h-8 rounded-full border px-3.5 text-xs font-medium outline-none transition-colors cursor-pointer ${!["All", "SUV", "Safari 4x4", "Sedan", "Luxury"].includes(activeCategory)
                ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                : "border-neutral-200 bg-white text-neutral-700 hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-white"
                }`}
            >
              <option value="All">More Types ({categories.length})</option>
              {categoryGroups.map((grp) => (
                <optgroup key={grp} label={grp}>
                  {categories.filter((c) => c.group === grp).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>

        {loadingVehicles ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((k) => (
              <div
                key={k}
                className="h-80 animate-pulse rounded-2xl border border-neutral-200 bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-dashed border-neutral-300 bg-white py-14 text-center dark:border-zinc-800 dark:bg-[#111113]">
            <p className="font-display text-base font-semibold">
              No live verified vehicles in this category yet
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              Own a vehicle in Tanzania? Create an Owner account to list your real verified vehicle here.
            </p>
            <Link
              href="/auth?mode=register"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
            >
              List Your Vehicle <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.slice(0, 6).map((v, i) => (
              <VehicleCard key={v.id} vehicle={v} index={i} />
            ))}
          </div>
        )}

        <div className="mt-10 flex justify-center">
          <Link
            href="/explore"
            className="inline-flex items-center gap-2 rounded-full border border-neutral-300 px-6 py-3 text-sm font-medium transition-colors hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white"
          >
            {t.home.viewAll}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* 7. WHAT WE MAINTAIN 24/7 */}
      <section className="border-y border-neutral-200 bg-[#FAFAFA] py-24 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="mx-auto max-w-full px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500 dark:text-zinc-400">
              {t.home.maintainEyebrow}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              {t.home.maintainTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-zinc-400 sm:text-base">
              {t.home.maintainSub}
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {t.home.maintains.map((item, idx) => {
              const Icon = MAINTAIN_ICONS[idx] || ShieldCheck;
              return (
                <motion.div
                  key={idx}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-30px" }}
                  transition={{ duration: 0.4, delay: idx * 0.04 }}
                  className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#09090B]"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white">
                    <Icon className="h-5 w-5" />
                  </span>
                  <h3 className="mt-5 font-display text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-zinc-400">
                    {item.desc}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 8. BILLING & PRICING PLANS */}
      <section id="pricing" className="mx-auto max-w-full px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500 dark:text-zinc-400">
              {t.home.pricingEyebrow}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              {t.home.pricingTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-zinc-400 sm:text-base">
              {t.home.pricingSub}
            </p>
          </div>

          {/* Monthly / Annual Billing Switch */}
          <div className="inline-flex rounded-full border border-neutral-200 bg-neutral-100 p-1 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => setAnnualBilling(false)}
              className={`rounded-full px-4 py-2 transition-all cursor-pointer ${!annualBilling
                ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-xs"
                : "text-neutral-600 dark:text-zinc-400"
                }`}
            >
              {t.home.monthlyLabel}
            </button>
            <button
              type="button"
              onClick={() => setAnnualBilling(true)}
              className={`rounded-full px-4 py-2 transition-all cursor-pointer ${annualBilling
                ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-xs"
                : "text-neutral-600 dark:text-zinc-400"
                }`}
            >
              {t.home.annualLabel}
            </button>
          </div>
        </div>

        {/* Role Filter Pills for Live SaaS Plans */}
        {livePlans.length > 0 && (
          <div className="mt-8 flex flex-wrap gap-2">
            {(
              [
                { id: "all", label: "All Plans" },
                { id: "individual_owner", label: "Vehicle Owners" },
                { id: "fleet_owner", label: "Fleet & Business" },
                { id: "driver", label: "Pro Drivers" },
              ] as const
            ).map((rf) => (
              <button
                key={rf.id}
                type="button"
                onClick={() => setPlanRoleFilter(rf.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer ${planRoleFilter === rf.id
                  ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-xs"
                  : "border border-neutral-200 text-neutral-600 hover:border-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-400"
                  }`}
              >
                {rf.label}
              </button>
            ))}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 gap-5 md:grid-flow-col md:auto-cols-fr">
          {(livePlans.length > 0
            ? (planRoleFilter === "all"
              ? // Keep "All Plans" clean on one single row: pick up to 4 representative plans across roles
              livePlans.slice(0, 4)
              : livePlans.filter((p) => p.target_role === planRoleFilter)
            ).map((p) => ({
              id: p.id,
              badge: p.target_role.replace("_", " "),
              name: p.name,
              desc: p.description,
              monthlyTzs: p.monthly_price_tzs,
              annualTzs: p.annual_price_tzs,
              highlighted: p.code === "owner_pro" || p.code === "driver_pro",
              commission: `${p.target_role === "driver" ? liveRules.driver_service ?? 12 : liveRules.vehicle_rental ?? 8}% per confirmed booking`,
              features: Array.isArray(p.features?.highlights) ? p.features.highlights : [],
              cta: p.monthly_price_tzs === 0 ? "Start Free" : `Get ${p.name}`,
              ctaType: p.target_role === "driver" ? "driver" : "owner",
            }))
            : t.home.plans.map((pl) => ({ ...pl, annualTzs: Math.round(pl.monthlyTzs * 10) }))
          ).map((plan) => {
            const highlighted = "highlighted" in plan && Boolean(plan.highlighted);
            const effectiveTzs = annualBilling
              ? plan.annualTzs
              : plan.monthlyTzs;

            return (
              <div
                key={plan.id}
                className={`relative flex flex-col justify-between overflow-hidden rounded-2xl border p-4 sm:p-5 transition-all ${highlighted
                  ? "border-amber-500/50 bg-gradient-to-br from-[#0A0A0A] via-[#15120E] to-[#0A0A0A] text-white shadow-xl shadow-amber-900/15 dark:border-amber-400/50"
                  : "border-neutral-200 bg-white text-[#0A0A0A] dark:border-zinc-800 dark:bg-[#111113] dark:text-white"
                  }`}
              >
                {highlighted && (
                  <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
                )}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${highlighted
                        ? "text-amber-300"
                        : "text-neutral-500 dark:text-zinc-400"
                        }`}
                    >
                      {plan.badge}
                    </span>
                    {highlighted && (
                      <span className="rounded-full bg-gradient-to-r from-[#E84D25] to-[#F59E0B] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-white">
                        {t.home.mostPopular}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-1.5 font-display text-lg font-bold">{plan.name}</h3>
                  <p
                    className={`mt-1 line-clamp-2 text-[11px] leading-relaxed ${highlighted
                      ? "text-zinc-300"
                      : "text-neutral-600 dark:text-zinc-400"
                      }`}
                  >
                    {plan.desc}
                  </p>

                  <div className="mt-3.5 flex items-baseline gap-1">
                    <span className="font-display text-2xl font-bold tracking-[-0.03em] tabular-nums">
                      {effectiveTzs === 0 ? "Free" : formatPrice(effectiveTzs)}
                    </span>
                    {effectiveTzs > 0 && (
                      <span
                        className={`text-[11px] ${highlighted
                          ? "text-zinc-400"
                          : "text-neutral-500 dark:text-zinc-400"
                          }`}
                      >
                        {annualBilling ? "/year" : t.home.perMonth}
                      </span>
                    )}
                  </div>

                  <p
                    className={`mt-1.5 inline-block rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${highlighted
                      ? "bg-white/10 text-amber-200"
                      : "bg-neutral-100 text-[#0A0A0A] dark:bg-zinc-900 dark:text-zinc-200"
                      }`}
                  >
                    {t.home.commissionNote} {plan.commission}
                  </p>

                  <ul
                    className={`mt-3.5 space-y-1.5 border-t pt-3.5 text-xs ${highlighted
                      ? "border-white/15"
                      : "border-neutral-200 dark:border-zinc-800"
                      }`}
                  >
                    {plan.features.map((feat, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${highlighted ? "text-[#F59E0B]" : "text-[#D97706]"}`}
                        />
                        <span
                          className={
                            highlighted
                              ? "text-zinc-200"
                              : "text-neutral-700 dark:text-zinc-300"
                          }
                        >
                          {feat}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  href={plan.ctaType === "contact" ? "/#contact" : "/auth?mode=register"}
                  className={`mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition-all ${highlighted
                    ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-sm shadow-amber-700/25 hover:brightness-110"
                    : "bg-[#0A0A0A] text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
                    }`}
                >
                  {plan.ctaType === "contact" ? t.home.contactSales : t.home.choosePlan}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* 8.5 LEADERSHIP TEAM — Compact Executive Card Layout */}
      <section
        id="team"
        className="relative overflow-hidden border-t border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#09090B]"
      >
        {/* Compact Top RideFlare Obsidian Header Band */}
        <div className="bg-[#0A0A0A] px-4 py-7 text-white dark:bg-[#111113] sm:px-6 lg:px-10">
          <div className="mx-auto max-w-5xl">
            <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-amber-400">
              Executive Leadership
            </p>
            <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.02em] sm:text-2xl">
              Our experienced management team
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-zinc-300">
              Meet the executives leading RideFlare&apos;s vehicle marketplace, technology architecture, partnerships, and nationwide operations across Tanzania.
            </p>
          </div>
        </div>

        {/* Compact Cards Row */}
        <div className="mx-auto max-w-5xl px-4 pb-10 pt-12 sm:px-6 lg:px-8">
          <div
            className="relative"
            onMouseEnter={() => setTeamPaused(true)}
            onMouseLeave={() => setTeamPaused(false)}
          >
            {/* Left / Right Floating Navigation Arrows */}
            <button
              type="button"
              onClick={() =>
                setTeamIndex((prev) => (prev - 1 + ROVANTA_TEAM.length) % ROVANTA_TEAM.length)
              }
              aria-label="Previous executive"
              className="absolute -left-4 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#0A0A0A] text-white shadow-md transition-transform hover:scale-105 dark:bg-white dark:text-[#0A0A0A] cursor-pointer md:flex"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setTeamIndex((prev) => (prev + 1) % ROVANTA_TEAM.length)}
              aria-label="Next executive"
              className="absolute -right-4 top-1/2 z-20 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-[#0A0A0A] text-white shadow-md transition-transform hover:scale-105 dark:bg-white dark:text-[#0A0A0A] cursor-pointer md:flex"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <div className="overflow-visible">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div
                  key={teamIndex}
                  initial={{ opacity: 0, x: 40 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -40 }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="grid grid-cols-1 gap-x-5 gap-y-14 sm:grid-cols-3"
                >
                  {[0, 1, 2].map((offset) => {
                    const member = ROVANTA_TEAM[(teamIndex + offset) % ROVANTA_TEAM.length];
                    const initials = member.name
                      .split(" ")
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((p) => p[0]?.toUpperCase() || "")
                      .join("");
                    return (
                      <article
                        key={`${member.name}-${offset}`}
                        className="group relative flex flex-col rounded-2xl border border-neutral-200 border-b-[3px] border-t-[2px] border-b-[#0A0A0A] border-t-[#D97706] bg-white pt-12 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-md dark:border-zinc-800 dark:border-b-white dark:border-t-[#F59E0B] dark:bg-[#111113]"
                      >
                        {/* Compact Floating Circular Portrait Overlapping Top Edge */}
                        <div className="absolute -top-10 left-1/2 h-20 w-20 -translate-x-1/2 overflow-hidden rounded-full border-[3px] border-white bg-neutral-100 shadow-md dark:border-[#111113] dark:bg-zinc-900">
                          {member.photo ? (
                            <img
                              src={member.photo}
                              alt={member.name}
                              loading="lazy"
                              className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0A0A0A] to-zinc-800 font-display text-lg font-bold text-white">
                              {initials}
                            </div>
                          )}
                        </div>

                        {/* Edge-to-Edge RideFlare Obsidian Name Ribbon Bar */}
                        <div className="bg-[#0A0A0A] px-3 py-1.5 text-center text-white dark:bg-white dark:text-[#0A0A0A]">
                          <h3 className="truncate font-display text-xs font-bold tracking-tight">
                            {member.name}
                          </h3>
                        </div>

                        {/* Role Subtitle */}
                        <p className="mt-2 px-3 text-center text-xs font-bold text-neutral-700 dark:text-zinc-200">
                          {member.role}
                        </p>

                        {/* Compact Bio & Contact Details */}
                        <div className="mt-2 flex flex-1 flex-col justify-between px-4 pb-4">
                          <p className="line-clamp-2 text-[11px] leading-relaxed text-neutral-600 dark:text-zinc-400">
                            {member.bio}
                          </p>

                          <div className="mt-3 space-y-1.5 border-t border-neutral-100 pt-2.5 text-[11px] dark:border-zinc-800">
                            <a
                              href={member.telHref}
                              className="flex items-center gap-1.5 text-neutral-700 transition-colors hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:text-white"
                            >
                              <Phone className="h-3 w-3 shrink-0 text-[#D97706]" />
                              <span className="font-medium">{member.phone}</span>
                            </a>
                            {member.email && (
                              <a
                                href={`mailto:${member.email}`}
                                className="flex items-center gap-1.5 text-neutral-700 transition-colors hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:text-white"
                              >
                                <Mail className="h-3 w-3 shrink-0 text-[#D97706]" />
                                <span className="truncate font-medium">{member.email}</span>
                              </a>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Minimal Progress Indicators + Mobile Arrows */}
            <div className="mt-5 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setTeamIndex((prev) => (prev - 1 + ROVANTA_TEAM.length) % ROVANTA_TEAM.length)
                }
                aria-label="Previous executive"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A] md:hidden cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <div className="flex items-center gap-1.5">
                {ROVANTA_TEAM.map((m, idx) => (
                  <button
                    key={m.name}
                    type="button"
                    onClick={() => setTeamIndex(idx)}
                    aria-label={`Show ${m.name}`}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${teamIndex === idx
                      ? "w-7 bg-[#0A0A0A] dark:bg-white"
                      : "w-1.5 bg-neutral-300 hover:bg-neutral-500 dark:bg-zinc-700"
                      }`}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTeamIndex((prev) => (prev + 1) % ROVANTA_TEAM.length)}
                aria-label="Next executive"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A] md:hidden cursor-pointer"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 8.7 VERIFIED BY RideFlare & FIRST-BOOKING PROTECTION */}
      <section className="border-t border-neutral-200 bg-white py-14 dark:border-zinc-800 dark:bg-[#09090B]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-3xl border border-neutral-200 bg-[#FAFAFA] p-6 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-7 sm:p-7">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-500 dark:text-zinc-400">
                Verified by RideFlare Standard
              </p>
              <h2 className="mt-1.5 font-display text-xl font-bold tracking-tight sm:text-2xl">
                Exactly what our compliance team checks manually
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                Uploading a document never auto-verifies an account. Every badge on RideFlare represents a real manual compliance check under Tanzania&apos;s Personal Data Protection Act, 2022.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
                {[
                  { title: "NIDA Identity Check", desc: "Official 20-digit Tanzania NIDA format & ID card review." },
                  { title: "Driving Licence Check", desc: "Licence classes (A–E), photo authenticity & expiry tracking." },
                  { title: "Commercial Insurance", desc: "Active hire-and-reward cover checked before listing approval." },
                  { title: "LATRA Compliance", desc: "Commercial operating permit review with automatic expiry pause." },
                ].map((b) => (
                  <div key={b.title} className="rounded-2xl border border-neutral-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-950">
                    <p className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-white">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      {b.title}
                    </p>
                    <p className="mt-1 text-[11px] text-neutral-500 dark:text-zinc-400">{b.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-amber-500/30 bg-gradient-to-br from-[#0A0A0A] via-[#16120D] to-[#0A0A0A] p-6 text-white lg:col-span-5 sm:p-7">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  <ShieldCheck className="h-3.5 w-3.5" /> First-Booking Protection
                </span>
                <h3 className="mt-3 font-display text-xl font-bold tracking-tight">
                  Our Booking Safety Promise
                </h3>
                <p className="mt-2.5 text-xs leading-relaxed text-zinc-300">
                  If a verified owner cancels your confirmed booking unexpectedly, RideFlare actively helps match you with a comparable verified vehicle at no extra platform fee — or supports your direct refund dispute with full signed agreement and receipt audit trails.
                </p>
              </div>
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
                <Link
                  href="/legal/protection"
                  className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white shadow-sm shadow-amber-700/25 hover:brightness-110"
                >
                  What if something goes wrong? <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  href="/legal"
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  Terms &amp; PDPA Privacy
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 8.8 INTERACTIVE OWNER EARNINGS CALCULATOR */}
      <OwnerEarningsCalculator />

      {/* 9. FAQ ACCORDION (All answers always in HTML DOM for SEO & screen readers) */}
      <section
        id="faq"
        className="border-t border-neutral-200 bg-[#FAFAFA] py-20 dark:border-zinc-800 dark:bg-[#111113]"
      >
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-neutral-500 dark:text-zinc-400">
              {t.home.faqEyebrow}
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.03em]">
              {t.home.faqTitle}
            </h2>
            <p className="mt-2 text-sm text-neutral-600 dark:text-zinc-400">{t.home.faqSub}</p>
          </div>

          <div className="mt-10 divide-y divide-neutral-200 overflow-hidden rounded-3xl border border-neutral-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-[#09090B]">
            {t.home.faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left transition-colors hover:bg-neutral-50 dark:hover:bg-zinc-900 cursor-pointer"
                  >
                    <span className="font-display text-sm font-semibold sm:text-base">
                      {faq.q}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-neutral-500 transition-transform duration-300 ${isOpen ? "rotate-180 text-[#0A0A0A] dark:text-white" : ""
                        }`}
                    />
                  </button>
                  <div
                    className={`grid transition-all duration-200 ease-out ${
                      isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="px-6 pb-5 text-sm leading-relaxed text-neutral-600 dark:text-zinc-400">
                        {faq.a}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9.5 DOWNLOAD RideFlare MOBILE APP (iOS & ANDROID) */}
      <MobileAppDownloadSection />

      {/* 10. GET IN TOUCH WITH DAR ES SALAAM COASTAL BACKGROUND */}
      <section
        id="contact"
        className="relative overflow-hidden border-t border-neutral-200 bg-[#09090B] py-24 text-white dark:border-zinc-800"
      >
        <div className="absolute inset-0">
          <img
            src="/images/bg-dar-coast.jpg"
            alt="Dar es Salaam coastal road at dusk"
            className="h-full w-full object-cover object-center opacity-40 grayscale-[35%]"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[#09090B]/95 via-[#17110B]/88 to-[#09090B]/94" />
        </div>

        <div className="relative mx-auto grid max-w-full grid-cols-1 gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
              {t.home.contactEyebrow}
            </p>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
              {t.home.contactTitle}
            </h2>
            <p className="mt-4 max-w-lg text-sm leading-relaxed text-zinc-300 sm:text-base">
              {t.home.contactSub}
            </p>

            <div className="mt-8 space-y-4 text-sm">
              {[
                { icon: MapPin, title: t.home.contactDar, sub: t.home.contactDarAddr, href: undefined },
                { icon: MapPin, title: t.home.contactArusha, sub: t.home.contactArushaAddr, href: undefined },
                {
                  icon: Phone,
                  title: "+255 628 726 374 · WhatsApp & Voice",
                  sub: t.home.contactHours,
                  href: "https://wa.me/255628726374",
                },
                {
                  icon: Mail,
                  title: "support@rideflare.com",
                  sub: t.home.contactDirect,
                  href: "mailto:support@rideflare.com",
                },
              ].map((item, idx) => (
                <div key={idx} className="flex items-start gap-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white">
                    <item.icon className="h-4 w-4" />
                  </span>
                  <div>
                    {item.href ? (
                      <a
                        href={item.href}
                        target={item.href.startsWith("http") ? "_blank" : undefined}
                        rel={item.href.startsWith("http") ? "noopener noreferrer" : undefined}
                        className="font-semibold text-white underline-offset-4 hover:underline"
                      >
                        {item.title}
                      </a>
                    ) : (
                      <p className="font-semibold text-white">{item.title}</p>
                    )}
                    <p className="text-xs text-zinc-400">{item.sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-br from-white via-[#FFFDF9] to-neutral-50 p-6 text-[#0A0A0A] shadow-2xl dark:border-amber-500/20 dark:from-[#111113] dark:via-[#15120E] dark:to-[#111113] dark:text-white sm:p-8">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
              {contactSent ? (
                <div className="py-12 text-center">
                  <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                    <CheckCircle2 className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 font-display text-xl font-semibold">
                    {t.home.formSentTitle}
                  </h3>
                  <p className="mt-2 text-sm text-neutral-600 dark:text-zinc-400">
                    {t.home.formSentDesc}
                  </p>
                  <button
                    onClick={() => setContactSent(false)}
                    className="mt-6 rounded-full border border-neutral-300 px-5 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    Send another message
                  </button>
                </div>
              ) : (
                <form onSubmit={handleContactSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="text-xs font-medium text-neutral-600 dark:text-zinc-400">
                      {t.home.formName}
                      <input
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                      />
                    </label>
                    <label className="text-xs font-medium text-neutral-600 dark:text-zinc-400">
                      {t.home.formEmail}
                      <input
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                      />
                    </label>
                  </div>

                  <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                    {t.home.formTopic}
                    <select
                      value={contactTopic}
                      onChange={(e) => setContactTopic(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    >
                      <option value="fleet">{t.home.topicFleet}</option>
                      <option value="corporate">{t.home.topicCorporate}</option>
                      <option value="renter">{t.home.topicRenter}</option>
                      <option value="partner">{t.home.topicPartner}</option>
                    </select>
                  </label>

                  <label className="block text-xs font-medium text-neutral-600 dark:text-zinc-400">
                    {t.home.formMessage}
                    <textarea
                      required
                      rows={4}
                      value={contactMsg}
                      onChange={(e) => setContactMsg(e.target.value)}
                      placeholder={t.home.formMessagePh}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] placeholder:text-neutral-400 focus:border-[#0A0A0A] focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white"
                    />
                  </label>

                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3.5 text-sm font-bold text-white shadow-md shadow-amber-700/25 transition-all hover:brightness-110 cursor-pointer"
                  >
                    <Send className="h-4 w-4" />
                    {t.home.formSend}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
