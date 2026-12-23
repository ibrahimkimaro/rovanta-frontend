"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Calendar,
  Car,
  CheckCircle2,
  Fuel,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Settings2,
  ShieldCheck,
  Star,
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
import { PRICING_MODE_OPTIONS, type PricingModeId } from "@/lib/vehicleOptions";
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
    }>(
      `/api/businesses/public/${encodeURIComponent(slug)}/storefront`
    )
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
    setPricingMode((modes[0] as PricingModeId) || "daily");
    setEstimatedHours(v.min_hours || 3);
    setRentalMode(v.rental_mode === "chauffeur" ? "chauffeur" : "self_drive");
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
      base = (selectedVehicle.base_trip_fee_tzs || 0) + Math.max(1, estimatedKm) * selectedVehicle.per_km_rate_tzs;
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
            estimated_hours: pricingMode === "hourly" ? Math.max(selectedVehicle.min_hours || 1, estimatedHours) : undefined,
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
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Storefront…
      </div>
    );
  }

  if (notFound || !business) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] p-6 text-center">
        <h1 className="font-display text-2xl font-bold">Business Storefront Not Found</h1>
        <p className="mt-2 max-w-md text-xs text-neutral-500">
          The storefront <code className="font-mono">/b/{slug}</code> does not exist or is currently inactive.
        </p>
        <Link
          href="/"
          className="mt-5 rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white"
        >
          Back to MyRydeLink Marketplace
        </Link>
      </div>
    );
  }

  const cfg = (business.website_config || {}) as Partial<WebsiteConfig>;
  const primary = cfg.primaryColor || "#001B44";
  const accent = cfg.accentColor || "#007BFF";
  const heroTitle = cfg.heroTitle || `Book Directly with ${business.name}`;
  const heroSubtitle =
    cfg.heroSubtitle ||
    `Verified fleet, transparent rates, and instant digital agreements in ${business.city}.`;
  const logoSrc = resolveMediaUrl(cfg.logoUrl || business.logo_url);
  const heroImg = resolveMediaUrl(cfg.heroImageUrl);
  const whatsappClean = (business.whatsapp_number || business.contact_phone || "").replace(/\D/g, "");
  const showLoginButton = cfg.showLoginButton !== false;
  const loginLabel = cfg.loginButtonLabel || "Sign In";
  const showRegisterButton = cfg.showRegisterButton !== false;
  const registerLabel = cfg.registerButtonLabel || "Create Account";
  const showWhatsAppButton = cfg.showWhatsAppButton !== false;
  const whatsappLabel = cfg.whatsappButtonLabel || "WhatsApp";
  const heroPrimaryCtaLabel = cfg.heroPrimaryCtaLabel || `Browse Available Fleet (${vehicles.length})`;
  const bookButtonLabel = cfg.bookButtonLabel || "Book Now";
  const customButtons = cfg.customButtons || [];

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
    if (searchQ.trim()) {
      const hay = `${v.title} ${v.make} ${v.model} ${v.city} ${v.category}`.toLowerCase();
      if (!hay.includes(searchQ.trim().toLowerCase())) return false;
    }
    return true;
  });

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Optional Promo / Announcement Bar */}
      {!isEmbed && cfg.announcementText && (
        <div
          className="px-4 py-2 text-center text-xs font-semibold text-white"
          style={{ backgroundColor: accent }}
        >
          {cfg.announcementText}
        </div>
      )}

      {/* Standalone Branded Header (Hidden in ?embed=true mode) */}
      {!isEmbed && (
        <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-white/95 backdrop-blur-md dark:border-zinc-800 dark:bg-[#0B0B0E]/95">
          <div className="mx-auto flex h-16 max-w-full items-center justify-between px-4 sm:px-8 lg:px-12">
            <div className="flex items-center gap-2.5">
              {logoSrc ? (
                <img src={logoSrc} alt={business.name} className="h-9 w-9 rounded-xl bg-white object-contain p-1 ring-1 ring-neutral-200" />
              ) : (
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-xl font-display text-sm font-bold text-white"
                  style={{ backgroundColor: primary }}
                >
                  {business.name.charAt(0).toUpperCase()}
                </span>
              )}
              <div>
                <p className="font-display text-sm font-bold leading-none">{business.name}</p>
                <p className="mt-0.5 text-[10px] text-neutral-500">{business.city}, Tanzania</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {customButtons.slice(0, 2).map((btn, idx) => (
                <Link
                  key={`hdr-${btn.label}-${idx}`}
                  href={resolveButtonHref(btn.target, btn.url)}
                  className="hidden sm:inline-flex items-center rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:border-[#0A0A0A] dark:border-zinc-700 dark:text-zinc-200 dark:hover:border-white"
                >
                  {btn.label}
                </Link>
              ))}
              {showWhatsAppButton && whatsappClean && (
                <a
                  href={`https://wa.me/${whatsappClean}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> {whatsappLabel}
                </a>
              )}
              {showLoginButton && (
                <Link
                  href={`/b/${slug}/auth`}
                  className="rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white"
                >
                  {loginLabel}
                </Link>
              )}
              {showRegisterButton && (
                <Link
                  href={`/b/${slug}/auth?mode=register`}
                  className="rounded-full px-4 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: accent }}
                >
                  {registerLabel}
                </Link>
              )}
              {user && (
                <Link
                  href="/renter?tab=bookings"
                  className="rounded-full border border-neutral-300 bg-neutral-100 px-3.5 py-1.5 text-xs font-semibold text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:text-white"
                >
                  My Bookings
                </Link>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Branded Hero Banner */}
      {!isEmbed && (
        <section
          className="relative text-white"
          style={{
            backgroundColor: primary,
            backgroundImage: heroImg
              ? `linear-gradient(to right, rgba(0,0,0,0.72), rgba(0,0,0,0.42)), url(${heroImg})`
              : undefined,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          <div className="mx-auto max-w-full px-4 py-16 sm:px-8 lg:px-12 lg:py-24">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: "easeOut" }}
              className="max-w-3xl"
            >
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold backdrop-blur-sm">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" />
                Verified Fleet · {business.city}
              </span>
              <h1 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-5xl">
                {heroTitle}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-white/85 sm:text-base">{heroSubtitle}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#fleet"
                  className="rounded-full px-6 py-3 text-xs font-bold text-white shadow-sm"
                  style={{ backgroundColor: accent }}
                >
                  {heroPrimaryCtaLabel}
                </a>
                {customButtons.map((btn, idx) => (
                  <Link
                    key={`${btn.label}-${idx}`}
                    href={resolveButtonHref(btn.target, btn.url)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/35 bg-white/15 px-5 py-3 text-xs font-semibold text-white backdrop-blur-sm hover:bg-white/25"
                  >
                    {btn.label}
                  </Link>
                ))}
                {business.contact_phone && (
                  <a
                    href={`tel:${business.contact_phone}`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-5 py-3 text-xs font-semibold text-white backdrop-blur-sm transition-transform hover:scale-[1.02]"
                  >
                    <Phone className="h-3.5 w-3.5" /> {business.contact_phone}
                  </a>
                )}
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {/* Fleet Catalog */}
      <main id="fleet" className="mx-auto max-w-full px-4 py-12 sm:px-8 lg:px-12 space-y-12">
        {/* AI-Generated Trust Stats Strip */}
        {!isEmbed && Array.isArray(cfg.stats) && cfg.stats.length > 0 && (
          <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {cfg.stats.map((st, idx) => (
              <motion.div
                key={`${st.label}-${idx}`}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: idx * 0.05 }}
                className="rounded-2xl border border-neutral-200 bg-white p-5 text-center shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
              >
                <p className="font-display text-2xl font-bold" style={{ color: accent }}>
                  {st.value}
                </p>
                <p className="mt-1 text-xs font-medium text-neutral-500">{st.label}</p>
              </motion.div>
            ))}
          </section>
        )}

        {/* AI-Generated Why Choose Us Highlights */}
        {!isEmbed && Array.isArray(cfg.highlights) && cfg.highlights.length > 0 && (
          <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {cfg.highlights.map((hl, idx) => (
              <motion.div
                key={`${hl.title}-${idx}`}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.3, delay: idx * 0.06 }}
                className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
              >
                <span
                  className="inline-flex h-8 w-8 items-center justify-center rounded-xl text-xs font-bold text-white"
                  style={{ backgroundColor: primary }}
                >
                  0{idx + 1}
                </span>
                <h3 className="mt-3 font-display text-base font-bold">{hl.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">{hl.desc}</p>
              </motion.div>
            ))}
          </section>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold">
              {business.name} Fleet ({filteredVehicles.length})
            </h2>
            <p className="text-xs text-neutral-500">
              Live synchronized availability · Instant digital agreements &amp; QR receipts
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Search vehicles..."
              className="rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-full border border-neutral-200 bg-white px-3.5 py-2 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900"
            >
              {categories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredVehicles.length === 0 ? (
          <div className="rounded-3xl border border-neutral-200 bg-white p-12 text-center dark:border-zinc-800 dark:bg-[#111113]">
            <Car className="mx-auto h-8 w-8 text-neutral-300" />
            <p className="mt-3 font-display text-base font-bold">No vehicles listed yet</p>
            <p className="mt-1 text-xs text-neutral-500">
              Check back soon or contact {business.name} directly for custom bookings.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredVehicles.map((v, idx) => (
              <motion.div
                key={v.id}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                transition={{ duration: 0.35, delay: Math.min(idx * 0.05, 0.25) }}
                whileHover={{ y: -4 }}
                className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-xs transition-shadow hover:shadow-lg dark:border-zinc-800 dark:bg-[#111113]"
              >
                <img
                  src={resolveMediaUrl(v.image_url) || v.image_url}
                  alt={v.title}
                  className="aspect-[16/10] w-full object-cover"
                />
                <div className="p-4 space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-neutral-500">
                      <span className="font-semibold">{v.category} · {v.city}</span>
                      <span className="inline-flex items-center gap-1 font-bold text-[#0A0A0A] dark:text-white">
                        <Star className="h-3 w-3 fill-current" /> {Number(v.rating_avg || 5).toFixed(1)}
                      </span>
                    </div>
                    <h3 className="mt-1 truncate font-display text-base font-bold">{v.title}</h3>
                  </div>

                  <div className="flex flex-wrap gap-2 text-[11px] text-neutral-500">
                    <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" /> {v.seats} seats</span>
                    <span className="inline-flex items-center gap-1"><Settings2 className="h-3 w-3" /> {v.transmission}</span>
                    <span className="inline-flex items-center gap-1"><Fuel className="h-3 w-3" /> {v.fuel_type}</span>
                  </div>

                  <div className="flex items-center justify-between border-t border-neutral-100 pt-3 dark:border-zinc-800">
                    <div>
                      <p className="font-display text-base font-bold tabular-nums">
                        {formatPrice(v.daily_rate_tzs)}
                        <span className="text-[11px] font-normal text-neutral-500"> / day</span>
                      </p>
                      {(v.hourly_rate_tzs || 0) > 0 && (
                        <p className="text-[10px] text-neutral-500">
                          or {formatPrice(v.hourly_rate_tzs || 0)}/hr
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openBookingModal(v)}
                      className="rounded-full px-4 py-2 text-xs font-bold text-white transition-transform hover:scale-[1.03] cursor-pointer"
                      style={{ backgroundColor: accent }}
                    >
                      {bookButtonLabel}
                    </button>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Business-Managed Verified Pro Drivers Section (Phase 4) */}
        {drivers.length > 0 && (
          <section id="drivers" className="pt-6 space-y-4">
            <div>
              <h2 className="font-display text-xl font-bold">
                Verified Professional Drivers ({drivers.length})
              </h2>
              <p className="text-xs text-neutral-500">
                Book a vetted {business.name} chauffeur by the hour or day for your own car or rental.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {drivers.map((d) => (
                <div
                  key={d.id}
                  className="flex items-center gap-3.5 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
                >
                  {resolveMediaUrl(d.profile_photo_url) ? (
                    <img
                      src={resolveMediaUrl(d.profile_photo_url)!}
                      alt={d.display_name}
                      className="h-14 w-14 rounded-2xl object-cover"
                    />
                  ) : (
                    <span
                      className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl font-display text-lg font-bold text-white"
                      style={{ backgroundColor: primary }}
                    >
                      {d.display_name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-sm font-bold">{d.display_name}</p>
                    <p className="text-[11px] text-neutral-500">
                      {d.city} · {d.years_experience} yrs exp · ★ {Number(d.rating_avg).toFixed(1)}
                    </p>
                    <p className="mt-1 text-xs font-bold tabular-nums">
                      {formatPrice(d.hourly_rate_tzs)}/hr · {formatPrice(d.daily_rate_tzs)}/day
                    </p>
                    <Link
                      href={user ? "/renter?tab=hire_driver" : `/b/${slug}/auth`}
                      className="mt-2 inline-block text-[11px] font-bold underline"
                      style={{ color: accent }}
                    >
                      Book Driver →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* AI-Generated How Booking Works */}
        {!isEmbed && Array.isArray(cfg.steps) && cfg.steps.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold">How Booking Works</h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {cfg.steps.map((st, idx) => (
                <div
                  key={`${st.title}-${idx}`}
                  className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
                >
                  <span className="font-mono text-xs font-bold" style={{ color: accent }}>
                    STEP {st.step || `0${idx + 1}`}
                  </span>
                  <h3 className="mt-2 font-display text-base font-bold">{st.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">{st.desc}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* AI-Generated Frequently Asked Questions */}
        {!isEmbed && Array.isArray(cfg.faqs) && cfg.faqs.length > 0 && (
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold">Frequently Asked Questions</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {cfg.faqs.map((faq, idx) => (
                <div
                  key={`${faq.q}-${idx}`}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
                >
                  <p className="font-display text-sm font-bold">{faq.q}</p>
                  <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">{faq.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* About & Contact Footer Section */}
        {!isEmbed && (
          <section className="mt-12 grid grid-cols-1 gap-6 rounded-3xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113] md:grid-cols-2">
            <div>
              <h3 className="font-display text-base font-bold">About {business.name}</h3>
              <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                {cfg.aboutText || business.description || `${business.name} provides reliable verified vehicles in ${business.city}.`}
              </p>
              {cfg.termsText && (
                <p className="mt-3 text-[11px] text-neutral-500">
                  <strong>Rental Terms:</strong> {cfg.termsText}
                </p>
              )}
            </div>
            <div className="space-y-2 text-xs">
              <h3 className="font-display text-base font-bold">Contact &amp; Locations</h3>
              <p className="flex items-center gap-2 text-neutral-600 dark:text-zinc-400">
                <MapPin className="h-3.5 w-3.5" /> {(business.operating_locations || [business.city]).join(", ")}
              </p>
              {business.contact_phone && (
                <p className="flex items-center gap-2 text-neutral-600 dark:text-zinc-400">
                  <Phone className="h-3.5 w-3.5" /> {business.contact_phone}
                </p>
              )}
              {business.contact_email && (
                <p className="flex items-center gap-2 text-neutral-600 dark:text-zinc-400">
                  <Mail className="h-3.5 w-3.5" /> {business.contact_email}
                </p>
              )}
              {cfg.showPoweredBy !== false && (
                <p className="pt-3 text-[11px] text-neutral-400">
                  Powered by{" "}
                  <Link href="/" className="font-semibold underline">
                    MyRydeLink
                  </Link>{" "}
                  Centralized Booking Engine
                </p>
              )}
            </div>
          </section>
        )}
      </main>

      {/* Centralized White-Label Booking Modal */}
      <AnimatePresence>
      {selectedVehicle && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.2 }}
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl border border-neutral-200 bg-white p-5 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]"
          >
            <div className="flex items-center justify-between border-b border-neutral-100 pb-3 dark:border-zinc-800">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Direct Booking · {business.name}
                </p>
                <h3 className="truncate font-display text-base font-bold">{selectedVehicle.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVehicle(null)}
                className="rounded-full p-1.5 text-neutral-400 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {availability && (availability.booked_ranges.length > 0 || availability.blocked_dates.length > 0) && (
              <div className="mt-3 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                <p className="flex items-center gap-1 font-bold">
                  <Calendar className="h-3.5 w-3.5" /> Unavailable Dates
                </p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {availability.booked_ranges.map((r, i) => (
                    <span key={`r-${i}`} className="rounded bg-white px-1.5 py-0.5 font-mono text-[10px] dark:bg-zinc-900">
                      {r.start_date} → {r.end_date}
                    </span>
                  ))}
                  {availability.blocked_dates.map((b) => (
                    <span key={b.id} className="rounded bg-red-100 px-1.5 py-0.5 font-mono text-[10px] text-red-700 dark:bg-red-950 dark:text-red-300">
                      Blocked: {b.start_date} → {b.end_date}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {createdBooking ? (
              <div className="mt-5 space-y-3 rounded-2xl bg-emerald-50 p-4 text-xs text-emerald-950 dark:bg-emerald-950/30 dark:text-emerald-200">
                <p className="flex items-center gap-1.5 text-sm font-bold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  Reservation Sent · {createdBooking.booking_ref}
                </p>
                <p>
                  {business.name} has been notified. Open your trip page to sign the digital agreement, submit direct payment, and view your Handover PIN.
                </p>
                <Link
                  href={`/renter/trips/${createdBooking.id}`}
                  className="inline-block rounded-full px-4 py-2 font-semibold text-white"
                  style={{ backgroundColor: accent }}
                >
                  Open Trip &amp; Agreement →
                </Link>
              </div>
            ) : (
              <form onSubmit={handleBook} className="mt-4 space-y-3.5 text-xs">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="font-medium text-neutral-500">
                    Pickup Date
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>
                  <label className="font-medium text-neutral-500">
                    Return Date
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>
                </div>

                {(selectedVehicle.pricing_modes?.length || 0) > 1 && (
                  <div className="space-y-2 rounded-xl bg-neutral-50 p-3 dark:bg-zinc-900">
                    <div className="flex flex-wrap gap-1.5">
                      {(selectedVehicle.pricing_modes || ["daily"]).map((m) => {
                        const meta = PRICING_MODE_OPTIONS.find((o) => o.id === m);
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPricingMode(m as PricingModeId)}
                            className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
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
                      <input
                        type="number"
                        min={selectedVehicle.min_hours || 1}
                        value={estimatedHours}
                        onChange={(e) => setEstimatedHours(Math.max(selectedVehicle.min_hours || 1, Number(e.target.value)))}
                        placeholder="Estimated hours"
                        className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    )}
                    {pricingMode === "per_km" && (
                      <div className="space-y-2">
                        <input
                          type="number"
                          min={1}
                          value={estimatedKm}
                          onChange={(e) => setEstimatedKm(Math.max(1, Number(e.target.value)))}
                          placeholder="Estimated distance (km)"
                          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                        <input
                          value={cargoPickup}
                          onChange={(e) => setCargoPickup(e.target.value)}
                          placeholder="Pickup address / street (Moving & Cargo)"
                          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                        <input
                          value={cargoDest}
                          onChange={(e) => setCargoDest(e.target.value)}
                          placeholder="Destination address / area"
                          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                        />
                        <input
                          value={cargoLoadDesc}
                          onChange={(e) => setCargoLoadDesc(e.target.value)}
                          placeholder="Load / furniture details (e.g., 2BR furniture, boxes)"
                          className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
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
                  placeholder="Optional pickup notes..."
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />

                <div className="flex items-center justify-between rounded-xl bg-neutral-50 px-3.5 py-2.5 dark:bg-zinc-900">
                  <span className="text-neutral-500">Estimated Total (incl. Deposit)</span>
                  <strong className="font-display text-sm tabular-nums">{formatPrice(estimatedTotal)}</strong>
                </div>

                {bookError && <p className="font-medium text-red-600">{bookError}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl py-3 text-xs font-bold text-white cursor-pointer"
                  style={{ backgroundColor: accent }}
                >
                  {user ? (submitting ? "Submitting..." : "Confirm Reservation Request") : "Sign In to Book"}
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
