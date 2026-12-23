"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calendar,
  Car,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  FileSignature,
  Fuel,
  Globe,
  Layers,
  Loader2,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Navigation,
  Package,
  Phone,
  Search,
  Settings2,
  ShieldCheck,
  Ship,
  Smartphone,
  Sparkles,
  Star,
  Truck,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import {
  apiFetch,
  Booking,
  BusinessProfile,
  resolveMediaUrl,
  Vehicle,
  VehicleAvailabilityResponse,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import {
  PRICING_MODE_OPTIONS,
  TANZANIA_REGIONS,
  vehicleAllowsRegion,
  type PricingModeId,
} from "@/lib/vehicleOptions";
import {
  B2B_SERVICE_CATALOG,
  CARGO_LOAD_PRESETS,
  type B2BServiceId,
} from "@/lib/b2bServices";
import type { WebsiteConfig } from "@/components/owner/WebsiteBuilderTab";

function addDaysISO(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().split("T")[0];
}

export default function WhiteLabelStorefrontPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = String(params?.slug || "");
  const isEmbed = searchParams.get("embed") === "true";

  const { user, token } = useAuth();
  const { formatPrice } = useCurrency();

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [drivers, setDrivers] = useState<
    Array<{
      id: string;
      display_name: string;
      profile_photo_url?: string | null;
      city: string;
      years_experience: number;
      languages: string[];
      hourly_rate_tzs: number;
      daily_rate_tzs: number;
      rating_avg: number;
      completed_trips: number;
    }>
  >([]);
  const [searchQ, setSearchQ] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  // Interactive Route & Destination Finder state
  const [selectedService, setSelectedService] = useState<"all" | B2BServiceId>("all");
  const [routeOrigin, setRouteOrigin] = useState("");
  const [routeDestination, setRouteDestination] = useState("All");
  const [routeLoadPreset, setRouteLoadPreset] = useState("");
  const [routeNeedHelpers, setRouteNeedHelpers] = useState(false);

  // White-label booking drawer state
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [availability, setAvailability] = useState<VehicleAvailabilityResponse | null>(null);
  const [startDate, setStartDate] = useState(addDaysISO(1));
  const [endDate, setEndDate] = useState(addDaysISO(3));
  const [pricingMode, setPricingMode] = useState<PricingModeId>("daily");
  const [estimatedHours, setEstimatedHours] = useState(3);
  const [estimatedKm, setEstimatedKm] = useState(25);
  const [rentalMode, setRentalMode] = useState<"self_drive" | "chauffeur">("self_drive");
  const [cargoPickup, setCargoPickup] = useState("");
  const [cargoDest, setCargoDest] = useState("");
  const [cargoLoadDesc, setCargoLoadDesc] = useState("");
  const [needHelpers, setNeedHelpers] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    setNotFound(false);
    apiFetch<{
      business: BusinessProfile;
      vehicles: Vehicle[];
      drivers?: Array<{
        id: string;
        display_name: string;
        profile_photo_url?: string | null;
        city: string;
        years_experience: number;
        languages: string[];
        hourly_rate_tzs: number;
        daily_rate_tzs: number;
        rating_avg: number;
        completed_trips: number;
      }>;
    }>(`/api/businesses/public/${encodeURIComponent(slug)}/storefront`)
      .then((res) => {
        setBusiness(res.business);
        setVehicles(res.vehicles || []);
        setDrivers(res.drivers || []);
      })
      .catch(() => {
        setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const openBookingModal = (v: Vehicle) => {
    setSelectedVehicle(v);
    setCreatedBooking(null);
    setBookError(null);
    setAvailability(null);
    const modes = v.pricing_modes?.length ? v.pricing_modes : ["daily"];
    if (selectedService === "cargo_moving" && modes.includes("per_km")) {
      setPricingMode("per_km");
    } else {
      setPricingMode((modes[0] as PricingModeId) || "daily");
    }
    setEstimatedHours(v.min_hours || 3);
    setRentalMode(v.rental_mode === "chauffeur" ? "chauffeur" : "self_drive");
    if (routeOrigin.trim()) setCargoPickup(routeOrigin.trim());
    if (routeDestination && routeDestination !== "All") setCargoDest(routeDestination);
    if (routeLoadPreset.trim()) setCargoLoadDesc(routeLoadPreset.trim());
    if (routeNeedHelpers) setNeedHelpers(true);
    apiFetch<VehicleAvailabilityResponse>(`/api/vehicles/${v.id}/availability`)
      .then(setAvailability)
      .catch(() => {});
  };

  const days = useMemo(() => {
    const s = new Date(startDate).getTime();
    const e = new Date(endDate).getTime();
    const diff = Math.round((e - s) / 86400000);
    return diff > 0 ? diff : 1;
  }, [startDate, endDate]);

  const estimatedTotal = useMemo(() => {
    if (!selectedVehicle) return 0;
    let base = days * selectedVehicle.daily_rate_tzs;
    if (pricingMode === "hourly" && selectedVehicle.hourly_rate_tzs) {
      base = Math.max(selectedVehicle.min_hours || 1, estimatedHours) * selectedVehicle.hourly_rate_tzs;
    } else if (pricingMode === "per_km" && selectedVehicle.per_km_rate_tzs) {
      base =
        (selectedVehicle.base_trip_fee_tzs || 0) +
        Math.max(1, estimatedKm) * selectedVehicle.per_km_rate_tzs;
    }
    const chauffeur =
      rentalMode === "chauffeur" && selectedVehicle.rental_mode !== "chauffeur"
        ? days * selectedVehicle.chauffeur_daily_tzs
        : 0;
    return base + chauffeur + selectedVehicle.deposit_tzs;
  }, [selectedVehicle, days, pricingMode, estimatedHours, estimatedKm, rentalMode]);

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedVehicle) return;
    if (!user || !token) {
      router.push(`/b/${slug}/auth`);
      return;
    }
    setSubmitting(true);
    setBookError(null);
    const cargoSummary =
      pricingMode === "per_km" || cargoLoadDesc.trim()
        ? [
            cargoPickup.trim() ? `Pickup: ${cargoPickup.trim()}` : "",
            cargoDest.trim() ? `Destination: ${cargoDest.trim()}` : "",
            cargoLoadDesc.trim() ? `Load: ${cargoLoadDesc.trim()}` : "",
            needHelpers ? "Loading helpers requested" : "",
          ]
            .filter(Boolean)
            .join(" | ")
        : "";
    const combinedNotes = [cargoSummary, notes.trim()].filter(Boolean).join(" — ") || null;
    try {
      const booking = await apiFetch<Booking>(
        "/api/bookings",
        {
          method: "POST",
          body: JSON.stringify({
            vehicle_id: selectedVehicle.id,
            start_date: startDate,
            end_date: endDate,
            pickup_city: selectedVehicle.city,
            dropoff_city: selectedVehicle.city,
            rental_mode: rentalMode,
            pricing_mode: pricingMode,
            estimated_hours:
              pricingMode === "hourly"
                ? Math.max(selectedVehicle.min_hours || 1, estimatedHours)
                : undefined,
            estimated_km: pricingMode === "per_km" ? Math.max(1, estimatedKm) : undefined,
            channel: "white_label",
            intended_zone: selectedVehicle.operating_zone,
            payment_method: "MOBILE_MONEY",
            notes: combinedNotes,
          }),
        },
        token
      );
      setCreatedBooking(booking);
    } catch (err) {
      setBookError(err instanceof Error ? err.message : "Could not submit reservation");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F8FAFC] text-xs text-neutral-500 dark:bg-[#06080F] dark:text-zinc-400">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        <span className="font-medium tracking-wide">Loading Branded Storefront…</span>
      </div>
    );
  }

  if (notFound || !business) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] p-6 text-center dark:bg-[#06080F]">
        <div className="max-w-md rounded-3xl border border-neutral-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-[#0E1117]">
          <Building2 className="mx-auto h-10 w-10 text-neutral-400" />
          <h1 className="mt-4 font-display text-2xl font-bold">Business Storefront Not Found</h1>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500 dark:text-zinc-400">
            The storefront <code className="rounded bg-neutral-100 px-1.5 py-0.5 font-mono dark:bg-zinc-800">/b/{slug}</code> does not exist or is currently inactive.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
          >
            Back to MyRydeLink <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const cfg = (business.website_config || {}) as Partial<WebsiteConfig>;
  const template = cfg.template || "executive";
  const primary = cfg.primaryColor || "#001B44";
  const accent = cfg.accentColor || "#007BFF";
  const heroTitle = cfg.heroTitle || `Book Directly with ${business.name}`;
  const heroSubtitle =
    cfg.heroSubtitle ||
    `Verified fleet, transparent pricing, and instant digital agreements in ${business.city} and across Tanzania.`;
  const logoSrc = resolveMediaUrl(cfg.logoUrl || business.logo_url);
  const heroImg = resolveMediaUrl(cfg.heroImageUrl);
  const whatsappClean = (business.whatsapp_number || business.contact_phone || "").replace(/\D/g, "");
  const showLoginButton = cfg.showLoginButton !== false;
  const loginLabel = cfg.loginButtonLabel || "Sign In";
  const showRegisterButton = cfg.showRegisterButton !== false;
  const registerLabel = cfg.registerButtonLabel || "Create Account";
  const showWhatsAppButton = cfg.showWhatsAppButton !== false;
  const whatsappLabel = cfg.whatsappButtonLabel || "WhatsApp";
  const heroPrimaryCtaLabel = cfg.heroPrimaryCtaLabel || `Explore Fleet (${vehicles.length})`;
  const bookButtonLabel = cfg.bookButtonLabel || "Reserve Now";
  const customButtons = cfg.customButtons || [];
  const showRouteFinder = cfg.showRouteFinder !== false;
  const enabledServiceIds: B2BServiceId[] =
    cfg.businessServices && cfg.businessServices.length > 0
      ? cfg.businessServices
      : (["cars"] as B2BServiceId[]);
  const enabledServices = B2B_SERVICE_CATALOG.filter((s) => enabledServiceIds.includes(s.id));
  const featuredVehicleTypes = cfg.featuredVehicleTypes || [];
  const operatingRegions =
    business.operating_locations && business.operating_locations.length > 0
      ? business.operating_locations
      : [business.city];

  const templateBadgeLabel =
    template === "safari"
      ? `Expedition & Safari Fleet · ${business.city}`
      : template === "fleet"
      ? `Commercial Dispatch & Mobility · ${business.city}`
      : `Executive Mobility Partner · ${business.city}`;

  const serviceIconFor = (id: B2BServiceId) => {
    if (id === "cargo_moving") return Truck;
    if (id === "boats") return Ship;
    if (id === "drivers") return UserCheck;
    if (id === "transfers_shuttle") return Compass;
    return Car;
  };

  const resolveButtonHref = (target: string, customUrl?: string): string => {
    if (target === "login") return `/b/${slug}/auth`;
    if (target === "register") return `/b/${slug}/auth?mode=register`;
    if (target === "fleet") return "#fleet";
    if (target === "drivers") return "#drivers";
    if (target === "whatsapp" && whatsappClean) return `https://wa.me/${whatsappClean}`;
    if (target === "custom_url" && customUrl) return customUrl;
    return "#fleet";
  };

  const categories = ["All", ...Array.from(new Set(vehicles.map((v) => v.category).filter(Boolean)))];
  const filteredVehicles = vehicles.filter((v) => {
    if (categoryFilter !== "All" && v.category !== categoryFilter) return false;
    if (routeDestination && routeDestination !== "All" && !vehicleAllowsRegion(v, routeDestination)) {
      return false;
    }
    if (selectedService !== "all" && selectedService !== "drivers") {
      const svcDef = B2B_SERVICE_CATALOG.find((s) => s.id === selectedService);
      if (svcDef) {
        const catLower = (v.category || "").toLowerCase();
        const titleLower = `${v.title} ${v.make} ${v.model}`.toLowerCase();
        const useCases = (v.use_cases || []).map((u) => u.toLowerCase());
        const matchesCat = svcDef.matchCategories.some(
          (mc) => catLower.includes(mc.toLowerCase()) || titleLower.includes(mc.toLowerCase())
        );
        const matchesUse = svcDef.matchUseCases.some((mu) => useCases.includes(mu.toLowerCase()));
        const matchesCargoMode =
          selectedService === "cargo_moving" &&
          ((v.pricing_modes || []).includes("per_km") || (v.per_km_rate_tzs || 0) > 0);
        if (!matchesCat && !matchesUse && !matchesCargoMode) return false;
      }
    }
    if (searchQ.trim()) {
      const hay = `${v.title} ${v.make} ${v.model} ${v.city} ${v.category}`.toLowerCase();
      if (!hay.includes(searchQ.trim().toLowerCase())) return false;
    }
    return true;
  });

  const hasActiveRouteFilter =
    selectedService !== "all" ||
    routeDestination !== "All" ||
    routeOrigin.trim().length > 0 ||
    routeLoadPreset.trim().length > 0;

  const clearRouteFilters = () => {
    setSelectedService("all");
    setRouteOrigin("");
    setRouteDestination("All");
    setRouteLoadPreset("");
    setRouteNeedHelpers(false);
    setCategoryFilter("All");
    setSearchQ("");
  };

  const handleRouteSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = selectedService === "drivers" && drivers.length > 0 ? "drivers" : "fleet";
    const el = document.getElementById(targetId);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const defaultStats =
    Array.isArray(cfg.stats) && cfg.stats.length > 0
      ? cfg.stats
      : [
          { value: `${vehicles.length || "100%"}`, label: vehicles.length ? "Active Fleet Units" : "Verified Inventory" },
          { value: `${operatingRegions.length}`, label: operatingRegions.length === 1 ? "Primary Hub" : "Regions Covered" },
          { value: "SHA-256", label: "Digital Contracts" },
          { value: "24/7", label: "Direct Dispatch" },
        ];

  const spotlightVehicle = vehicles[0] || null;

  return (
    <div
      className={`min-h-screen overflow-x-hidden pb-20 sm:pb-0 ${
        template === "safari"
          ? "bg-[#FAF8F5] text-[#141210] dark:bg-[#0B0A09] dark:text-[#FAF8F5]"
          : "bg-[#F6F8FB] text-[#0B1220] dark:bg-[#07090F] dark:text-[#F8FAFC]"
      }`}
    >
      {/* Top Announcement Ribbon */}
      {!isEmbed && cfg.announcementText && (
        <div
          className="px-4 py-2 text-center text-[11px] font-semibold tracking-wide text-white sm:text-xs"
          style={{ background: `linear-gradient(90deg, ${primary} 0%, ${accent} 100%)` }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>{cfg.announcementText}</span>
          </span>
        </div>
      )}

      {/* Responsive Glass Navigation Header */}
      {!isEmbed && (
        <header className="sticky top-0 z-40 border-b border-neutral-200/70 bg-white/90 backdrop-blur-xl dark:border-white/10 dark:bg-[#080B12]/90">
          <div className="mx-auto flex h-16 w-full max-w-full items-center justify-between gap-3 px-4 sm:h-[68px] sm:px-8 lg:px-12 2xl:px-16">
            {/* Brand Identity */}
            <a href="#" className="flex min-w-0 items-center gap-3">
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt={business.name}
                  className="h-10 w-10 shrink-0 rounded-2xl bg-white object-contain p-1 shadow-xs ring-1 ring-neutral-200/80 dark:ring-white/15"
                />
              ) : (
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl font-display text-sm font-bold text-white shadow-sm"
                  style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                >
                  {business.name.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold tracking-tight sm:text-base">
                  {business.name}
                </p>
                <p className="flex items-center gap-1 truncate text-[10px] font-medium text-neutral-500 dark:text-zinc-400">
                  <MapPin className="h-2.5 w-2.5 shrink-0" style={{ color: accent }} />
                  <span className="truncate">{business.city}, Tanzania</span>
                </p>
              </div>
            </a>

            {/* Center Anchor Links (Desktop) */}
            <nav className="hidden items-center gap-1 lg:flex">
              {enabledServices.length > 0 && (
                <a
                  href="#services"
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  Services
                </a>
              )}
              <a
                href="#fleet"
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                Fleet ({vehicles.length})
              </a>
              {drivers.length > 0 && (
                <a
                  href="#drivers"
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  Chauffeurs ({drivers.length})
                </a>
              )}
              <a
                href="#about-contact"
                className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
              >
                About &amp; Contact
              </a>
              {customButtons.slice(0, 2).map((btn, idx) => (
                <Link
                  key={`hdr-${btn.label}-${idx}`}
                  href={resolveButtonHref(btn.target, btn.url)}
                  className="rounded-full px-3.5 py-1.5 text-xs font-semibold text-neutral-600 transition-colors hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-300 dark:hover:bg-white/10 dark:hover:text-white"
                >
                  {btn.label}
                </Link>
              ))}
            </nav>

            {/* Right Desktop CTAs */}
            <div className="hidden items-center gap-2 md:flex">
              {showWhatsAppButton && whatsappClean && (
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:text-emerald-300"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> {whatsappLabel}
                </a>
              )}
              {user && (!business.owner_user_id || user.id !== business.owner_user_id) ? (
                <Link
                  href={`/b/${slug}/portal`}
                  className="inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white shadow-sm transition-transform hover:scale-[1.02]"
                  style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                >
                  Customer Portal <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              ) : (
                <>
                  {showLoginButton && (
                    <Link
                      href={`/b/${slug}/auth`}
                      className="rounded-full border border-neutral-300/90 px-4 py-2 text-xs font-semibold transition-colors hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white"
                    >
                      {loginLabel}
                    </Link>
                  )}
                  {showRegisterButton && (
                    <Link
                      href={`/b/${slug}/auth?mode=register`}
                      className="rounded-full px-4 py-2 text-xs font-bold text-white shadow-sm transition-transform hover:scale-[1.02]"
                      style={{ backgroundColor: accent }}
                    >
                      {registerLabel}
                    </Link>
                  )}
                </>
              )}
            </div>

            {/* Mobile Quick WhatsApp + Menu Trigger */}
            <div className="flex shrink-0 items-center gap-2 md:hidden">
              {showWhatsAppButton && whatsappClean && (
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noreferrer"
                  aria-label="WhatsApp"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                >
                  <MessageCircle className="h-4 w-4" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setMobileNavOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
                aria-expanded={mobileNavOpen}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white cursor-pointer"
              >
                {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Mobile Responsive Dropdown Drawer */}
          <AnimatePresence>
            {mobileNavOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.22 }}
                className="overflow-hidden border-t border-neutral-200/80 bg-white dark:border-zinc-800 dark:bg-[#0B0F18] md:hidden"
              >
                <div className="space-y-3 px-4 py-4">
                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href="#fleet"
                      onClick={() => setMobileNavOpen(false)}
                      className="flex items-center justify-between rounded-2xl bg-neutral-100/90 px-3.5 py-2.5 text-xs font-bold dark:bg-zinc-900"
                    >
                      <span>Fleet</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] dark:bg-zinc-800">
                        {vehicles.length}
                      </span>
                    </a>
                    {enabledServices.length > 0 && (
                      <a
                        href="#services"
                        onClick={() => setMobileNavOpen(false)}
                        className="flex items-center justify-between rounded-2xl bg-neutral-100/90 px-3.5 py-2.5 text-xs font-bold dark:bg-zinc-900"
                      >
                        <span>Services</span>
                        <ArrowUpRight className="h-3.5 w-3.5 opacity-60" />
                      </a>
                    )}
                    {drivers.length > 0 && (
                      <a
                        href="#drivers"
                        onClick={() => setMobileNavOpen(false)}
                        className="flex items-center justify-between rounded-2xl bg-neutral-100/90 px-3.5 py-2.5 text-xs font-bold dark:bg-zinc-900"
                      >
                        <span>Drivers</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] dark:bg-zinc-800">
                          {drivers.length}
                        </span>
                      </a>
                    )}
                    <a
                      href="#about-contact"
                      onClick={() => setMobileNavOpen(false)}
                      className="flex items-center justify-between rounded-2xl bg-neutral-100/90 px-3.5 py-2.5 text-xs font-bold dark:bg-zinc-900"
                    >
                      <span>Contact</span>
                      <Phone className="h-3.5 w-3.5 opacity-60" />
                    </a>
                  </div>

                  {customButtons.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {customButtons.map((btn, idx) => (
                        <Link
                          key={`mob-${btn.label}-${idx}`}
                          href={resolveButtonHref(btn.target, btn.url)}
                          onClick={() => setMobileNavOpen(false)}
                          className="rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold dark:border-zinc-800"
                        >
                          {btn.label}
                        </Link>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2 border-t border-neutral-100 pt-3 dark:border-zinc-800 sm:grid-cols-2">
                    {user && (!business.owner_user_id || user.id !== business.owner_user_id) ? (
                      <Link
                        href={`/b/${slug}/portal`}
                        onClick={() => setMobileNavOpen(false)}
                        className="flex items-center justify-center gap-1.5 rounded-2xl py-3 text-xs font-bold text-white"
                        style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                      >
                        Open Customer Portal <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        {showLoginButton && (
                          <Link
                            href={`/b/${slug}/auth`}
                            onClick={() => setMobileNavOpen(false)}
                            className="flex items-center justify-center rounded-2xl border border-neutral-300 py-2.5 text-xs font-bold dark:border-zinc-700"
                          >
                            {loginLabel}
                          </Link>
                        )}
                        {showRegisterButton && (
                          <Link
                            href={`/b/${slug}/auth?mode=register`}
                            onClick={() => setMobileNavOpen(false)}
                            className="flex items-center justify-center rounded-2xl py-2.5 text-xs font-bold text-white"
                            style={{ backgroundColor: accent }}
                          >
                            {registerLabel}
                          </Link>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      )}

      {/* Architectural Asymmetric Hero + Integrated Trip & Route Console */}
      {!isEmbed && (
        <section
          className="relative overflow-hidden text-white"
          style={{
            backgroundColor: primary,
            backgroundImage: heroImg
              ? `linear-gradient(115deg, rgba(4,9,20,0.88) 0%, rgba(4,9,20,0.68) 55%, rgba(4,9,20,0.82) 100%), url(${heroImg})`
              : `radial-gradient(circle at 85% 18%, ${accent}55 0%, transparent 48%), radial-gradient(circle at 12% 88%, ${accent}33 0%, transparent 42%), linear-gradient(135deg, ${primary} 0%, #050914 100%)`,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {/* Subtle Architectural Grid Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{
              backgroundImage:
                "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
              backgroundSize: "48px 48px",
            }}
          />

          <div className="relative mx-auto w-full max-w-full px-4 py-10 sm:px-8 sm:py-14 lg:px-12 lg:py-20 2xl:px-16">
            <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
              {/* Left Column: Editorial Brand Showcase */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: "easeOut" }}
                className="lg:col-span-7"
              >
                <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-[11px] font-bold backdrop-blur-md">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  <span>{templateBadgeLabel}</span>
                </div>

                <h1
                  className={`mt-4 font-display font-bold tracking-[-0.03em] text-white ${
                    template === "fleet"
                      ? "text-2xl leading-tight sm:text-4xl lg:text-[44px]"
                      : "text-3xl leading-[1.12] sm:text-5xl lg:text-[52px]"
                  }`}
                >
                  {heroTitle}
                </h1>

                <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/80 sm:text-base">
                  {heroSubtitle}
                </p>

                {/* Primary & Custom Action Buttons */}
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                  <a
                    href="#fleet"
                    className="inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-xs font-bold text-white shadow-lg transition-transform hover:scale-[1.02] sm:rounded-full"
                    style={{ backgroundColor: accent }}
                  >
                    <span>{heroPrimaryCtaLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </a>

                  {business.contact_phone && (
                    <a
                      href={`tel:${business.contact_phone}`}
                      className="inline-flex items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 py-3.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20 sm:rounded-full"
                    >
                      <Phone className="h-3.5 w-3.5" />
                      <span>{business.contact_phone}</span>
                    </a>
                  )}

                  {customButtons.map((btn, idx) => (
                    <Link
                      key={`hero-${btn.label}-${idx}`}
                      href={resolveButtonHref(btn.target, btn.url)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-white/25 bg-white/10 px-5 py-3.5 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20 sm:rounded-full"
                    >
                      <span>{btn.label}</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  ))}
                </div>

                {/* Live KPI Trust Strip inside Hero */}
                <div className="mt-8 grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
                  {defaultStats.slice(0, 4).map((st, idx) => (
                    <div
                      key={`${st.label}-${idx}`}
                      className="rounded-2xl border border-white/15 bg-white/[0.08] px-3.5 py-3 backdrop-blur-md"
                    >
                      <p className="font-display text-lg font-bold text-white sm:text-xl">
                        {st.value}
                      </p>
                      <p className="mt-0.5 truncate text-[10px] font-medium uppercase tracking-wider text-white/70">
                        {st.label}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Operating Regions Chips */}
                {operatingRegions.length > 0 && (
                  <div className="mt-5 flex flex-wrap items-center gap-1.5 text-[11px] text-white/75">
                    <span className="font-semibold text-white/90">Coverage:</span>
                    {operatingRegions.slice(0, 5).map((reg) => (
                      <span
                        key={reg}
                        className="rounded-full border border-white/15 bg-black/20 px-2.5 py-0.5 text-[10px] font-medium"
                      >
                        {reg}
                      </span>
                    ))}
                    {operatingRegions.length > 5 && (
                      <span className="rounded-full border border-white/15 bg-black/20 px-2.5 py-0.5 text-[10px] font-medium">
                        +{operatingRegions.length - 5} more
                      </span>
                    )}
                  </div>
                )}
              </motion.div>

              {/* Right Column: Interactive Glass Trip & Route Finder Card (or Vehicle Spotlight) */}
              <motion.div
                id="route-finder"
                initial={{ opacity: 0, y: 22 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.08, ease: "easeOut" }}
                className="lg:col-span-5"
              >
                {showRouteFinder ? (
                  <form
                    onSubmit={handleRouteSearchSubmit}
                    className="rounded-3xl border border-white/20 bg-white/95 p-5 text-[#0B1220] shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-[#0F1420]/95 dark:text-white sm:p-6"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p
                          className="text-[10px] font-bold uppercase tracking-[0.18em]"
                          style={{ color: accent }}
                        >
                          Instant Availability Search
                        </p>
                        <h2 className="mt-0.5 font-display text-base font-bold sm:text-lg">
                          Plan Your Trip or Transport
                        </h2>
                      </div>
                      <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        Live Sync
                      </span>
                    </div>

                    {/* Touch-Scrollable Service Selector Pills */}
                    <div className="-mx-1 mt-4 flex gap-1.5 overflow-x-auto px-1 pb-1.5">
                      <button
                        type="button"
                        onClick={() => setSelectedService("all")}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                          selectedService === "all"
                            ? "text-white shadow-xs"
                            : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-zinc-800/90 dark:text-zinc-300"
                        }`}
                        style={
                          selectedService === "all"
                            ? { background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }
                            : undefined
                        }
                      >
                        <Sparkles className="h-3 w-3" /> All
                      </button>
                      {enabledServices.map((svc) => {
                        const Icon = serviceIconFor(svc.id);
                        const active = selectedService === svc.id;
                        return (
                          <button
                            key={svc.id}
                            type="button"
                            onClick={() => setSelectedService(svc.id)}
                            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[11px] font-bold transition-all cursor-pointer ${
                              active
                                ? "text-white shadow-xs"
                                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200 dark:bg-zinc-800/90 dark:text-zinc-300"
                            }`}
                            style={
                              active
                                ? { background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }
                                : undefined
                            }
                          >
                            <Icon className="h-3 w-3" /> {svc.shortLabel}
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-4 space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="block text-[11px] font-semibold text-neutral-500 dark:text-zinc-400">
                          Pickup / Origin
                          <div className="relative mt-1">
                            <Navigation className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                            <input
                              value={routeOrigin}
                              onChange={(e) => setRouteOrigin(e.target.value)}
                              placeholder={`${business.city} / Airport`}
                              className="h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-xs text-[#0A0A0A] outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                            />
                          </div>
                        </label>

                        <label className="block text-[11px] font-semibold text-neutral-500 dark:text-zinc-400">
                          Destination Region
                          <div className="relative mt-1">
                            <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                            <select
                              value={routeDestination}
                              onChange={(e) => setRouteDestination(e.target.value)}
                              className="h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-xs font-medium text-[#0A0A0A] outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                            >
                              <option value="All">Anywhere in Tanzania</option>
                              {TANZANIA_REGIONS.map((reg) => (
                                <option key={reg} value={reg}>
                                  {reg}
                                </option>
                              ))}
                            </select>
                          </div>
                        </label>
                      </div>

                      {selectedService === "cargo_moving" ? (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <label className="block text-[11px] font-semibold text-neutral-500 dark:text-zinc-400">
                            Load / Moving Type
                            <div className="relative mt-1">
                              <Package className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                              <select
                                value={routeLoadPreset}
                                onChange={(e) => setRouteLoadPreset(e.target.value)}
                                className="h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-xs font-medium text-[#0A0A0A] outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                              >
                                <option value="">Select load type</option>
                                {CARGO_LOAD_PRESETS.map((preset) => (
                                  <option key={preset} value={preset}>
                                    {preset}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </label>
                          <div className="flex items-end">
                            <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white cursor-pointer">
                              <input
                                type="checkbox"
                                checked={routeNeedHelpers}
                                onChange={(e) => setRouteNeedHelpers(e.target.checked)}
                                className="h-3.5 w-3.5 accent-blue-600"
                              />
                              <span>Include Helpers</span>
                            </label>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-3">
                          <label className="block text-[11px] font-semibold text-neutral-500 dark:text-zinc-400">
                            Pickup Date
                            <input
                              type="date"
                              value={startDate}
                              onChange={(e) => setStartDate(e.target.value)}
                              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                            />
                          </label>
                          <label className="block text-[11px] font-semibold text-neutral-500 dark:text-zinc-400">
                            Return Date
                            <input
                              type="date"
                              value={endDate}
                              onChange={(e) => setEndDate(e.target.value)}
                              className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                            />
                          </label>
                        </div>
                      )}

                      <button
                        type="submit"
                        className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl px-5 text-xs font-bold text-white shadow-md transition-transform hover:scale-[1.01] cursor-pointer"
                        style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                      >
                        <Search className="h-3.5 w-3.5" />
                        <span>Show Matching Fleet ({filteredVehicles.length})</span>
                      </button>
                    </div>
                  </form>
                ) : spotlightVehicle ? (
                  <div className="overflow-hidden rounded-3xl border border-white/20 bg-white/95 text-[#0B1220] shadow-2xl backdrop-blur-xl dark:border-white/15 dark:bg-[#0F1420]/95 dark:text-white">
                    <div className="relative">
                      <img
                        src={resolveMediaUrl(spotlightVehicle.image_url) || spotlightVehicle.image_url}
                        alt={spotlightVehicle.title}
                        className="aspect-[16/10] w-full object-cover"
                      />
                      <span
                        className="absolute left-3.5 top-3.5 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-sm"
                        style={{ backgroundColor: accent }}
                      >
                        Featured Vehicle
                      </span>
                    </div>
                    <div className="p-5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate font-display text-lg font-bold">
                          {spotlightVehicle.title}
                        </h3>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold">
                          <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                          {Number(spotlightVehicle.rating_avg || 5).toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
                        {spotlightVehicle.category} · {spotlightVehicle.seats} Seats · {spotlightVehicle.transmission}
                      </p>
                      <div className="mt-4 flex items-center justify-between border-t border-neutral-100 pt-3.5 dark:border-zinc-800">
                        <div>
                          <p className="font-display text-lg font-bold tabular-nums">
                            {formatPrice(spotlightVehicle.daily_rate_tzs)}
                            <span className="text-xs font-normal text-neutral-500"> / day</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => openBookingModal(spotlightVehicle)}
                          className="rounded-full px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                          style={{ backgroundColor: accent }}
                        >
                          {bookButtonLabel}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </motion.div>
            </div>
          </div>
        </section>
      )}

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-full space-y-14 px-4 py-10 sm:space-y-18 sm:px-8 sm:py-14 lg:px-12 2xl:px-16">
        {/* 1. Mobility & Transport Service Lines Bento */}
        {!isEmbed && enabledServices.length > 0 && (
          <section id="services" className="space-y-5">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
              <div>
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.18em]"
                  style={{ color: accent }}
                >
                  Dedicated Transport Lines
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Services by {business.name}
                </h2>
              </div>
              {featuredVehicleTypes.length > 0 && (
                <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible">
                  {featuredVehicleTypes.map((vt) => (
                    <span
                      key={vt}
                      className="shrink-0 rounded-full border border-neutral-200/90 bg-white px-3 py-1 text-[11px] font-semibold text-neutral-700 shadow-2xs dark:border-zinc-800 dark:bg-[#111520] dark:text-zinc-300"
                    >
                      {vt}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {enabledServices.map((svc, idx) => {
                const Icon = serviceIconFor(svc.id);
                const isSelected = selectedService === svc.id;
                return (
                  <motion.div
                    key={svc.id}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.35, delay: idx * 0.05 }}
                    onClick={() => {
                      setSelectedService(svc.id);
                      const el = document.getElementById(
                        svc.id === "drivers" && drivers.length > 0 ? "drivers" : "fleet"
                      );
                      if (el) el.scrollIntoView({ behavior: "smooth" });
                    }}
                    className={`group relative cursor-pointer overflow-hidden rounded-3xl border p-6 transition-all duration-200 ${
                      isSelected
                        ? "border-transparent text-white shadow-xl"
                        : "border-neutral-200/90 bg-white hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-800/90 dark:bg-[#0F131D]"
                    }`}
                    style={
                      isSelected
                        ? { background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-xs ${
                          isSelected ? "bg-white/20 text-white" : "text-white"
                        }`}
                        style={
                          isSelected
                            ? undefined
                            : { background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }
                        }
                      >
                        <Icon className="h-5 w-5" />
                      </span>
                      <span
                        className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-neutral-100 text-neutral-600 dark:bg-zinc-800/90 dark:text-zinc-300"
                        }`}
                      >
                        {svc.badge}
                      </span>
                    </div>

                    <h3 className="mt-5 font-display text-lg font-bold leading-snug">
                      {svc.promoTitle}
                    </h3>
                    <p
                      className={`mt-2 text-xs leading-relaxed ${
                        isSelected ? "text-white/85" : "text-neutral-600 dark:text-zinc-400"
                      }`}
                    >
                      {svc.promoDesc}
                    </p>
                    <span
                      className={`mt-5 inline-flex items-center gap-1.5 text-xs font-bold ${
                        isSelected ? "text-white" : ""
                      }`}
                      style={isSelected ? undefined : { color: accent }}
                    >
                      <span>Filter {svc.shortLabel}</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </section>
        )}

        {/* 2. Showroom Fleet Catalog */}
        <section id="fleet" className="space-y-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p
                className="text-[11px] font-bold uppercase tracking-[0.18em]"
                style={{ color: accent }}
              >
                Live Synchronized Inventory
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Available Fleet ({filteredVehicles.length})
              </h2>
              <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
                Real-time availability · SHA-256 OTP digital contracts · Direct Mobile Money &amp; QR receipts
              </p>
            </div>

            {/* Responsive Search + Touch Category Pills */}
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative min-w-0 sm:w-64">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                <input
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search model, category, city..."
                  className="h-10 w-full rounded-full border border-neutral-200/90 bg-white pl-9 pr-4 text-xs outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-[#0F131D]"
                />
              </div>
            </div>
          </div>

          {/* Touch-Friendly Horizontal Category Filter Strip */}
          {categories.length > 1 && (
            <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              {categories.map((cat) => {
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`shrink-0 rounded-full border px-4 py-2 text-xs font-bold transition-all cursor-pointer ${
                      active
                        ? "border-transparent text-white shadow-sm"
                        : "border-neutral-200 bg-white text-neutral-600 hover:border-neutral-400 dark:border-zinc-800 dark:bg-[#0F131D] dark:text-zinc-300"
                    }`}
                    style={
                      active
                        ? { background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }
                        : undefined
                    }
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Route Filter Banner */}
          {hasActiveRouteFilter && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-xs shadow-2xs dark:border-zinc-800 dark:bg-[#0F131D]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-neutral-500">Filtered by:</span>
                {selectedService !== "all" && (
                  <span
                    className="rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {B2B_SERVICE_CATALOG.find((s) => s.id === selectedService)?.shortLabel}
                  </span>
                )}
                {routeOrigin.trim() && (
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold dark:bg-zinc-800">
                    Origin: {routeOrigin}
                  </span>
                )}
                {routeDestination !== "All" && (
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold dark:bg-zinc-800">
                    Region: {routeDestination}
                  </span>
                )}
                {routeLoadPreset && (
                  <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-semibold dark:bg-zinc-800">
                    Load: {routeLoadPreset}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={clearRouteFilters}
                className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          )}

          {filteredVehicles.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-neutral-300 bg-white p-10 text-center dark:border-zinc-800 dark:bg-[#0F131D] sm:p-14">
              <Car className="mx-auto h-9 w-9 text-neutral-300 dark:text-zinc-600" />
              <p className="mt-3 font-display text-base font-bold">No matching vehicles found</p>
              <p className="mx-auto mt-1 max-w-md text-xs text-neutral-500 dark:text-zinc-400">
                Try clearing your filters or message {business.name} directly for bespoke fleet requests.
              </p>
              {hasActiveRouteFilter && (
                <button
                  type="button"
                  onClick={clearRouteFilters}
                  className="mt-4 rounded-full px-5 py-2 text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: accent }}
                >
                  Show All Vehicles
                </button>
              )}
            </div>
          ) : (
            <div
              className={`grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 ${
                template === "fleet"
                  ? "xl:grid-cols-4 2xl:grid-cols-5"
                  : "xl:grid-cols-4"
              }`}
            >
              {filteredVehicles.map((v, idx) => {
                const modes = v.pricing_modes?.length ? v.pricing_modes : ["daily"];
                return (
                  <motion.article
                    key={v.id}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.12 }}
                    transition={{ duration: 0.32, delay: Math.min(idx * 0.04, 0.2) }}
                    className="group flex flex-col overflow-hidden rounded-3xl border border-neutral-200/90 bg-white shadow-2xs transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-zinc-800/90 dark:bg-[#0F131D]"
                  >
                    {/* Showroom Image Header with Floating Badges */}
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-neutral-100 dark:bg-zinc-900">
                      <img
                        src={resolveMediaUrl(v.image_url) || v.image_url}
                        alt={v.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/15" />

                      <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                        <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#0A0A0A] shadow-xs backdrop-blur-sm">
                          {v.category}
                        </span>
                        {v.rental_mode === "chauffeur" && (
                          <span
                            className="rounded-full px-2.5 py-1 text-[10px] font-bold text-white shadow-xs"
                            style={{ backgroundColor: primary }}
                          >
                            With Chauffeur
                          </span>
                        )}
                      </div>

                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-md">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                        {Number(v.rating_avg || 5).toFixed(1)}
                      </span>

                      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-[11px] text-white">
                        <span className="inline-flex items-center gap-1 truncate font-medium">
                          <MapPin className="h-3 w-3 shrink-0" /> {v.city}
                        </span>
                        <div className="flex gap-1">
                          {modes.includes("hourly") && (
                            <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[9px] font-bold uppercase backdrop-blur-sm">
                              Hourly
                            </span>
                          )}
                          {modes.includes("per_km") && (
                            <span className="rounded-md bg-white/20 px-1.5 py-0.5 text-[9px] font-bold uppercase backdrop-blur-sm">
                              Per-KM
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Vehicle Body */}
                    <div className="flex flex-1 flex-col justify-between p-5">
                      <div>
                        <h3 className="truncate font-display text-base font-bold sm:text-lg">
                          {v.title}
                        </h3>

                        {/* Inset Spec Strip */}
                        <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-2xl bg-neutral-50 p-2.5 text-center text-[11px] text-neutral-600 dark:bg-zinc-900/90 dark:text-zinc-300">
                          <div className="flex flex-col items-center gap-0.5">
                            <Users className="h-3.5 w-3.5 opacity-65" />
                            <span className="truncate font-semibold">{v.seats} Seats</span>
                          </div>
                          <div className="flex flex-col items-center gap-0.5 border-x border-neutral-200/70 px-1 dark:border-zinc-800">
                            <Settings2 className="h-3.5 w-3.5 opacity-65" />
                            <span className="truncate font-semibold">{v.transmission}</span>
                          </div>
                          <div className="flex flex-col items-center gap-0.5">
                            <Fuel className="h-3.5 w-3.5 opacity-65" />
                            <span className="truncate font-semibold">{v.fuel_type}</span>
                          </div>
                        </div>
                      </div>

                      {/* Price & Action Footer */}
                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-neutral-100 pt-4 dark:border-zinc-800/80">
                        <div className="min-w-0">
                          <p className="text-[10px] font-semibold uppercase tracking-wider text-neutral-400">
                            Direct Rate
                          </p>
                          <p className="truncate font-display text-base font-bold tabular-nums sm:text-lg">
                            {formatPrice(v.daily_rate_tzs)}
                            <span className="text-xs font-normal text-neutral-500"> /day</span>
                          </p>
                          {(v.hourly_rate_tzs || 0) > 0 ? (
                            <p className="truncate text-[10px] font-medium text-neutral-500">
                              or {formatPrice(v.hourly_rate_tzs || 0)}/hr
                            </p>
                          ) : (v.per_km_rate_tzs || 0) > 0 ? (
                            <p className="truncate text-[10px] font-medium text-neutral-500">
                              or {formatPrice(v.per_km_rate_tzs || 0)}/km
                            </p>
                          ) : null}
                        </div>

                        <button
                          type="button"
                          onClick={() => openBookingModal(v)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-transform hover:scale-[1.03] cursor-pointer"
                          style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                        >
                          <span>{bookButtonLabel}</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Why Choose Us Highlights (AI / Configured) */}
        {!isEmbed && Array.isArray(cfg.highlights) && cfg.highlights.length > 0 && (
          <section className="space-y-5">
            <div>
              <p
                className="text-[11px] font-bold uppercase tracking-[0.18em]"
                style={{ color: accent }}
              >
                Why Clients Choose {business.name}
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Built for Reliability &amp; Transparency
              </h2>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {cfg.highlights.map((hl, idx) => (
                <motion.div
                  key={`${hl.title}-${idx}`}
                  initial={{ opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.3, delay: idx * 0.06 }}
                  className="rounded-3xl border border-neutral-200/90 bg-white p-6 shadow-2xs dark:border-zinc-800/90 dark:bg-[#0F131D]"
                >
                  <span
                    className="inline-flex h-9 w-9 items-center justify-center rounded-2xl font-mono text-xs font-bold text-white"
                    style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                  >
                    0{idx + 1}
                  </span>
                  <h3 className="mt-4 font-display text-base font-bold">{hl.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                    {hl.desc}
                  </p>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {/* 4. Business-Managed Verified Pro Drivers Section */}
        {drivers.length > 0 && (
          <section id="drivers" className="space-y-5">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <p
                  className="text-[11px] font-bold uppercase tracking-[0.18em]"
                  style={{ color: accent }}
                >
                  Vetted Chauffeur Roster
                </p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Professional Drivers ({drivers.length})
                </h2>
                <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
                  Book an experienced {business.name} chauffeur hourly or daily for executive trips or your own vehicle.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {drivers.map((d) => (
                <div
                  key={d.id}
                  className="flex flex-col justify-between gap-4 rounded-3xl border border-neutral-200/90 bg-white p-5 shadow-2xs transition-shadow hover:shadow-md dark:border-zinc-800/90 dark:bg-[#0F131D]"
                >
                  <div className="flex items-center gap-3.5">
                    {resolveMediaUrl(d.profile_photo_url) ? (
                      <img
                        src={resolveMediaUrl(d.profile_photo_url)!}
                        alt={d.display_name}
                        className="h-14 w-14 shrink-0 rounded-2xl object-cover ring-2 ring-neutral-100 dark:ring-zinc-800"
                      />
                    ) : (
                      <span
                        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-bold text-white"
                        style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                      >
                        {d.display_name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-display text-base font-bold">{d.display_name}</p>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
                          ★ {Number(d.rating_avg).toFixed(1)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-neutral-500 dark:text-zinc-400">
                        {d.city} · {d.years_experience} yrs experience
                      </p>
                      {d.languages?.length > 0 && (
                        <p className="mt-1 truncate text-[11px] text-neutral-400">
                          Speaks: {d.languages.join(", ")}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-neutral-100 pt-3.5 dark:border-zinc-800">
                    <div className="text-xs font-bold tabular-nums">
                      <span>{formatPrice(d.hourly_rate_tzs)}/hr</span>
                      <span className="mx-1.5 text-neutral-300">·</span>
                      <span>{formatPrice(d.daily_rate_tzs)}/day</span>
                    </div>
                    <Link
                      href={user ? "/renter?tab=hire_driver" : `/b/${slug}/auth`}
                      className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      Hire <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 5. How Booking Works Steps & Interactive FAQ Accordion */}
        {!isEmbed &&
          ((Array.isArray(cfg.steps) && cfg.steps.length > 0) ||
            (Array.isArray(cfg.faqs) && cfg.faqs.length > 0)) && (
            <section className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {Array.isArray(cfg.steps) && cfg.steps.length > 0 && (
                <div
                  className={`space-y-4 ${
                    Array.isArray(cfg.faqs) && cfg.faqs.length > 0
                      ? "lg:col-span-6"
                      : "lg:col-span-12"
                  }`}
                >
                  <div>
                    <p
                      className="text-[11px] font-bold uppercase tracking-[0.18em]"
                      style={{ color: accent }}
                    >
                      Simple Digital Workflow
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold">How Booking Works</h2>
                  </div>
                  <div className="space-y-3">
                    {cfg.steps.map((st, idx) => (
                      <div
                        key={`${st.title}-${idx}`}
                        className="flex items-start gap-4 rounded-3xl border border-neutral-200/90 bg-white p-5 shadow-2xs dark:border-zinc-800/90 dark:bg-[#0F131D]"
                      >
                        <span
                          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl font-mono text-xs font-bold text-white"
                          style={{ backgroundColor: primary }}
                        >
                          {st.step || `0${idx + 1}`}
                        </span>
                        <div className="min-w-0">
                          <h3 className="font-display text-sm font-bold sm:text-base">{st.title}</h3>
                          <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                            {st.desc}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {Array.isArray(cfg.faqs) && cfg.faqs.length > 0 && (
                <div
                  className={`space-y-4 ${
                    Array.isArray(cfg.steps) && cfg.steps.length > 0
                      ? "lg:col-span-6"
                      : "lg:col-span-12"
                  }`}
                >
                  <div>
                    <p
                      className="text-[11px] font-bold uppercase tracking-[0.18em]"
                      style={{ color: accent }}
                    >
                      Questions &amp; Policies
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold">
                      Frequently Asked Questions
                    </h2>
                  </div>
                  <div className="space-y-2.5">
                    {cfg.faqs.map((faq, idx) => {
                      const isOpen = openFaqIdx === idx;
                      return (
                        <div
                          key={`${faq.q}-${idx}`}
                          className="overflow-hidden rounded-2xl border border-neutral-200/90 bg-white dark:border-zinc-800/90 dark:bg-[#0F131D]"
                        >
                          <button
                            type="button"
                            onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left font-display text-sm font-bold cursor-pointer"
                          >
                            <span>{faq.q}</span>
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 text-neutral-400 transition-transform duration-200 ${
                                isOpen ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                          <AnimatePresence initial={false}>
                            {isOpen && (
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: "auto", opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <p className="border-t border-neutral-100 px-5 py-3.5 text-xs leading-relaxed text-neutral-600 dark:border-zinc-800 dark:text-zinc-400">
                                  {faq.a}
                                </p>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

        {/* 6. About Business & Direct Concierge Contact Card */}
        {!isEmbed && (
          <section
            id="about-contact"
            className="grid grid-cols-1 gap-5 rounded-3xl border border-neutral-200/90 bg-white p-6 shadow-xs dark:border-zinc-800/90 dark:bg-[#0F131D] sm:p-8 lg:grid-cols-12"
          >
            <div className="space-y-3 lg:col-span-7">
              <p
                className="text-[11px] font-bold uppercase tracking-[0.18em]"
                style={{ color: accent }}
              >
                About {business.name}
              </p>
              <h2 className="font-display text-xl font-bold sm:text-2xl">
                Trusted Mobility &amp; Fleet Operations in {business.city}
              </h2>
              <p className="text-xs leading-relaxed text-neutral-600 dark:text-zinc-400 sm:text-sm">
                {cfg.aboutText ||
                  business.description ||
                  `${business.name} delivers verified vehicles, transparent pricing, and tamper-evident digital rental agreements across ${operatingRegions.join(", ")}.`}
              </p>
              {cfg.termsText && (
                <div className="mt-3 rounded-2xl border border-neutral-200/70 bg-neutral-50 p-4 text-xs text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900/70 dark:text-zinc-300">
                  <p className="flex items-center gap-1.5 font-bold text-[#0A0A0A] dark:text-white">
                    <FileSignature className="h-3.5 w-3.5" style={{ color: accent }} />
                    Rental Policy &amp; Requirements
                  </p>
                  <p className="mt-1 leading-relaxed">{cfg.termsText}</p>
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between gap-4 rounded-2xl bg-neutral-50 p-5 dark:bg-zinc-900/80 lg:col-span-5">
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-neutral-400">
                  Direct Desk &amp; Dispatch
                </p>
                <div className="space-y-2.5 text-xs">
                  <p className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" style={{ color: accent }} />
                    <span>{operatingRegions.join(" · ")}</span>
                  </p>
                  {business.contact_phone && (
                    <p className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 shrink-0" style={{ color: accent }} />
                      <a href={`tel:${business.contact_phone}`} className="font-semibold hover:underline">
                        {business.contact_phone}
                      </a>
                    </p>
                  )}
                  {business.contact_email && (
                    <p className="flex items-center gap-2.5">
                      <Mail className="h-4 w-4 shrink-0" style={{ color: accent }} />
                      <a
                        href={`mailto:${business.contact_email}`}
                        className="truncate font-semibold hover:underline"
                      >
                        {business.contact_email}
                      </a>
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {whatsappClean && (
                  <a
                    href={`https://wa.me/${whatsappClean}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Chat on WhatsApp
                  </a>
                )}
                {business.contact_phone && (
                  <a
                    href={`tel:${business.contact_phone}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-xs font-bold text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                  >
                    <Phone className="h-3.5 w-3.5" /> Call Desk
                  </a>
                )}
              </div>
            </div>
          </section>
        )}

        {/* 7. MyRydeLink Mobile App Companion Banner */}
        {!isEmbed && cfg.showMobileAppPromo !== false && (
          <motion.section
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="relative overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-9"
            style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
          >
            <div className="relative z-10 flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start max-w-2xl">
                <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-white backdrop-blur-sm ring-1 ring-white/25">
                  <Smartphone className="h-6 w-6" />
                </span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-white/80">
                    iOS &amp; Android Companion
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold leading-snug sm:text-2xl">
                    Manage Your {business.name} Trips on the MyRydeLink App
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-white/90 sm:text-sm">
                    Sign digital agreements with OTP, chat &amp; call dispatch live, track route maps, and present verifiable QR receipts offline.
                  </p>
                </div>
              </div>

              <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
                <Link
                  href="/#mobile-app"
                  className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-2xl bg-[#0A0A0A] px-4 py-2.5 text-white shadow-md transition-transform hover:scale-[1.02] sm:flex-initial"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-current" aria-hidden="true">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.96 6.33c.67-.81 1.12-1.94 1-3.08-.96.04-2.13.64-2.82 1.45-.61.7-.15 1.86-1.01 2.97 1.07.08 2.16-.53 2.83-1.34" />
                  </svg>
                  <div className="text-left leading-tight">
                    <p className="text-[9px] uppercase tracking-wider text-white/70">Download on</p>
                    <p className="text-xs font-bold">App Store</p>
                  </div>
                </Link>

                <Link
                  href="/#mobile-app"
                  className="inline-flex flex-1 items-center justify-center gap-2.5 rounded-2xl bg-[#0A0A0A] px-4 py-2.5 text-white shadow-md transition-transform hover:scale-[1.02] sm:flex-initial"
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-current" aria-hidden="true">
                    <path d="M3.609 1.814 13.792 12 3.61 22.186a1.99 1.99 0 0 1-.61-1.436V3.25c0-.56.23-1.066.609-1.436zm11.244 11.244 2.55 2.55-10.97 6.236 8.42-8.786zm3.662-2.082 2.092 1.189c.79.449.79 1.589 0 2.038l-2.092 1.189-2.82-2.208 2.82-2.208zM6.433 2.156l10.97 6.236-2.55 2.55-8.42-8.786z" />
                  </svg>
                  <div className="text-left leading-tight">
                    <p className="text-[9px] uppercase tracking-wider text-white/70">Get it on</p>
                    <p className="text-xs font-bold">Google Play</p>
                  </div>
                </Link>
              </div>
            </div>
          </motion.section>
        )}
      </main>

      {/* Multi-Column Responsive Footer */}
      {!isEmbed && (
        <footer className="mt-8 border-t border-neutral-200 bg-[#070A11] text-neutral-300 dark:border-zinc-800">
          <div className="mx-auto w-full max-w-full px-4 py-12 sm:px-8 lg:px-12 2xl:px-16">
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  {logoSrc ? (
                    <img
                      src={logoSrc}
                      alt={business.name}
                      className="h-10 w-10 rounded-xl bg-white object-contain p-1"
                    />
                  ) : (
                    <span
                      className="flex h-10 w-10 items-center justify-center rounded-xl font-display text-sm font-bold text-white"
                      style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                    >
                      {business.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div>
                    <p className="font-display text-base font-bold text-white">{business.name}</p>
                    <p className="text-[11px] text-neutral-400">{business.city}, Tanzania</p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-neutral-400 line-clamp-3">
                  {cfg.aboutText ||
                    business.description ||
                    `${business.name} provides reliable, verified vehicles and transport services in ${business.city} and across Tanzania.`}
                </p>
                <div className="flex flex-wrap gap-2">
                  {cfg.instagramUrl && (
                    <a
                      href={cfg.instagramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-white/80 hover:border-white hover:text-white"
                    >
                      Instagram
                    </a>
                  )}
                  {cfg.facebookUrl && (
                    <a
                      href={cfg.facebookUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-white/80 hover:border-white hover:text-white"
                    >
                      Facebook
                    </a>
                  )}
                  {cfg.tiktokUrl && (
                    <a
                      href={cfg.tiktokUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-white/15 px-3 py-1 text-[11px] font-semibold text-white/80 hover:border-white hover:text-white"
                    >
                      TikTok
                    </a>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
                  Services
                </h4>
                <ul className="space-y-2 text-xs text-neutral-400">
                  {enabledServices.map((svc) => (
                    <li key={svc.id}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedService(svc.id);
                          const el = document.getElementById("fleet");
                          if (el) el.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="hover:text-white transition-colors cursor-pointer"
                      >
                        {svc.label}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
                  Customer Access
                </h4>
                <ul className="space-y-2 text-xs text-neutral-400">
                  <li>
                    <a href="#fleet" className="hover:text-white transition-colors">
                      Available Fleet ({vehicles.length})
                    </a>
                  </li>
                  {drivers.length > 0 && (
                    <li>
                      <a href="#drivers" className="hover:text-white transition-colors">
                        Chauffeurs ({drivers.length})
                      </a>
                    </li>
                  )}
                  <li>
                    <Link href={`/b/${slug}/auth`} className="hover:text-white transition-colors">
                      Customer Sign In
                    </Link>
                  </li>
                  <li>
                    <Link
                      href={`/b/${slug}/auth?mode=register`}
                      className="hover:text-white transition-colors"
                    >
                      Create Customer Account
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-[0.16em] text-white">
                  Dispatch &amp; Coverage
                </h4>
                <div className="space-y-2 text-xs text-neutral-400">
                  <p>{operatingRegions.join(", ")}</p>
                  {business.contact_phone && (
                    <p>
                      <a href={`tel:${business.contact_phone}`} className="hover:text-white">
                        {business.contact_phone}
                      </a>
                    </p>
                  )}
                  {business.contact_email && (
                    <p className="truncate">
                      <a href={`mailto:${business.contact_email}`} className="hover:text-white">
                        {business.contact_email}
                      </a>
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-[11px] text-neutral-500 sm:flex-row sm:items-center">
              <p>© {new Date().getFullYear()} {business.name}. All rights reserved.</p>
              {cfg.showPoweredBy !== false && (
                <p>
                  Powered by{" "}
                  <Link href="/" className="font-semibold text-white hover:underline">
                    MyRydeLink
                  </Link>{" "}
                  B2B Mobility Engine
                </p>
              )}
            </div>
          </div>
        </footer>
      )}

      {/* Mobile Sticky Bottom Quick-Action Bar (Phones only) */}
      {!isEmbed && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200/90 bg-white/95 px-3 py-2.5 backdrop-blur-xl dark:border-zinc-800 dark:bg-[#090D16]/95 sm:hidden">
          <div className="flex items-center gap-2">
            {whatsappClean ? (
              <a
                href={`https://wa.me/${whatsappClean}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-bold text-emerald-700 dark:text-emerald-300"
              >
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            ) : business.contact_phone ? (
              <a
                href={`tel:${business.contact_phone}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-neutral-200 px-3.5 py-2.5 text-xs font-bold dark:border-zinc-800"
              >
                <Phone className="h-4 w-4" /> Call
              </a>
            ) : null}
            <a
              href="#fleet"
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold text-white shadow-sm"
              style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
            >
              <span>Browse Fleet ({filteredVehicles.length})</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}

      {/* Responsive Booking Modal (Bottom Sheet on Mobile, Centered Card on Desktop) */}
      <AnimatePresence>
        {selectedVehicle && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedVehicle(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-xs sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 36, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 36, scale: 0.98 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#10141E] sm:rounded-3xl sm:p-6"
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-neutral-200 dark:bg-zinc-800 sm:hidden" />

              <div className="flex items-start justify-between gap-3 border-b border-neutral-100 pb-3.5 dark:border-zinc-800">
                <div className="flex min-w-0 items-center gap-3">
                  <img
                    src={resolveMediaUrl(selectedVehicle.image_url) || selectedVehicle.image_url}
                    alt={selectedVehicle.title}
                    className="h-12 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Direct Reservation · {business.name}
                    </p>
                    <h3 className="truncate font-display text-base font-bold">
                      {selectedVehicle.title}
                    </h3>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedVehicle(null)}
                  aria-label="Close booking dialog"
                  className="rounded-full bg-neutral-100 p-1.5 text-neutral-500 hover:text-[#0A0A0A] dark:bg-zinc-800 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {availability &&
                (availability.booked_ranges.length > 0 || availability.blocked_dates.length > 0) && (
                  <div className="mt-3 rounded-2xl bg-amber-50 p-3 text-[11px] text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    <p className="flex items-center gap-1.5 font-bold">
                      <Calendar className="h-3.5 w-3.5" /> Unavailable Windows
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {availability.booked_ranges.map((r, i) => (
                        <span
                          key={`r-${i}`}
                          className="rounded-md bg-white px-2 py-0.5 font-mono text-[10px] dark:bg-zinc-900"
                        >
                          {r.start_date} → {r.end_date}
                        </span>
                      ))}
                      {availability.blocked_dates.map((b) => (
                        <span
                          key={b.id}
                          className="rounded-md bg-red-100 px-2 py-0.5 font-mono text-[10px] text-red-700 dark:bg-red-950 dark:text-red-300"
                        >
                          Blocked: {b.start_date} → {b.end_date}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {createdBooking ? (
                <div className="mt-5 space-y-3 rounded-2xl bg-emerald-50 p-5 text-xs text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-200">
                  <p className="flex items-center gap-1.5 text-sm font-bold">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Reservation Sent · {createdBooking.booking_ref}
                  </p>
                  <p className="leading-relaxed">
                    {business.name} has received your reservation. Open your trip workspace to sign the digital agreement, complete direct payment, and access your Handover PIN.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href={`/renter/trips/${createdBooking.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-bold text-white"
                      style={{ backgroundColor: accent }}
                    >
                      Open Trip &amp; Agreement <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <Link
                      href={`/b/${slug}/portal`}
                      className="inline-flex items-center rounded-full border border-emerald-600/30 px-4 py-2.5 font-bold"
                    >
                      Customer Portal
                    </Link>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleBook} className="mt-4 space-y-3.5 text-xs">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <label className="font-semibold text-neutral-500">
                      Pickup Date
                      <input
                        type="date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                        required
                        className="mt-1 h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                      />
                    </label>
                    <label className="font-semibold text-neutral-500">
                      Return Date
                      <input
                        type="date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                        required
                        className="mt-1 h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                      />
                    </label>
                  </div>

                  {selectedVehicle.rental_mode === "both" && (
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: "self_drive", label: "Self-Drive" },
                          { id: "chauffeur", label: "With Chauffeur" },
                        ] as const
                      ).map((rm) => (
                        <button
                          key={rm.id}
                          type="button"
                          onClick={() => setRentalMode(rm.id)}
                          className={`rounded-xl border py-2.5 text-xs font-bold cursor-pointer ${
                            rentalMode === rm.id
                              ? "border-transparent text-white"
                              : "border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                          }`}
                          style={
                            rentalMode === rm.id ? { backgroundColor: primary } : undefined
                          }
                        >
                          {rm.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {(selectedVehicle.pricing_modes?.length || 0) > 1 && (
                    <div className="space-y-2.5 rounded-2xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                      <div className="flex flex-wrap gap-1.5">
                        {(selectedVehicle.pricing_modes || ["daily"]).map((m) => {
                          const meta = PRICING_MODE_OPTIONS.find((o) => o.id === m);
                          return (
                            <button
                              key={m}
                              type="button"
                              onClick={() => setPricingMode(m as PricingModeId)}
                              className={`rounded-xl border px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                                pricingMode === m
                                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                                  : "border-neutral-200 bg-white dark:border-zinc-700 dark:bg-zinc-950"
                              }`}
                            >
                              {meta ? meta.labelEn : m}
                            </button>
                          );
                        })}
                      </div>
                      {pricingMode === "hourly" && (
                        <label className="block text-[11px] font-semibold text-neutral-500">
                          Duration (Hours)
                          <input
                            type="number"
                            min={selectedVehicle.min_hours || 1}
                            value={estimatedHours}
                            onChange={(e) =>
                              setEstimatedHours(
                                Math.max(selectedVehicle.min_hours || 1, Number(e.target.value))
                              )
                            }
                            placeholder="Estimated hours"
                            className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                          />
                        </label>
                      )}
                      {pricingMode === "per_km" && (
                        <div className="space-y-2">
                          <input
                            type="number"
                            min={1}
                            value={estimatedKm}
                            onChange={(e) => setEstimatedKm(Math.max(1, Number(e.target.value)))}
                            placeholder="Estimated distance (km)"
                            className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                          />
                          <input
                            value={cargoPickup}
                            onChange={(e) => setCargoPickup(e.target.value)}
                            placeholder="Pickup street / area"
                            className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                          />
                          <input
                            value={cargoDest}
                            onChange={(e) => setCargoDest(e.target.value)}
                            placeholder="Destination address / area"
                            className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                          />
                          <input
                            value={cargoLoadDesc}
                            onChange={(e) => setCargoLoadDesc(e.target.value)}
                            placeholder="Cargo / furniture details"
                            className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                          />
                          <label className="flex items-center gap-2 text-[11px] font-medium cursor-pointer">
                            <input
                              type="checkbox"
                              checked={needHelpers}
                              onChange={(e) => setNeedHelpers(e.target.checked)}
                              className="h-3.5 w-3.5 accent-[#0A0A0A]"
                            />
                            Include loading / offloading helpers
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Optional pickup location or flight/trip notes..."
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />

                  <div className="flex items-center justify-between rounded-2xl border border-neutral-200/80 bg-neutral-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900">
                    <div>
                      <p className="text-[11px] font-semibold text-neutral-500">
                        Estimated Total (incl. Refundable Deposit)
                      </p>
                      <p className="text-[10px] text-neutral-400">
                        Deposit: {formatPrice(selectedVehicle.deposit_tzs)}
                      </p>
                    </div>
                    <strong className="font-display text-base font-bold tabular-nums">
                      {formatPrice(estimatedTotal)}
                    </strong>
                  </div>

                  {bookError && <p className="font-semibold text-rose-600">{bookError}</p>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="h-12 w-full rounded-2xl text-xs font-bold text-white shadow-md transition-transform hover:scale-[1.01] disabled:opacity-50 cursor-pointer"
                    style={{ background: `linear-gradient(135deg, ${primary} 0%, ${accent} 100%)` }}
                  >
                    {user
                      ? submitting
                        ? "Submitting Reservation..."
                        : "Confirm Reservation Request"
                      : "Sign In or Create Account to Book"}
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
