"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Share2,
  MessageSquare,
  ShieldCheck,
  MapPin,
  Globe,
  Users,
  Fuel,
  Settings2,
  Check,
  Star,
  Calendar,
  Clock,
} from "lucide-react";
import {
  apiFetch,
  Booking,
  FALLBACK_VEHICLES,
  resolveMediaUrl,
  Vehicle,
  VehicleAvailabilityResponse,
} from "@/lib/api";
import { PRICING_MODE_OPTIONS, type PricingModeId } from "@/lib/vehicleOptions";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { useAuth } from "@/lib/auth";
import { ChatDrawer } from "@/components/ChatDrawer";
import { ShareModal } from "@/components/ShareModal";

const CITIES = ["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"];
const PAYMENT_RAILS = ["M-Pesa", "Mixx by Yas", "Airtel Money", "Bank Transfer", "Corporate LPO"];

function addDaysISO(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().split("T")[0];
}

function addDaysFromISO(baseIso: string, offset: number): string {
  const d = new Date(`${baseIso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return addDaysISO(offset);
  d.setDate(d.getDate() + offset);
  return d.toISOString().split("T")[0];
}

export default function VehicleDetailPage() {
  const params = useParams();
  const router = useRouter();
  const slug = String(params?.slug || "");
  const { lang, t } = useI18n();
  const { formatPrice } = useCurrency();
  const { user, token } = useAuth();

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  const [startDate, setStartDate] = useState(addDaysISO(2));
  const [endDate, setEndDate] = useState(addDaysISO(5));
  const [pickupCity, setPickupCity] = useState("Dar es Salaam");
  const [dropoffCity, setDropoffCity] = useState("Dar es Salaam");
  const [rentalMode, setRentalMode] = useState<"self_drive" | "chauffeur">("self_drive");
  const [pricingMode, setPricingMode] = useState<PricingModeId>("daily");
  const [estimatedHours, setEstimatedHours] = useState<number>(3);
  const [estimatedKm, setEstimatedKm] = useState<number>(25);
  const [availability, setAvailability] = useState<VehicleAvailabilityResponse | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [paymentMethod, setPaymentMethod] = useState("M-Pesa");
  const [lpoRef, setLpoRef] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);

  useEffect(() => {
    if (!slug) return;
    apiFetch<Vehicle>(`/api/vehicles/${slug}`)
      .then((data) => {
        setVehicle(data);
        setPickupCity(data.city);
        setDropoffCity(data.city);
        if (data.rental_mode === "chauffeur") setRentalMode("chauffeur");
        if (data.is_currently_rented && data.next_available_date) {
          setStartDate(data.next_available_date);
          setEndDate(addDaysFromISO(data.next_available_date, 3));
        }
        const modes = data.pricing_modes?.length ? data.pricing_modes : ["daily"];
        setPricingMode((modes[0] as PricingModeId) || "daily");
        if (data.min_hours && data.min_hours > 0) setEstimatedHours(data.min_hours);
        apiFetch<VehicleAvailabilityResponse>(`/api/vehicles/${data.id}/availability`)
          .then(setAvailability)
          .catch(() => {});
      })
      .catch(() => {
        const fb = FALLBACK_VEHICLES.find((v) => v.slug === slug) || FALLBACK_VEHICLES[0];
        setVehicle(fb);
        setPickupCity(fb.city);
        setDropoffCity(fb.city);
        if (fb.rental_mode === "chauffeur") setRentalMode("chauffeur");
      })
      .finally(() => setLoading(false));
  }, [slug]);

  const days = useMemo(() => {
    const s = new Date(startDate).getTime();
    const e = new Date(endDate).getTime();
    const diff = Math.round((e - s) / (1000 * 60 * 60 * 24));
    return diff > 0 ? diff : 1;
  }, [startDate, endDate]);

  const pricing = useMemo(() => {
    if (!vehicle) return { base: 0, chauffeur: 0, addons: 0, oneWay: 0, deposit: 0, total: 0 };
    let base = days * vehicle.daily_rate_tzs;
    if (pricingMode === "hourly" && vehicle.hourly_rate_tzs) {
      const hrs = Math.max(vehicle.min_hours || 1, estimatedHours || 1);
      base = hrs * vehicle.hourly_rate_tzs;
    } else if (pricingMode === "per_km" && vehicle.per_km_rate_tzs) {
      const km = Math.max(1, estimatedKm || 1);
      base = (vehicle.base_trip_fee_tzs || 0) + km * vehicle.per_km_rate_tzs;
    } else if (days >= 7 && vehicle.weekly_rate_tzs) {
      const weeks = Math.floor(days / 7);
      const rem = days % 7;
      base = weeks * vehicle.weekly_rate_tzs + rem * vehicle.daily_rate_tzs;
    }
    const chauffeur =
      rentalMode === "chauffeur" && vehicle.rental_mode !== "chauffeur"
        ? days * vehicle.chauffeur_daily_tzs
        : 0;
    const addons = vehicle.addons
      .filter((a) => selectedAddons.includes(a.id))
      .reduce((sum, a) => sum + (a.pricing_type === "daily" ? a.price_tzs * days : a.price_tzs), 0);
    const oneWay = dropoffCity !== pickupCity ? vehicle.one_way_fee_tzs : 0;
    const deposit = vehicle.deposit_tzs;
    return { base, chauffeur, addons, oneWay, deposit, total: base + chauffeur + addons + oneWay + deposit };
  }, [vehicle, days, pricingMode, estimatedHours, estimatedKm, rentalMode, selectedAddons, pickupCity, dropoffCity]);

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle) return;
    if (!user || !token) {
      router.push(`/auth?next=/cars/${vehicle.slug}`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const booking = await apiFetch<Booking>(
        "/api/bookings",
        {
          method: "POST",
          body: JSON.stringify({
            vehicle_id: vehicle.id,
            start_date: startDate,
            end_date: endDate,
            pickup_city: pickupCity,
            dropoff_city: dropoffCity,
            rental_mode: rentalMode,
            pricing_mode: pricingMode,
            estimated_hours: pricingMode === "hourly" ? Math.max(vehicle.min_hours || 1, estimatedHours) : undefined,
            estimated_km: pricingMode === "per_km" ? Math.max(1, estimatedKm) : undefined,
            channel: "marketplace",
            intended_zone: vehicle.operating_zone,
            cross_border_requested: false,
            addon_ids: selectedAddons,
            payment_method: paymentMethod,
            corporate_lpo_ref: lpoRef.trim() || null,
            notes: notes.trim() || null,
          }),
        },
        token
      );
      setCreatedBooking(booking);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit booking");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !vehicle) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="h-[480px] animate-pulse rounded-3xl bg-neutral-100 dark:bg-zinc-900" />
      </div>
    );
  }

  const hostName = vehicle.owner.business_name || vehicle.owner.full_name;
  const description = lang === "sw" ? vehicle.description_sw : vehicle.description_en;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          href="/explore"
          className="inline-flex items-center gap-2 text-sm font-medium text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          {t.detail.backToFleet}
        </Link>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShareOpen(true)}
            className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
            {t.detail.shareBtn}
          </button>

          {user?.id !== vehicle.owner_id && (
            <button
              onClick={() => {
                if (!user) router.push(`/auth?next=/cars/${vehicle.slug}`);
                else setChatOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {t.detail.chatOwner}
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900">
            <img src={resolveMediaUrl(vehicle.image_url) || vehicle.image_url} alt={vehicle.title} className="aspect-[16/10] w-full object-cover" />
          </div>

          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[#0A0A0A] px-3 py-1 font-semibold text-white dark:bg-white dark:text-[#0A0A0A]">
                {vehicle.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-neutral-600 dark:border-zinc-800 dark:text-zinc-300">
                <MapPin className="h-3 w-3" />
                {vehicle.city}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 font-semibold dark:border-zinc-800">
                <Star className="h-3 w-3 fill-current" />
                {Number(vehicle.rating_avg).toFixed(2)} ({vehicle.trips_count} {t.card.trips})
              </span>
            </div>

            <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em]">
              {vehicle.title}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-zinc-400">
              {description}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { icon: Users, label: `${vehicle.seats} ${t.card.seats}` },
              { icon: Settings2, label: vehicle.transmission },
              { icon: Fuel, label: vehicle.fuel_type },
              { icon: Globe, label: vehicle.year.toString() },
            ].map((s, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-xs font-medium dark:border-zinc-800 dark:bg-[#111113]"
              >
                <s.icon className="h-4 w-4" />
                <span>{s.label}</span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold">{t.detail.complianceTitle}</h2>
              <span className="inline-flex items-center gap-1 text-xs font-semibold">
                <ShieldCheck className="h-4 w-4" />
                {t.detail.verifiedHost}: {hostName}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                  {t.detail.operatingZone}
                </p>
                <p className="mt-1 text-sm font-semibold">{vehicle.operating_zone}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                  {t.detail.crossBorder}
                </p>
                <p className="mt-1 text-sm font-semibold">
                  {vehicle.cross_border_allowed ? t.detail.allowed : t.detail.domesticOnly}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                  {t.detail.insurance}
                </p>
                <p className="mt-1 text-sm font-semibold">{vehicle.insurance_type}</p>
                {vehicle.insurance_expires_at && (
                  <p className="text-[11px] text-neutral-500">
                    {t.detail.validUntil} {vehicle.insurance_expires_at}
                  </p>
                )}
              </div>
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-500">
                  {t.detail.latra}
                </p>
                <p className="mt-1 text-sm font-semibold">Active & Verified</p>
                {vehicle.latra_expires_at && (
                  <p className="text-[11px] text-neutral-500">
                    {t.detail.validUntil} {vehicle.latra_expires_at}
                  </p>
                )}
              </div>
            </div>
          </div>

          {vehicle.features.length > 0 && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
              <h2 className="font-display text-base font-semibold">{t.detail.featuresTitle}</h2>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {vehicle.features.map((f) => (
                  <div key={f} className="flex items-center gap-2 text-sm text-neutral-600 dark:text-zinc-300">
                    <Check className="h-4 w-4" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {vehicle.addons.length > 0 && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
              <h2 className="font-display text-base font-semibold">{t.detail.addonsTitle}</h2>
              <div className="mt-4 space-y-2.5">
                {vehicle.addons.map((a) => {
                  const checked = selectedAddons.includes(a.id);
                  return (
                    <label
                      key={a.id}
                      className={`flex items-center justify-between rounded-xl border p-3.5 transition-colors cursor-pointer ${
                        checked
                          ? "border-[#0A0A0A] bg-neutral-100 dark:border-white dark:bg-zinc-800"
                          : "border-neutral-200 bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleAddon(a.id)}
                          className="h-4 w-4 accent-[#0A0A0A]"
                        />
                        <span className="text-sm font-medium">
                          {lang === "sw" ? a.name_sw : a.name_en}
                        </span>
                      </div>
                      <span className="text-xs font-semibold tabular-nums">
                        +{formatPrice(a.price_tzs)}{" "}
                        <span className="font-normal text-neutral-500">
                          {a.pricing_type === "daily" ? t.card.perDay : ""}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Sticky Booking Card */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111113]">
            <div className="flex items-baseline justify-between border-b border-neutral-100 pb-4 dark:border-zinc-800">
              <div>
                <span className="font-display text-2xl font-bold tracking-[-0.02em] tabular-nums">
                  {formatPrice(vehicle.daily_rate_tzs)}
                </span>
                <span className="ml-1 text-xs text-neutral-500">{t.card.perDay}</span>
              </div>
              <span className="text-xs font-medium text-neutral-500">
                {vehicle.is_currently_rented ? "Early / Advance Booking" : t.detail.bookingCardTitle}
              </span>
            </div>

            {vehicle.is_currently_rented && vehicle.current_rental_end_date && (
              <div className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold">
                    <Clock className="h-3.5 w-3.5 text-amber-600" />
                    Currently Rented Out
                  </span>
                  <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                    {vehicle.remaining_rental_days === 0
                      ? "Due Back Today"
                      : `${vehicle.remaining_rental_days} day(s) left`}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  Booked through <strong>{vehicle.current_rental_end_date}</strong>. Available starting{" "}
                  <strong>{vehicle.next_available_date}</strong> — you can reserve early for dates starting{" "}
                  <strong>{vehicle.next_available_date}</strong>!
                </p>
              </div>
            )}

            {vehicle.booked_ranges && vehicle.booked_ranges.length > 0 && (
              <div className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 space-y-1.5">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  <Calendar className="h-3 w-3" /> Upcoming Booked Dates
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {vehicle.booked_ranges.map((r, i) => (
                    <span
                      key={i}
                      className="rounded-lg border border-neutral-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      {r.start_date} → {r.end_date}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {availability && availability.blocked_dates.length > 0 && (
              <div className="mt-3 rounded-2xl border border-red-200 bg-red-50/70 p-3 text-[11px] dark:border-red-900/50 dark:bg-red-950/25 space-y-1.5">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-red-600 dark:text-red-400">
                  <Calendar className="h-3 w-3" /> Owner Blocked Dates
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {availability.blocked_dates.map((b) => (
                    <span
                      key={b.id}
                      className="rounded-lg border border-red-200 bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-red-700 dark:border-red-900 dark:bg-zinc-950 dark:text-red-300"
                    >
                      {b.start_date} → {b.end_date}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {createdBooking ? (
              <div className="mt-6 rounded-2xl border border-neutral-300 bg-neutral-50 p-5 text-sm dark:border-zinc-700 dark:bg-zinc-900">
                <p className="font-semibold">
                  {t.detail.bookingSuccess}{" "}
                  <span className="font-mono">{createdBooking.booking_ref}</span>
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Sent to owner for approval. Track live status, sign the agreement, and confirm payment in your Trip page.
                </p>
                {createdBooking.handover_pin && (
                  <p className="mt-2 text-xs">
                    {t.bookings.handoverPinLabel}:{" "}
                    <strong className="font-mono text-base">{createdBooking.handover_pin}</strong>
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`/renter/trips/${createdBooking.id}`}
                    className="rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                  >
                    Open Trip &amp; Approval →
                  </Link>
                  <Link
                    href="/renter?tab=bookings"
                    className="rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700"
                  >
                    {t.detail.viewBookings}
                  </Link>
                  <button
                    onClick={() => setChatOpen(true)}
                    className="rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    {t.detail.chatOwner}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBook} className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col text-xs font-medium text-neutral-500">
                    {t.detail.pickupDate}
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                      className="mt-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>
                  <label className="flex flex-col text-xs font-medium text-neutral-500">
                    {t.detail.returnDate}
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                      className="mt-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col text-xs font-medium text-neutral-500">
                    {t.detail.pickupCity}
                    <select
                      value={pickupCity}
                      onChange={(e) => setPickupCity(e.target.value)}
                      className="mt-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    >
                      {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="flex flex-col text-xs font-medium text-neutral-500">
                    {t.detail.dropoffCity}
                    <select
                      value={dropoffCity}
                      onChange={(e) => setDropoffCity(e.target.value)}
                      className="mt-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    >
                      {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                </div>

                {(vehicle.pricing_modes?.length || 0) > 1 && (
                  <div className="space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                    <span className="block text-[11px] font-semibold text-neutral-500">
                      Pricing Option
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(vehicle.pricing_modes || ["daily"]).map((m) => {
                        const meta = PRICING_MODE_OPTIONS.find((o) => o.id === m);
                        const active = pricingMode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPricingMode(m as PricingModeId)}
                            className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer ${
                              active
                                ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                                : "border-neutral-200 bg-white text-neutral-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                            }`}
                          >
                            {meta ? (lang === "sw" ? meta.labelSw : meta.labelEn) : m}
                          </button>
                        );
                      })}
                    </div>

                    {pricingMode === "hourly" && (
                      <label className="block text-[11px] font-medium text-neutral-500">
                        Estimated Hours (min {vehicle.min_hours || 1} hr · {formatPrice(vehicle.hourly_rate_tzs || 0)}/hr)
                        <input
                          type="number"
                          min={vehicle.min_hours || 1}
                          value={estimatedHours}
                          onChange={(e) => setEstimatedHours(Math.max(vehicle.min_hours || 1, Number(e.target.value)))}
                          className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                        />
                      </label>
                    )}

                    {pricingMode === "per_km" && (
                      <label className="block text-[11px] font-medium text-neutral-500">
                        Estimated Distance in km ({formatPrice(vehicle.per_km_rate_tzs || 0)}/km
                        {vehicle.base_trip_fee_tzs ? ` + ${formatPrice(vehicle.base_trip_fee_tzs)} base fee` : ""})
                        <input
                          type="number"
                          min={1}
                          value={estimatedKm}
                          onChange={(e) => setEstimatedKm(Math.max(1, Number(e.target.value)))}
                          className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                        />
                      </label>
                    )}
                  </div>
                )}

                {vehicle.rental_mode === "both" && (
                  <div>
                    <span className="text-xs font-medium text-neutral-500">{t.detail.rentalMode}</span>
                    <div className="mt-1.5 grid grid-cols-2 gap-2">
                      {(["self_drive", "chauffeur"] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setRentalMode(m)}
                          className={`rounded-xl border px-3 py-2 text-xs font-semibold cursor-pointer ${
                            rentalMode === m
                              ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                              : "border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                          }`}
                        >
                          {m === "self_drive" ? t.hero.selfDrive : t.hero.chauffeur}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="flex flex-col text-xs font-medium text-neutral-500">
                  {t.detail.paymentMethod}
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="mt-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  >
                    {PAYMENT_RAILS.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>

                {paymentMethod === "Corporate LPO" && (
                  <label className="flex flex-col text-xs font-medium text-neutral-500">
                    {t.detail.lpoRef}
                    <input
                      type="text"
                      value={lpoRef}
                      onChange={(e) => setLpoRef(e.target.value)}
                      placeholder="LPO-2026-00412"
                      className="mt-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                    />
                  </label>
                )}

                <label className="flex flex-col text-xs font-medium text-neutral-500">
                  {t.detail.notes}
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={t.detail.notesPlaceholder}
                    className="mt-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </label>

                <div className="space-y-2 rounded-2xl bg-neutral-50 p-4 text-xs dark:bg-zinc-900">
                  <div className="flex justify-between text-neutral-500">
                    <span>
                      {pricingMode === "hourly"
                        ? `Hourly rental (${Math.max(vehicle.min_hours || 1, estimatedHours)} hrs)`
                        : pricingMode === "per_km"
                        ? `Moving / Distance (${Math.max(1, estimatedKm)} km)`
                        : `${t.detail.baseRental} (${days} ${t.detail.days})`}
                    </span>
                    <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.base)}</span>
                  </div>
                  {pricing.chauffeur > 0 && (
                    <div className="flex justify-between text-neutral-500">
                      <span>{t.detail.chauffeurFee}</span>
                      <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.chauffeur)}</span>
                    </div>
                  )}
                  {pricing.addons > 0 && (
                    <div className="flex justify-between text-neutral-500">
                      <span>{t.detail.addonsFee}</span>
                      <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.addons)}</span>
                    </div>
                  )}
                  {pricing.oneWay > 0 && (
                    <div className="flex justify-between text-neutral-500">
                      <span>{t.detail.oneWayFee}</span>
                      <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.oneWay)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-500">
                    <span>{t.detail.refundableDeposit}</span>
                    <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.deposit)}</span>
                  </div>
                  <div className="flex justify-between border-t border-neutral-200 pt-2.5 text-sm font-bold dark:border-zinc-800">
                    <span>{t.detail.totalDue}</span>
                    <span className="tabular-nums">{formatPrice(pricing.total)}</span>
                  </div>
                </div>

                {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#0A0A0A] py-3.5 text-sm font-semibold text-white transition-opacity hover:opacity-85 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  {user ? (submitting ? "..." : t.detail.bookNow) : t.detail.signInToBook}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <ChatDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        peerId={vehicle.owner_id}
        peerName={hostName}
        contextLabel={`${vehicle.title} (${vehicle.city})`}
      />
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title={vehicle.title}
        slug={vehicle.slug}
        priceText={`${formatPrice(vehicle.daily_rate_tzs)} ${t.card.perDay}`}
      />
    </div>
  );
}
