"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  MessageSquare,
  ShieldCheck,
  MapPin,
  Globe,
  Users,
  Fuel,
  Settings2,
  Check,
  Star,
  ReceiptText,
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
import { PRICING_MODE_OPTIONS, VEHICLE_USE_CASES, type PricingModeId } from "@/lib/vehicleOptions";
import { hasRoleEnabled } from "@/components/RoleSwitcher";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { useAuth } from "@/lib/auth";
import { ChatDrawer } from "@/components/ChatDrawer";
import { ReceiptModal } from "@/components/receipts/ReceiptModal";

const CITIES = ["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"];
const MOBILE_MONEY_PROVIDERS = ["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa"] as const;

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

export default function RenterVehiclePreviewPage() {
  const params = useParams();
  const router = useRouter();
  const slug = String(params?.slug || "");
  const { lang, t } = useI18n();
  const { formatPrice } = useCurrency();
  const { user, token, loading: authLoading } = useAuth();

  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [activePhoto, setActivePhoto] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [chatOpen, setChatOpen] = useState(false);

  const [startDate, setStartDate] = useState(addDaysISO(1));
  const [endDate, setEndDate] = useState(addDaysISO(4));
  const [pickupCity, setPickupCity] = useState("Dar es Salaam");
  const [dropoffCity, setDropoffCity] = useState("Dar es Salaam");
  const [rentalMode, setRentalMode] = useState<"self_drive" | "chauffeur">("self_drive");
  const [pricingMode, setPricingMode] = useState<PricingModeId>("daily");
  const [estimatedHours, setEstimatedHours] = useState<number>(3);
  const [estimatedKm, setEstimatedKm] = useState<number>(25);
  const [availability, setAvailability] = useState<VehicleAvailabilityResponse | null>(null);
  const [crossBorderRequested, setCrossBorderRequested] = useState(false);
  const [coDriverName, setCoDriverName] = useState("");
  const [coDriverLicence, setCoDriverLicence] = useState("");
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"MOBILE_MONEY" | "CASH">("MOBILE_MONEY");
  const [mobileMoneyProvider, setMobileMoneyProvider] = useState<string>("M-Pesa");
  const [ownerPayInfo, setOwnerPayInfo] = useState<{
    configured: boolean;
    account_holder_name: string;
    mobile_money_provider: string;
    mobile_money_number_masked?: string | null;
    default_payment_method: string;
    verification_status: string;
  } | null>(null);
  const [lpoRef, setLpoRef] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdBooking, setCreatedBooking] = useState<Booking | null>(null);
  const [showReceipt, setShowReceipt] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.replace(`/auth?next=/renter/vehicles/${slug}`);
      return;
    }
    if (!hasRoleEnabled(user, "individual")) {
      router.replace(hasRoleEnabled(user, "business") ? "/owner" : "/driver");
    }
  }, [authLoading, user, router, slug]);

  useEffect(() => {
    if (!slug) return;
    apiFetch<Vehicle>(`/api/vehicles/${slug}`, {}, token || undefined)
      .then((data) => {
        setVehicle(data);
        setActivePhoto(data.image_url);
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
        apiFetch<VehicleAvailabilityResponse>(`/api/vehicles/${data.id}/availability`, {}, token || undefined)
          .then(setAvailability)
          .catch(() => {});
      })
      .catch(() => {
        const fb = FALLBACK_VEHICLES.find((v) => v.slug === slug) || FALLBACK_VEHICLES[0];
        setVehicle(fb);
        setActivePhoto(fb.image_url);
        setPickupCity(fb.city);
        setDropoffCity(fb.city);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => {
    if (!token || !vehicle?.owner_id) return;
    apiFetch<{
      configured: boolean;
      account_holder_name: string;
      mobile_money_provider: string;
      mobile_money_number_masked?: string | null;
      default_payment_method: string;
      verification_status: string;
    }>(`/api/payments/owner/${vehicle.owner_id}/public`, {}, token)
      .then((pInfo) => {
        setOwnerPayInfo(pInfo);
        if (pInfo.mobile_money_provider) setMobileMoneyProvider(pInfo.mobile_money_provider);
      })
      .catch(() => {});
  }, [token, vehicle?.owner_id]);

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

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle || !token) return;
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
            cross_border_requested: crossBorderRequested,
            addon_ids: selectedAddons,
            payment_method: paymentMethod,
            mobile_money_provider: paymentMethod === "MOBILE_MONEY" ? mobileMoneyProvider : undefined,
            corporate_lpo_ref: lpoRef.trim() || null,
            co_driver_name: coDriverName.trim() || null,
            co_driver_licence: coDriverLicence.trim() || null,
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
      <div className="min-h-screen bg-[#FAFAFA] p-8 dark:bg-[#09090B]">
        <div className="mx-auto max-w-6xl h-[480px] animate-pulse rounded-3xl bg-neutral-200 dark:bg-zinc-900" />
      </div>
    );
  }

  const hostName = vehicle.owner.business_name || vehicle.owner.full_name;
  const gallery = Array.from(new Set([vehicle.image_url, ...(vehicle.gallery_urls || [])].filter(Boolean)));
  const description = lang === "sw" ? vehicle.description_sw : vehicle.description_en;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Dedicated Renter Portal Top Bar — stays inside /renter/ experience */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/90 px-4 py-3.5 backdrop-blur-md dark:border-zinc-800 dark:bg-[#09090B]/90 sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/renter"
              className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-neutral-50 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Fleet
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {user?.id !== vehicle.owner_id && (
              <button
                onClick={() => setChatOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Chat Owner
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-8 sm:px-8 lg:grid-cols-12">
        {/* Vehicle Gallery & Details */}
        <div className="space-y-6 lg:col-span-7">
          <div className="overflow-hidden rounded-3xl border border-neutral-200 bg-neutral-100 dark:border-zinc-800 dark:bg-zinc-900">
            <img
              src={resolveMediaUrl(activePhoto || vehicle.image_url) || activePhoto || vehicle.image_url}
              alt={vehicle.title}
              className="aspect-[16/10] w-full object-cover"
            />
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((url) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setActivePhoto(url)}
                  className={`h-16 w-24 shrink-0 overflow-hidden rounded-xl border-2 transition-all cursor-pointer ${
                    activePhoto === url
                      ? "border-[#0A0A0A] dark:border-white"
                      : "border-transparent opacity-65 hover:opacity-100"
                  }`}
                >
                  <img src={resolveMediaUrl(url) || url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full bg-[#0A0A0A] px-3 py-1 font-semibold text-white dark:bg-white dark:text-[#0A0A0A]">
                {vehicle.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 dark:border-zinc-800">
                <MapPin className="h-3 w-3" /> {vehicle.city}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 font-semibold dark:border-zinc-800">
                <Star className="h-3 w-3 fill-current" /> {Number(vehicle.rating_avg).toFixed(2)} ({vehicle.trips_count} trips)
              </span>
            </div>
            <h1 className="mt-3 font-display text-3xl font-semibold tracking-[-0.03em]">
              {vehicle.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600 dark:text-zinc-400">
              {description}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { icon: Users, label: `${vehicle.seats} seats` },
              { icon: Settings2, label: vehicle.transmission },
              { icon: Fuel, label: vehicle.fuel_type },
              { icon: Globe, label: String(vehicle.year) },
            ].map((s, idx) => (
              <div
                key={idx}
                className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3.5 py-3 text-xs font-medium dark:border-zinc-800 dark:bg-[#111113]"
              >
                <s.icon className="h-4 w-4" />
                <span>{s.label}</span>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold">Owner Profile & Vehicle Compliance</h2>
              <span className="inline-flex items-center gap-1 text-xs font-semibold">
                <ShieldCheck className="h-4 w-4 text-emerald-500" /> {hostName}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                <p className="text-[10px] uppercase tracking-wider text-neutral-500">Permitted Zone</p>
                <p className="mt-1 font-semibold">{vehicle.operating_zone}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                <p className="text-[10px] uppercase tracking-wider text-neutral-500">Tanzania Travel Area</p>
                <p className="mt-1 font-semibold">
                  {vehicle.travel_scope === "CITY_ONLY"
                    ? `${vehicle.city} Only`
                    : vehicle.travel_scope === "INCLUDE_REGIONS"
                    ? `Only: ${(vehicle.allowed_regions || []).join(", ") || vehicle.city}`
                    : vehicle.travel_scope === "EXCLUDE_REGIONS"
                    ? `All TZ except: ${(vehicle.excluded_regions || []).join(", ") || "None"}`
                    : "All 27 Tanzania Regions"}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                <p className="text-[10px] uppercase tracking-wider text-neutral-500">Cross-Border COMESA</p>
                <p className="mt-1 font-semibold">
                  {vehicle.cross_border_allowed ? "Eligible (East Africa)" : "Tanzania Domestic Only"}
                </p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                <p className="text-[10px] uppercase tracking-wider text-neutral-500">Insurance</p>
                <p className="mt-1 font-semibold">{vehicle.insurance_type}</p>
              </div>
              <div className="rounded-xl bg-neutral-50 p-3.5 dark:bg-zinc-900">
                <p className="text-[10px] uppercase tracking-wider text-neutral-500">LATRA Licence</p>
                <p className="mt-1 font-semibold">
                  Active {vehicle.latra_expires_at ? `until ${vehicle.latra_expires_at}` : ""}
                </p>
              </div>
            </div>
          </div>

          {vehicle.addons.length > 0 && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
              <h2 className="font-display text-sm font-semibold">{t.detail.addonsTitle}</h2>
              <div className="mt-3 space-y-2">
                {vehicle.addons.map((a) => {
                  const checked = selectedAddons.includes(a.id);
                  return (
                    <label
                      key={a.id}
                      className={`flex items-center justify-between rounded-xl border p-3 text-xs cursor-pointer ${
                        checked
                          ? "border-[#0A0A0A] bg-neutral-100 dark:border-white dark:bg-zinc-800"
                          : "border-neutral-200 bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 font-medium">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedAddons((prev) =>
                              prev.includes(a.id) ? prev.filter((x) => x !== a.id) : [...prev, a.id]
                            )
                          }
                          className="h-4 w-4 accent-[#0A0A0A]"
                        />
                        {lang === "sw" ? a.name_sw : a.name_en}
                      </span>
                      <span className="font-semibold tabular-nums">
                        +{formatPrice(a.price_tzs)} {a.pricing_type === "daily" ? "/day" : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {vehicle.features.length > 0 && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
              <h2 className="font-display text-sm font-semibold">Included Features</h2>
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-neutral-600 dark:text-zinc-300">
                {vehicle.features.map((f) => (
                  <span key={f} className="inline-flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5" /> {f}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Booking Calculator Card */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 rounded-3xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="flex items-baseline justify-between border-b border-neutral-100 pb-4 dark:border-zinc-800">
              <div>
                <span className="font-display text-2xl font-bold tabular-nums">
                  {formatPrice(vehicle.daily_rate_tzs)}
                </span>
                <span className="ml-1 text-xs text-neutral-500">/ day</span>
              </div>
              <span className="text-xs text-neutral-500">
                {vehicle.is_currently_rented ? "Early / Advance Booking" : "Reserve inside Portal"}
              </span>
            </div>

            {/* Live Occupancy & Early Booking Notice */}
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
                  <strong>{vehicle.next_available_date}</strong> — you can reserve early below!
                </p>
              </div>
            )}

            {vehicle.booked_ranges && vehicle.booked_ranges.length > 0 && (
              <div className="mt-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 text-[11px] dark:border-zinc-800 dark:bg-zinc-900 space-y-1.5">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  <Calendar className="h-3 w-3" /> Reserved Windows (Select Free Dates)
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
                  <Calendar className="h-3 w-3" /> Owner Unavailable / Blocked Dates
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

            {/* Owner Summary Strip */}
            <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              {resolveMediaUrl(vehicle.owner.avatar_url) ? (
                <img
                  src={resolveMediaUrl(vehicle.owner.avatar_url)!}
                  alt={hostName}
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0A0A0A] text-[11px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                  {hostName.charAt(0).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{hostName}</p>
                <p className="truncate text-[10px] text-neutral-500">
                  {vehicle.owner.verification_status} · {vehicle.owner.city || vehicle.city}
                </p>
              </div>
            </div>

            {createdBooking ? (
              <div className="mt-5 rounded-2xl border border-neutral-200 bg-neutral-50 p-5 text-xs dark:border-zinc-800 dark:bg-zinc-900">
                <p className="text-sm font-semibold">
                  Booking Request Submitted · <span className="font-mono">{createdBooking.booking_ref}</span>
                </p>
                {createdBooking.handover_pin && (
                  <p className="mt-2">
                    Your 6-Digit Handover PIN:{" "}
                    <strong className="font-mono text-base">{createdBooking.handover_pin}</strong>
                  </p>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <Link
                    href={`/renter/trips/${createdBooking.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                  >
                    Open Trip &amp; Agreement →
                  </Link>
                  <button
                    type="button"
                    onClick={() => setShowReceipt(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2 font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    <ReceiptText className="h-3.5 w-3.5" /> Receipt
                  </button>
                  <Link
                    href="/renter?tab=bookings"
                    className="rounded-full border border-neutral-300 px-4 py-2 font-semibold dark:border-zinc-700"
                  >
                    My Trips
                  </Link>
                  <button
                    onClick={() => setChatOpen(true)}
                    className="rounded-full border border-neutral-300 px-4 py-2 font-semibold dark:border-zinc-700 cursor-pointer"
                  >
                    Message Owner
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleBook} className="mt-5 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-medium text-neutral-500">
                    Pickup Date
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>
                  <label className="text-xs font-medium text-neutral-500">
                    Return Date
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      required
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="text-xs font-medium text-neutral-500">
                    Pickup City
                    <select
                      value={pickupCity}
                      onChange={(e) => setPickupCity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                  <label className="text-xs font-medium text-neutral-500">
                    Drop-off City
                    <select
                      value={dropoffCity}
                      onChange={(e) => setDropoffCity(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      {CITIES.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </label>
                </div>

                {/* Flexible Pricing Mode Selector (when owner enables hourly or per_km) */}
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
                  <div className="grid grid-cols-2 gap-2">
                    {(["self_drive", "chauffeur"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setRentalMode(m)}
                        className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                          rentalMode === m
                            ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                            : "border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400"
                        }`}
                      >
                        {m === "self_drive" ? "Self-Drive" : "With Chauffeur"}
                      </button>
                    ))}
                  </div>
                )}

                {/* Direct Payment Method Selector (Mobile Money to Owner vs Cash) */}
                <div className="space-y-2.5">
                  <span className="block text-xs font-medium text-neutral-500">
                    Direct Payment Method (Paid Directly to Vehicle Owner)
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: "MOBILE_MONEY", label: "Mobile Money", sub: "M-Pesa · Airtel · Yas · HaloPesa" },
                        { id: "CASH", label: "Cash Direct", sub: "Pay owner in person" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setPaymentMethod(opt.id)}
                        className={`rounded-xl border p-2.5 text-left transition-all cursor-pointer ${
                          paymentMethod === opt.id
                            ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                            : "border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                        }`}
                      >
                        <p className="text-xs font-bold">{opt.label}</p>
                        <p className="mt-0.5 text-[10px] opacity-75">{opt.sub}</p>
                      </button>
                    ))}
                  </div>

                  {paymentMethod === "MOBILE_MONEY" ? (
                    <div className="space-y-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                      <div className="grid grid-cols-2 gap-1.5">
                        {MOBILE_MONEY_PROVIDERS.map((prov) => (
                          <button
                            key={prov}
                            type="button"
                            onClick={() => setMobileMoneyProvider(prov)}
                            className={`rounded-lg border py-1.5 text-[11px] font-semibold cursor-pointer ${
                              mobileMoneyProvider === prov
                                ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                                : "border-neutral-200 bg-white text-neutral-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                            }`}
                          >
                            {prov}
                          </button>
                        ))}
                      </div>
                      {ownerPayInfo && (
                        <p className="text-[11px] text-neutral-500">
                          Owner registered: <strong className="text-[#0A0A0A] dark:text-white">{ownerPayInfo.account_holder_name}</strong> ·{" "}
                          <strong>{ownerPayInfo.mobile_money_provider}</strong> ({ownerPayInfo.mobile_money_number_masked || "shown after booking"}).
                          Full payment number &amp; copy instructions unlock on your Trip page immediately.
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-[11px] text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                      Cash is paid directly to the vehicle owner. The owner confirms physical receipt in MyRydeLink to issue your verifiable digital receipt.
                    </p>
                  )}
                </div>

                {vehicle.cross_border_allowed && (
                  <label className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={crossBorderRequested}
                      onChange={(e) => setCrossBorderRequested(e.target.checked)}
                      className="h-4 w-4 accent-[#0A0A0A]"
                    />
                    Request COMESA Cross-Border Authorization Letter
                  </label>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={coDriverName}
                    onChange={(e) => setCoDriverName(e.target.value)}
                    placeholder="Co-driver name (optional)"
                    className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <input
                    value={coDriverLicence}
                    onChange={(e) => setCoDriverLicence(e.target.value)}
                    placeholder="Co-driver licence #"
                    className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>

                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional trip details or pickup instructions..."
                  className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                />

                <div className="space-y-1.5 rounded-2xl bg-neutral-50 p-4 text-xs dark:bg-zinc-900">
                  <div className="flex justify-between text-neutral-500">
                    <span>
                      {pricingMode === "hourly"
                        ? `Hourly rental (${Math.max(vehicle.min_hours || 1, estimatedHours)} hrs)`
                        : pricingMode === "per_km"
                        ? `Moving / Distance (${Math.max(1, estimatedKm)} km)`
                        : `Base rental (${days} days)`}
                    </span>
                    <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.base)}</span>
                  </div>
                  {pricing.chauffeur > 0 && (
                    <div className="flex justify-between text-neutral-500">
                      <span>Chauffeur allowance</span>
                      <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.chauffeur)}</span>
                    </div>
                  )}
                  {pricing.addons > 0 && (
                    <div className="flex justify-between text-neutral-500">
                      <span>Trip add-ons</span>
                      <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.addons)}</span>
                    </div>
                  )}
                  {pricing.oneWay > 0 && (
                    <div className="flex justify-between text-neutral-500">
                      <span>One-way fee</span>
                      <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.oneWay)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-neutral-500">
                    <span>Refundable deposit</span>
                    <span className="font-semibold text-[#0A0A0A] dark:text-white tabular-nums">{formatPrice(pricing.deposit)}</span>
                  </div>
                  <div className="flex justify-between border-t border-neutral-200 pt-2 text-sm font-bold dark:border-zinc-800">
                    <span>Total</span>
                    <span className="tabular-nums">{formatPrice(pricing.total)}</span>
                  </div>
                </div>

                {error && <p className="text-xs text-red-600">{error}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-[#0A0A0A] py-3.5 text-sm font-semibold text-white hover:opacity-85 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  {submitting ? "Submitting..." : "Submit Booking Request"}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <ChatDrawer
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        peerId={vehicle.owner_id}
        peerName={hostName}
        contextLabel={`${vehicle.title} (${vehicle.city})`}
      />

      <ReceiptModal
        booking={showReceipt ? createdBooking : null}
        onClose={() => setShowReceipt(false)}
      />
    </div>
  );
}
