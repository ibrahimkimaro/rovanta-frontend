"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Award,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Flag,
  Languages,
  Loader2,
  MapPin,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import { apiFetch, getApiUrl, Vehicle } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { useI18n } from "@/lib/i18n";
import {
  BOOKING_TYPES,
  CustomerVehicle,
  DriverEstimateResult,
  PublicDriverProfile,
} from "@/lib/driverApi";
import { InteractiveRouteMap, MapPoint } from "@/components/maps/InteractiveRouteMap";

interface HireDriverWizardProps {
  onBooked?: (bookingId: string) => void;
}

const VEHICLE_CATEGORIES = ["SUV", "Sedan", "Hatchback", "Luxury", "4x4", "Pickup", "Van"];
const PAYMENT_METHODS = ["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa", "Bank Transfer", "Cash"];
const HIRE_DRAFT_STORAGE_KEY = "rovanta_hire_driver_draft_v1";

function resolveUrl(url?: string | null): string | null {
  if (!url) return null;
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/images/")) return url;
  return `${getApiUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function HireDriverWizard({ onBooked }: HireDriverWizardProps) {
  const router = useRouter();
  const { user, token } = useAuth();
  const { formatPrice } = useCurrency();
  const { lang } = useI18n();
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showAuthGate, setShowAuthGate] = useState(false);
  const [restoredDraftBanner, setRestoredDraftBanner] = useState(false);
  const draftRestoredRef = useRef(false);

  // Step 1: Booking Type, Schedule & Map Route
  const [bookingType, setBookingType] = useState<string>("ONE_WAY");
  const [bookingDate, setBookingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [pickupTime, setPickupTime] = useState("18:30");
  const [durationHours, setDurationHours] = useState(3);

  const [pinMode, setPinMode] = useState<"pickup" | "destination" | "stop">("pickup");
  const [pickup, setPickup] = useState<MapPoint>({
    lat: -6.7484,
    lng: 39.2779,
    address: "Masaki / Slipway, Dar es Salaam",
  });
  const [destination, setDestination] = useState<MapPoint>({
    lat: -6.8141,
    lng: 39.2896,
    address: "Dar es Salaam CBD / Serena Hotel",
  });
  const [pickupCity, setPickupCity] = useState("Dar es Salaam");
  const [destCity, setDestCity] = useState("Dar es Salaam");
  const [pickupLandmark, setPickupLandmark] = useState("");
  const [pickupInstructions, setPickupInstructions] = useState("");
  const [destInstructions, setDestInstructions] = useState("");
  const [stops, setStops] = useState<MapPoint[]>([]);
  const [handoverToRecipient, setHandoverToRecipient] = useState(false);
  const [recipientName, setRecipientName] = useState("");
  const [recipientPhone, setRecipientPhone] = useState("");
  const [emergencyName, setEmergencyName] = useState(user?.emergency_contact_name || "");
  const [emergencyPhone, setEmergencyPhone] = useState(user?.emergency_contact_phone || "");

  // Step 2: Customer Vehicle Selection / Registration
  const [myVehicles, setMyVehicles] = useState<CustomerVehicle[]>([]);
  const [fleetVehicles, setFleetVehicles] = useState<Vehicle[]>([]);
  const [loadingVehicles, setLoadingVehicles] = useState(false);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [addingNewVehicle, setAddingNewVehicle] = useState(!token);
  const [vMake, setVMake] = useState("");
  const [vModel, setVModel] = useState("");
  const [vYear, setVYear] = useState(2020);
  const [vPlate, setVPlate] = useState("");
  const [vColor, setVColor] = useState("Silver");
  const [vCategory, setVCategory] = useState("SUV");
  const [vTransmission, setVTransmission] = useState<"Automatic" | "Manual">("Automatic");
  const [vFuelType, setVFuelType] = useState("Petrol");
  const [vFuelLevel, setVFuelLevel] = useState("3/4 (75%)");
  const [vOdometer, setVOdometer] = useState(45000);
  const [vPhotos, setVPhotos] = useState<string[]>([]);
  const [vInstructions, setVInstructions] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const vPhotoRef = useRef<HTMLInputElement | null>(null);

  // Step 3: Driver Discovery (Auto-Match vs Manual Selection)
  const [discoveryMode, setDiscoveryMode] = useState<"AUTO_MATCH" | "MANUAL">("MANUAL");
  const [drivers, setDrivers] = useState<PublicDriverProfile[]>([]);
  const [loadingDrivers, setLoadingDrivers] = useState(false);
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [inspectDriver, setInspectDriver] = useState<PublicDriverProfile | null>(null);
  const [filterLang, setFilterLang] = useState("All");

  // Step 4: Pricing Estimate & Payment Method
  const [estimate, setEstimate] = useState<DriverEstimateResult | null>(null);
  const [paymentMethod, setPaymentMethod] = useState("M-Pesa");

  // Restore saved guest booking draft after Sign In / Register redirect
  useEffect(() => {
    if (draftRestoredRef.current || typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(HIRE_DRAFT_STORAGE_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as Record<string, unknown>;
      draftRestoredRef.current = true;
      if (typeof d.bookingType === "string") setBookingType(d.bookingType);
      if (typeof d.bookingDate === "string") setBookingDate(d.bookingDate);
      if (typeof d.pickupTime === "string") setPickupTime(d.pickupTime);
      if (typeof d.durationHours === "number") setDurationHours(d.durationHours);
      if (d.pickup && typeof d.pickup === "object") setPickup(d.pickup as MapPoint);
      if (d.destination && typeof d.destination === "object") setDestination(d.destination as MapPoint);
      if (typeof d.pickupCity === "string") setPickupCity(d.pickupCity);
      if (typeof d.destCity === "string") setDestCity(d.destCity);
      if (typeof d.pickupLandmark === "string") setPickupLandmark(d.pickupLandmark);
      if (typeof d.pickupInstructions === "string") setPickupInstructions(d.pickupInstructions);
      if (typeof d.destInstructions === "string") setDestInstructions(d.destInstructions);
      if (Array.isArray(d.stops)) setStops(d.stops as MapPoint[]);
      if (typeof d.handoverToRecipient === "boolean") setHandoverToRecipient(d.handoverToRecipient);
      if (typeof d.recipientName === "string") setRecipientName(d.recipientName);
      if (typeof d.recipientPhone === "string") setRecipientPhone(d.recipientPhone);
      if (typeof d.emergencyName === "string") setEmergencyName(d.emergencyName);
      if (typeof d.emergencyPhone === "string") setEmergencyPhone(d.emergencyPhone);
      if (typeof d.vMake === "string") setVMake(d.vMake);
      if (typeof d.vModel === "string") setVModel(d.vModel);
      if (typeof d.vYear === "number") setVYear(d.vYear);
      if (typeof d.vPlate === "string") setVPlate(d.vPlate);
      if (typeof d.vColor === "string") setVColor(d.vColor);
      if (typeof d.vCategory === "string") setVCategory(d.vCategory);
      if (d.vTransmission === "Manual" || d.vTransmission === "Automatic") setVTransmission(d.vTransmission);
      if (typeof d.vFuelType === "string") setVFuelType(d.vFuelType);
      if (typeof d.vFuelLevel === "string") setVFuelLevel(d.vFuelLevel);
      if (typeof d.vOdometer === "number") setVOdometer(d.vOdometer);
      if (typeof d.vInstructions === "string") setVInstructions(d.vInstructions);
      if (d.vMake || d.vPlate) setAddingNewVehicle(true);
      if (d.discoveryMode === "AUTO_MATCH" || d.discoveryMode === "MANUAL") setDiscoveryMode(d.discoveryMode);
      if (typeof d.selectedDriverId === "string") setSelectedDriverId(d.selectedDriverId);
      if (typeof d.paymentMethod === "string") setPaymentMethod(d.paymentMethod);
      setStep(4);
      setRestoredDraftBanner(true);
    } catch {
      // ignore corrupted draft
    }
  }, []);

  const saveGuestDraft = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        HIRE_DRAFT_STORAGE_KEY,
        JSON.stringify({
          bookingType,
          bookingDate,
          pickupTime,
          durationHours,
          pickup,
          destination,
          pickupCity,
          destCity,
          pickupLandmark,
          pickupInstructions,
          destInstructions,
          stops,
          handoverToRecipient,
          recipientName,
          recipientPhone,
          emergencyName,
          emergencyPhone,
          vMake,
          vModel,
          vYear,
          vPlate,
          vColor,
          vCategory,
          vTransmission,
          vFuelType,
          vFuelLevel,
          vOdometer,
          vInstructions,
          discoveryMode,
          selectedDriverId,
          paymentMethod,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [
    bookingType, bookingDate, pickupTime, durationHours, pickup, destination,
    pickupCity, destCity, pickupLandmark, pickupInstructions, destInstructions,
    stops, handoverToRecipient, recipientName, recipientPhone, emergencyName,
    emergencyPhone, vMake, vModel, vYear, vPlate, vColor, vCategory,
    vTransmission, vFuelType, vFuelLevel, vOdometer, vInstructions,
    discoveryMode, selectedDriverId, paymentMethod,
  ]);

  // Sync user emergency contact once
  useEffect(() => {
    if (user?.emergency_contact_name && !emergencyName) setEmergencyName(user.emergency_contact_name);
    if (user?.emergency_contact_phone && !emergencyPhone) setEmergencyPhone(user.emergency_contact_phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Load saved customer vehicles (+ owner fleet vehicles if Car Owner)
  const loadMyVehicles = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    setLoadingVehicles(true);
    try {
      const [rows, ownerCars] = await Promise.all([
        apiFetch<CustomerVehicle[]>("/api/drivers/my-vehicles", {}, activeToken),
        user?.account_type === "business"
          ? apiFetch<Vehicle[]>("/api/vehicles?mine=true", {}, activeToken).catch(() => [])
          : Promise.resolve([] as Vehicle[]),
      ]);
      setMyVehicles(rows);
      setFleetVehicles(ownerCars);
      if (rows.length > 0 && !selectedVehicleId && !draftRestoredRef.current) {
        setSelectedVehicleId(rows[0].id);
        setAddingNewVehicle(false);
      } else if (rows.length === 0) {
        setAddingNewVehicle(true);
      }
    } catch {
      // handled gracefully
    } finally {
      setLoadingVehicles(false);
    }
  }, [selectedVehicleId, user?.account_type]);

  const applyFleetVehicle = (fv: Vehicle) => {
    setAddingNewVehicle(true);
    setSelectedVehicleId(null);
    setVMake(fv.make || "");
    setVModel(fv.model || "");
    setVYear(fv.year || 2020);
    setVPlate((fv.plate_number || "").toUpperCase());
    setVCategory(fv.category || "SUV");
    setVTransmission(fv.transmission === "Manual" ? "Manual" : "Automatic");
    setVFuelType(fv.fuel_type || "Petrol");
    setVOdometer(fv.odometer_km || 0);
    if (fv.image_url) setVPhotos([fv.image_url]);
  };

  const hasToken = Boolean(token);
  useEffect(() => {
    if (hasToken) loadMyVehicles();
  }, [hasToken, loadMyVehicles]);

  const activeVehicleTransmission = useMemo(() => {
    if (!addingNewVehicle && selectedVehicleId) {
      const found = myVehicles.find((v) => v.id === selectedVehicleId);
      if (found) return found.transmission;
    }
    return vTransmission;
  }, [addingNewVehicle, selectedVehicleId, myVehicles, vTransmission]);

  // Fetch live estimate whenever route or booking type changes
  useEffect(() => {
    let alive = true;
    apiFetch<DriverEstimateResult>("/api/drivers/estimate", {
      method: "POST",
      body: JSON.stringify({
        booking_type: bookingType,
        pickup_lat: pickup.lat,
        pickup_lng: pickup.lng,
        dest_lat: destination.lat,
        dest_lng: destination.lng,
        stops: stops.map((s, idx) => ({ lat: s.lat, lng: s.lng, address: s.address || `Stop ${idx + 1}` })),
        duration_hours: durationHours,
      }),
    })
      .then((res) => {
        if (alive) setEstimate(res);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [bookingType, pickup.lat, pickup.lng, destination.lat, destination.lng, stops, durationHours]);

  // Discover verified available drivers matching transmission & location
  const loadDrivers = useCallback(async () => {
    setLoadingDrivers(true);
    try {
      const qs = new URLSearchParams({
        transmission: activeVehicleTransmission,
        booking_type: bookingType,
        pickup_lat: String(pickup.lat),
        pickup_lng: String(pickup.lng),
        dest_lat: String(destination.lat),
        dest_lng: String(destination.lng),
        duration_hours: String(durationHours),
        stops_count: String(stops.length),
      });
      if (filterLang !== "All") qs.set("language", filterLang);
      const rawList = await apiFetch<PublicDriverProfile[]>(`/api/drivers/discover?${qs.toString()}`);
      const list = user?.id ? rawList.filter((d) => d.driver_user_id !== user.id) : rawList;
      setDrivers(list);
      if (list.length > 0 && (!selectedDriverId || selectedDriverId === user?.id)) {
        setSelectedDriverId(list[0].driver_user_id);
      }
    } catch {
      setDrivers([]);
    } finally {
      setLoadingDrivers(false);
    }
  }, [
    activeVehicleTransmission,
    bookingType,
    pickup.lat,
    pickup.lng,
    destination.lat,
    destination.lng,
    durationHours,
    stops.length,
    filterLang,
    selectedDriverId,
    user?.id,
  ]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  const handleUploadVehiclePhoto = async (file: File) => {
    if (!tokenRef.current) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/uploads/vehicle-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${tokenRef.current}` },
        body: fd,
      });
      if (!res.ok) throw new Error("Could not upload vehicle photo");
      const data = (await res.json()) as { url: string };
      setVPhotos((prev) => [...prev, data.url]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleConfirmBooking = async () => {
    setError(null);
    const usingInlineVehicle = addingNewVehicle || myVehicles.length === 0;
    if (handoverToRecipient && (!recipientName.trim() || !recipientPhone.trim())) {
      setError("Recipient full name and phone number are required when handing over to another person.");
      setStep(1);
      return;
    }
    if (usingInlineVehicle && (!vMake.trim() || !vModel.trim() || !vPlate.trim())) {
      setError("Please fill in your vehicle Make, Model, and Registration Plate Number.");
      setStep(2);
      return;
    }
    if (discoveryMode === "MANUAL" && !selectedDriverId) {
      setError("Select a preferred driver or switch to Auto-Match.");
      setStep(3);
      return;
    }

    const activeToken = tokenRef.current;
    if (!activeToken) {
      saveGuestDraft();
      setShowAuthGate(true);
      return;
    }

    setSubmitting(true);
    try {
      const created = await apiFetch<{ id: string }>(
        "/api/driver-bookings",
        {
          method: "POST",
          body: JSON.stringify({
            booking_type: bookingType,
            discovery_mode: discoveryMode,
            preferred_driver_id: discoveryMode === "MANUAL" ? selectedDriverId : undefined,
            customer_vehicle_id: !addingNewVehicle ? selectedVehicleId : undefined,
            inline_vehicle: addingNewVehicle
              ? {
                  make: vMake.trim(),
                  model: vModel.trim(),
                  year: Number(vYear) || 2020,
                  plate_number: vPlate.trim().toUpperCase(),
                  color: vColor.trim() || "Silver",
                  category: vCategory,
                  transmission: vTransmission,
                  fuel_type: vFuelType,
                  current_fuel_level: vFuelLevel,
                  odometer_km: Number(vOdometer) || 0,
                  photos: vPhotos,
                  special_instructions: vInstructions.trim() || undefined,
                  save_to_account: true,
                }
              : undefined,
            booking_date: bookingDate,
            pickup_time: pickupTime,
            duration_hours: Number(durationHours) || 2,
            pickup_lat: pickup.lat,
            pickup_lng: pickup.lng,
            pickup_address: pickup.address || `${pickup.lat}, ${pickup.lng}`,
            pickup_city: pickupCity,
            pickup_landmark: pickupLandmark.trim() || undefined,
            pickup_instructions: pickupInstructions.trim() || undefined,
            dest_lat: destination.lat,
            dest_lng: destination.lng,
            dest_address: destination.address || `${destination.lat}, ${destination.lng}`,
            dest_city: destCity,
            dest_instructions: destInstructions.trim() || undefined,
            stops: stops.map((s, idx) => ({
              lat: s.lat,
              lng: s.lng,
              address: s.address || `Stop ${idx + 1}`,
              label: `Stop ${idx + 1}`,
            })),
            handover_to_recipient: handoverToRecipient,
            recipient_name: handoverToRecipient ? recipientName.trim() : undefined,
            recipient_phone: handoverToRecipient ? recipientPhone.trim() : undefined,
            emergency_contact_name: emergencyName.trim() || undefined,
            emergency_contact_phone: emergencyPhone.trim() || undefined,
            payment_method: paymentMethod,
          }),
        },
        activeToken
      );

      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(HIRE_DRAFT_STORAGE_KEY);
      }
      if (onBooked) {
        onBooked(created.id);
      } else {
        router.push(`/renter/driver-trips/${created.id}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create driver booking");
    } finally {
      setSubmitting(false);
    }
  };

  const selectedVehicleObj = !addingNewVehicle
    ? myVehicles.find((v) => v.id === selectedVehicleId) || null
    : null;
  const selectedDriverObj =
    discoveryMode === "MANUAL"
      ? drivers.find((d) => d.driver_user_id === selectedDriverId) || null
      : null;

  const mapDrivers = useMemo(
    () =>
      drivers
        .filter((d) => d.approx_lat != null && d.approx_lng != null)
        .map((d) => ({
          id: d.driver_user_id,
          name: d.display_name,
          lat: d.approx_lat!,
          lng: d.approx_lng!,
          rating: d.rating_avg,
          etaMinutes: d.eta_minutes,
          selected: discoveryMode === "MANUAL" && selectedDriverId === d.driver_user_id,
        })),
    [drivers, discoveryMode, selectedDriverId]
  );

  const STEPS = [
    { n: 1 as const, label: lang === "sw" ? "Njia na Ramani" : "Route & Map" },
    { n: 2 as const, label: lang === "sw" ? "Gari Lako" : "Your Vehicle" },
    { n: 3 as const, label: lang === "sw" ? "Chagua Dereva" : "Choose Driver" },
    { n: 4 as const, label: lang === "sw" ? "Thibitisha" : "Confirm & Book" },
  ];

  const activeStepMeta = STEPS.find((s) => s.n === step) || STEPS[0];
  const selectedBookingMeta = BOOKING_TYPES.find((bt) => bt.id === bookingType) || BOOKING_TYPES[0];

  return (
    <div className="space-y-5">
      {/* Stepper Header — Clean Numbered Circles on Mobile + Full Labels on Desktop */}
      <div className="rv-surface rounded-2xl border p-3.5 shadow-xs sm:p-4">
        <div className="grid grid-cols-4 gap-2">
          {STEPS.map((s) => {
            const active = step === s.n;
            const done = step > s.n;
            return (
              <button
                key={s.n}
                type="button"
                onClick={() => setStep(s.n)}
                aria-label={`${s.n}. ${s.label}`}
                className={`flex items-center justify-center gap-2 rounded-xl px-2 py-2 text-center transition-colors cursor-pointer sm:justify-start sm:px-2.5 sm:text-left ${
                  active
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : done
                    ? "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300"
                    : "text-neutral-500 hover:bg-neutral-100 dark:hover:bg-zinc-900"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold sm:h-5 sm:w-5 sm:text-[10px] ${
                    done
                      ? "bg-emerald-600 text-white"
                      : active
                      ? "bg-white/20 text-current"
                      : "border border-neutral-300 dark:border-zinc-700"
                  }`}
                >
                  {done ? <Check className="h-3 w-3" /> : s.n}
                </span>
                <span className="hidden truncate text-xs font-semibold sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>
        {/* Clean Mobile Active Step Caption (no ugly truncated text) */}
        <p className="mt-2 text-center text-[11px] font-semibold text-neutral-600 dark:text-zinc-300 sm:hidden">
          {lang === "sw"
            ? `Hatua ${activeStepMeta.n} kati ya 4 · ${activeStepMeta.label}`
            : `Step ${activeStepMeta.n} of 4 · ${activeStepMeta.label}`}
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      {/* ====================================================================
          STEP 1: SERVICE TYPE, SCHEDULE & INTERACTIVE PICKUP/DEST MAP
          ==================================================================== */}
      {step === 1 && (
        <div className="space-y-5">
          {/* Compact Driver Service Type Dropdown */}
          <section className="rv-surface rounded-2xl border p-4 shadow-xs sm:p-6 space-y-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                {lang === "sw" ? "Gari Lako · Dereva Mtaalamu Aliyethibitishwa" : "Your Car · Verified Professional Driver"}
              </p>
              <h2 className="mt-0.5 font-display text-lg font-bold">
                {lang === "sw" ? "1. Chagua Aina ya Huduma ya Dereva" : "1. Select Driver Service Type"}
              </h2>
            </div>

            <div className="space-y-1.5">
              <select
                value={bookingType}
                onChange={(e) => {
                  const val = e.target.value;
                  setBookingType(val);
                  if (val === "HALF_DAY") setDurationHours(5);
                  else if (val === "FULL_DAY") setDurationHours(10);
                  else if (val === "MULTI_STOP") setPinMode("stop");
                }}
                aria-label="Driver Service Type"
                className="h-11 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-sm font-semibold text-[#0A0A0A] outline-none transition-colors focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:focus:border-white cursor-pointer"
              >
                {BOOKING_TYPES.map((bt) => (
                  <option key={bt.id} value={bt.id}>
                    {bt.label} — {bt.hint}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-neutral-500 dark:text-zinc-400">
                {selectedBookingMeta.hint}
              </p>
            </div>

            {/* Dynamic Date / Time / Duration Inputs */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3 w-3" /> {lang === "sw" ? "Tarehe ya Safari *" : "Booking Date *"}
                </span>
                <input
                  type="date"
                  value={bookingDate}
                  min={new Date().toISOString().slice(0, 10)}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </label>
              <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" /> Pickup Time *
                </span>
                <input
                  type="time"
                  value={pickupTime}
                  onChange={(e) => setPickupTime(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </label>
              {(bookingType === "HOURLY" || bookingType === "HALF_DAY" || bookingType === "FULL_DAY" || bookingType === "SCHEDULED") && (
                <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                  Estimated Duration (Hours)
                  <input
                    type="number"
                    min={1}
                    max={48}
                    value={durationHours}
                    onChange={(e) => setDurationHours(Math.max(1, Number(e.target.value)))}
                    className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs font-bold text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                  />
                </label>
              )}
            </div>
          </section>

          {/* Interactive Map with Pickup, Destination & Stop Markers */}
          <section className="rv-surface rounded-2xl border p-4 shadow-xs sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold">Set Pickup &amp; Destination on Map</h3>
                <p className="text-xs text-neutral-500">
                  Choose a pin mode, search any Tanzania address, use GPS, or tap the map directly to place markers.
                </p>
              </div>
              {estimate && (
                <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  Est. {formatPrice(estimate.total_amount_tzs)} · {estimate.estimated_distance_km} km
                </span>
              )}
            </div>

            <InteractiveRouteMap
              pickup={pickup}
              destination={destination}
              stops={stops}
              availableDrivers={mapDrivers}
              activePinMode={pinMode}
              onActivePinModeChange={setPinMode}
              onSelectPickup={(pt) => {
                setPickup(pt);
                if (pt.address) {
                  const matchedCity = ["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"].find((c) =>
                    pt.address!.toLowerCase().includes(c.toLowerCase())
                  );
                  if (matchedCity) setPickupCity(matchedCity);
                }
              }}
              onSelectDestination={(pt) => {
                setDestination(pt);
                if (pt.address) {
                  const matchedCity = ["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"].find((c) =>
                    pt.address!.toLowerCase().includes(c.toLowerCase())
                  );
                  if (matchedCity) setDestCity(matchedCity);
                }
              }}
              onAddStop={(pt) => setStops((prev) => [...prev, pt])}
              onSelectDriver={(id) => {
                setDiscoveryMode("MANUAL");
                setSelectedDriverId(id);
              }}
              allowStops={bookingType === "MULTI_STOP" || stops.length > 0 || true}
            />

            {/* Pickup & Destination Address Fine-Tuning */}
            <div className="grid grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
              <div className="space-y-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-3.5">
                <p className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  <MapPin className="h-3.5 w-3.5" /> Pickup Details
                </p>
                <input
                  value={pickup.address || ""}
                  onChange={(e) => setPickup((p) => ({ ...p, address: e.target.value }))}
                  placeholder="Pickup street / building address"
                  className="h-9 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                />
                <input
                  value={pickupLandmark}
                  onChange={(e) => setPickupLandmark(e.target.value)}
                  placeholder="Nearby landmark (e.g., Main entrance, Gate B)"
                  className="h-9 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                />
                <input
                  value={pickupInstructions}
                  onChange={(e) => setPickupInstructions(e.target.value)}
                  placeholder="Special pickup instructions (optional)"
                  className="h-9 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                />
              </div>

              <div className="space-y-2.5 rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                <p className="flex items-center gap-1.5 text-xs font-bold">
                  <Flag className="h-3.5 w-3.5" /> Destination Details
                </p>
                <input
                  value={destination.address || ""}
                  onChange={(e) => setDestination((d) => ({ ...d, address: e.target.value }))}
                  placeholder="Destination street / hotel / residence"
                  className="h-9 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                />
                <input
                  value={destInstructions}
                  onChange={(e) => setDestInstructions(e.target.value)}
                  placeholder="Arrival / parking instructions (optional)"
                  className="h-9 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                />
                <label className="flex items-center gap-2 pt-0.5 text-xs font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={handoverToRecipient}
                    onChange={(e) => setHandoverToRecipient(e.target.checked)}
                    className="h-4 w-4 accent-[#0A0A0A]"
                  />
                  Hand over vehicle to another recipient at destination
                </label>
                {handoverToRecipient && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      required
                      value={recipientName}
                      onChange={(e) => setRecipientName(e.target.value)}
                      placeholder="Recipient full name *"
                      className="h-9 rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                    />
                    <input
                      required
                      value={recipientPhone}
                      onChange={(e) => setRecipientPhone(e.target.value)}
                      placeholder="Recipient phone *"
                      className="h-9 rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Added Stops List */}
            {stops.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-neutral-200 p-3 text-xs dark:border-zinc-800">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Intermediate Stops ({stops.length})
                </p>
                {stops.map((st, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-1.5 dark:bg-zinc-900">
                    <span className="truncate">
                      <strong className="text-sky-600">Stop {idx + 1}:</strong> {st.address || `${st.lat}, ${st.lng}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setStops((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Reused Customer Account Banner + Missing Emergency Contact Prompt */}
            {user && (
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-900 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Customer Account (Reused Automatically)
                    </span>
                    <p className="font-semibold">
                      {user.full_name} · {user.phone || "Add phone in Settings"} · {user.email}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" /> {user.verification_status}
                  </span>
                </div>
                {(!user.emergency_contact_name || !user.emergency_contact_phone) && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <input
                      value={emergencyName}
                      onChange={(e) => setEmergencyName(e.target.value)}
                      placeholder="Emergency contact name (saved to your profile)"
                      className="h-9 rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                    />
                    <input
                      value={emergencyPhone}
                      onChange={(e) => setEmergencyPhone(e.target.value)}
                      placeholder="Emergency contact phone (+255…)"
                      className="h-9 rounded-xl border border-neutral-200 bg-white px-3 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                Continue to Your Vehicle →
              </button>
            </div>
          </section>
        </div>
      )}

      {/* ====================================================================
          STEP 2: SELECT CUSTOMER'S OWN VEHICLE OR REGISTER ONE
          ==================================================================== */}
      {step === 2 && (
        <section className="rv-surface rounded-2xl border p-4 shadow-xs sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold">2. Which Vehicle Will the Driver Operate?</h2>
              <p className="text-xs text-neutral-500">
                The professional driver drives your personal or company vehicle (not a taxi). Select a saved vehicle or add one below.
              </p>
            </div>
            {myVehicles.length > 0 && (
              <button
                type="button"
                onClick={() => setAddingNewVehicle((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
              >
                {addingNewVehicle ? <Car className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {addingNewVehicle ? "Choose Saved Vehicle" : "Add Another Vehicle"}
              </button>
            )}
          </div>

          {fleetVehicles.length > 0 && (
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900 space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                Quick-Fill From Your Fleet Vehicles ({fleetVehicles.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {fleetVehicles.map((fv) => (
                  <button
                    key={fv.id}
                    type="button"
                    onClick={() => applyFleetVehicle(fv)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:hover:border-white cursor-pointer"
                  >
                    <Car className="h-3 w-3" />
                    {fv.year} {fv.make} {fv.model} ({fv.plate_number})
                  </button>
                ))}
              </div>
            </div>
          )}

          {loadingVehicles ? (
            <div className="flex items-center gap-2 py-8 text-xs text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading your vehicles…
            </div>
          ) : !addingNewVehicle && myVehicles.length > 0 ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {myVehicles.map((v) => {
                const chosen = selectedVehicleId === v.id;
                const img = resolveUrl(v.photos?.[0]);
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVehicleId(v.id)}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                      chosen
                        ? "border-[#0A0A0A] bg-neutral-50 ring-1 ring-[#0A0A0A] dark:border-white dark:bg-zinc-900 dark:ring-white"
                        : "border-neutral-200 hover:border-neutral-400 dark:border-zinc-800"
                    }`}
                  >
                    <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl bg-neutral-100 dark:bg-zinc-800">
                      {img ? (
                        <img src={img} alt={v.model} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-neutral-400">
                          <Car className="h-6 w-6" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-display text-sm font-bold">
                          {v.year} {v.make} {v.model}
                        </p>
                        {chosen && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />}
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
                        {v.plate_number} · {v.color}
                      </p>
                      <p className="mt-1 text-[11px] text-neutral-500">
                        {v.transmission} · {v.fuel_type} ({v.current_fuel_level}) · {v.odometer_km.toLocaleString()} km
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Make *
                <input
                  value={vMake}
                  onChange={(e) => setVMake(e.target.value)}
                  placeholder="e.g., Toyota"
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Model *
                <input
                  value={vModel}
                  onChange={(e) => setVModel(e.target.value)}
                  placeholder="e.g., Land Cruiser Prado"
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Registration Number *
                <input
                  value={vPlate}
                  onChange={(e) => setVPlate(e.target.value.toUpperCase())}
                  placeholder="e.g., T 614 DWR"
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs uppercase dark:border-zinc-800 dark:bg-zinc-900"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Vehicle Colour
                <input
                  value={vColor}
                  onChange={(e) => setVColor(e.target.value)}
                  placeholder="Pearl White / Black"
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Category
                <select
                  value={vCategory}
                  onChange={(e) => setVCategory(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {VEHICLE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Transmission *
                <select
                  value={vTransmission}
                  onChange={(e) => setVTransmission(e.target.value as "Automatic" | "Manual")}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <option value="Automatic">Automatic</option>
                  <option value="Manual">Manual</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Fuel Type
                <select
                  value={vFuelType}
                  onChange={(e) => setVFuelType(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {["Petrol", "Diesel", "Hybrid", "Electric"].map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Current Fuel Level
                <select
                  value={vFuelLevel}
                  onChange={(e) => setVFuelLevel(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {["Full (100%)", "3/4 (75%)", "Half (50%)", "1/4 (25%)", "Reserve (<15%)"].map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Current Odometer (km)
                <input
                  type="number"
                  min={0}
                  value={vOdometer}
                  onChange={(e) => setVOdometer(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Year
                <input
                  type="number"
                  min={1985}
                  max={2027}
                  value={vYear}
                  onChange={(e) => setVYear(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-600 dark:text-zinc-300 sm:col-span-2">
                Special Vehicle Instructions (immobilizer, push-start, parking quirks)
                <input
                  value={vInstructions}
                  onChange={(e) => setVInstructions(e.target.value)}
                  placeholder="e.g., Push-start fob; reverse camera activates automatically"
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </label>

              {/* Vehicle Photo Upload */}
              <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 p-3 dark:border-zinc-700 dark:bg-zinc-900">
                <input
                  ref={vPhotoRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadVehiclePhoto(f);
                    e.target.value = "";
                  }}
                />
                <div className="flex flex-wrap items-center gap-2">
                  {vPhotos.map((u, i) => (
                    <img
                      key={i}
                      src={resolveUrl(u) || u}
                      alt="Vehicle"
                      className="h-10 w-14 rounded-lg object-cover border border-neutral-200"
                    />
                  ))}
                  <span className="text-[11px] text-neutral-500">
                    {vPhotos.length > 0 ? `${vPhotos.length} photo(s) attached` : "Upload optional vehicle photo for handover reference"}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={uploadingPhoto}
                  onClick={() => vPhotoRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 bg-white px-3 py-1.5 text-[11px] font-semibold dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
                >
                  {uploadingPhoto ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
                  Upload Photo
                </button>
              </div>
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-full border border-neutral-200 px-5 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              Find Verified Drivers →
            </button>
          </div>
        </section>
      )}

      {/* ====================================================================
          STEP 3: VERIFIED DRIVER DISCOVERY (AUTO-MATCH OR MANUAL SELECTION)
          ==================================================================== */}
      {step === 3 && (
        <section className="rv-surface rounded-2xl border p-4 shadow-xs sm:p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold">3. Choose Discovery Mode &amp; Verified Driver</h2>
              <p className="text-xs text-neutral-500">
                Showing admin-verified drivers certified for <strong>{activeVehicleTransmission}</strong> transmission.
                Full verified identity &amp; contact card unlocks immediately when your driver accepts.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={filterLang}
                onChange={(e) => setFilterLang(e.target.value)}
                className="h-9 rounded-full border border-neutral-200 bg-neutral-50 px-3 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900"
              >
                <option value="All">All Languages</option>
                <option value="English">English</option>
                <option value="Swahili">Swahili</option>
                <option value="French">French</option>
              </select>
            </div>
          </div>

          {/* Auto-Match vs Manual Toggle */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setDiscoveryMode("MANUAL")}
              className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                discoveryMode === "MANUAL"
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border-neutral-200 bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900"
              }`}
            >
              <p className="flex items-center gap-1.5 text-xs font-bold">
                <UserCheck className="h-4 w-4" /> Manual Driver Selection
              </p>
              <p className={`mt-1 text-[11px] ${discoveryMode === "MANUAL" ? "opacity-80" : "text-neutral-500"}`}>
                Browse ratings, experience, licence classes, languages, and ETA to pick your preferred driver.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setDiscoveryMode("AUTO_MATCH")}
              className={`rounded-2xl border p-3.5 text-left transition-all cursor-pointer ${
                discoveryMode === "AUTO_MATCH"
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border-neutral-200 bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900"
              }`}
            >
              <p className="flex items-center gap-1.5 text-xs font-bold">
                <Sparkles className="h-4 w-4" /> Fastest Automatic Matching
              </p>
              <p className={`mt-1 text-[11px] ${discoveryMode === "AUTO_MATCH" ? "opacity-80" : "text-neutral-500"}`}>
                Broadcast instantly to all {drivers.length} nearby verified available drivers; first to accept is locked exclusively to you.
              </p>
            </button>
          </div>

          {/* Available Drivers List */}
          {loadingDrivers ? (
            <div className="flex items-center gap-2 py-8 text-xs text-neutral-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Finding verified available drivers…
            </div>
          ) : drivers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 p-8 text-center text-xs text-neutral-500 dark:border-zinc-700">
              No verified available drivers match those filters right now. Try switching to Auto-Match or clearing language filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {drivers.map((d) => {
                const chosen = discoveryMode === "MANUAL" && selectedDriverId === d.driver_user_id;
                const photo = resolveUrl(d.profile_photo_url);
                return (
                  <div
                    key={d.profile_id}
                    onClick={() => {
                      setDiscoveryMode("MANUAL");
                      setSelectedDriverId(d.driver_user_id);
                    }}
                    className={`rounded-2xl border p-4 transition-all cursor-pointer space-y-3 ${
                      chosen
                        ? "border-[#0A0A0A] bg-neutral-50 ring-1 ring-[#0A0A0A] dark:border-white dark:bg-zinc-900 dark:ring-white"
                        : "border-neutral-200 hover:border-neutral-400 dark:border-zinc-800"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                        {photo ? (
                          <img src={photo} alt={d.display_name} className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center font-display text-base font-bold">
                            {d.display_name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate font-display text-sm font-bold">{d.display_name}</p>
                          <span className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-amber-500">
                            <Star className="h-3.5 w-3.5 fill-current" />
                            {d.rating_avg.toFixed(2)}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-500">
                          {d.years_experience} yrs exp · {d.completed_bookings_count} completed trips · ETA ~{d.eta_minutes} min
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1">
                          {d.badges.slice(0, 3).map((b) => (
                            <span
                              key={b}
                              className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-300"
                            >
                              <ShieldCheck className="h-2.5 w-2.5" /> {b}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-neutral-600 dark:text-zinc-400">
                      <span>Licence: <strong>{d.licence_categories.join(", ")}</strong></span>
                      <span>Transmission: <strong className="capitalize">{d.transmission_capability}</strong></span>
                      <span className="inline-flex items-center gap-1">
                        <Languages className="h-3 w-3" /> {d.languages.join(", ")}
                      </span>
                    </div>

                    <div className="flex items-center justify-between border-t border-neutral-200 pt-2.5 dark:border-zinc-800">
                      <span className="font-display text-sm font-bold tabular-nums">
                        {formatPrice(d.estimated_price_tzs || estimate?.total_amount_tzs || 25000)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectDriver(d);
                          }}
                          className="rounded-full border border-neutral-300 px-3 py-1 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                        >
                          Profile &amp; Reviews
                        </button>
                        {chosen && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-bold text-white">
                            <Check className="h-3 w-3" /> Selected
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex justify-between pt-2">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-full border border-neutral-200 px-5 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
            >
              ← Back
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              Review Booking Summary →
            </button>
          </div>
        </section>
      )}

      {/* ====================================================================
          STEP 4: COMPLETE BOOKING SUMMARY & CONFIRMATION
          ==================================================================== */}
      {step === 4 && (
        <section className="rv-surface rounded-2xl border p-4 shadow-xs sm:p-6 space-y-5">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              Final Review Before Dispatch
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold">4. Confirm Professional Driver Booking</h2>
          </div>

          {restoredDraftBanner && user && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-800 dark:text-emerald-300">
              <span>
                <strong>Welcome back, {user.full_name}!</strong> Your selected route, vehicle, and driver were saved. Click{" "}
                <strong>Confirm &amp; Request Professional Driver</strong> below to dispatch now.
              </span>
              <button type="button" onClick={() => setRestoredDraftBanner(false)} className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {!user && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-900 dark:text-amber-200">
              <strong>Account required to dispatch a driver:</strong> You can freely plan your route, add your vehicle, and choose your preferred driver. When you click confirm, you&apos;ll sign in or create a free ROVANTA account and your selections will stay saved.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-7">
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900 space-y-2">
                <div className="flex justify-between gap-3">
                  <span className="text-neutral-500">Service Type</span>
                  <strong>{bookingType.replace(/_/g, " ")} ({bookingDate} at {pickupTime})</strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-neutral-500">Pickup Location</span>
                  <strong className="text-right">{pickup.address}</strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-neutral-500">Destination</span>
                  <strong className="text-right">{destination.address}</strong>
                </div>
                {stops.length > 0 && (
                  <div className="flex justify-between gap-3">
                    <span className="text-neutral-500">Intermediate Stops</span>
                    <strong>{stops.length} stop(s)</strong>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <span className="text-neutral-500">Your Vehicle</span>
                  <strong>
                    {selectedVehicleObj
                      ? `${selectedVehicleObj.year} ${selectedVehicleObj.make} ${selectedVehicleObj.model} (${selectedVehicleObj.plate_number} · ${selectedVehicleObj.transmission})`
                      : `${vYear} ${vMake} ${vModel} (${vPlate} · ${vTransmission})`}
                  </strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-neutral-500">Selected Driver</span>
                  <strong>
                    {discoveryMode === "AUTO_MATCH"
                      ? `Fastest Auto-Match (${drivers.length} verified drivers notified)`
                      : selectedDriverObj
                      ? `${selectedDriverObj.display_name} (★ ${selectedDriverObj.rating_avg.toFixed(1)} · ETA ~${selectedDriverObj.eta_minutes}m)`
                      : "Pending selection"}
                  </strong>
                </div>
                {handoverToRecipient && (
                  <div className="flex justify-between gap-3">
                    <span className="text-neutral-500">Authorized Recipient</span>
                    <strong>{recipientName} ({recipientPhone})</strong>
                  </div>
                )}
              </div>

              {/* Payment Method Selector */}
              <div className="space-y-2">
                <p className="text-xs font-bold">Preferred Payment Method</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PAYMENT_METHODS.map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                        paymentMethod === pm
                          ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                          : "border-neutral-200 bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900"
                      }`}
                    >
                      {pm}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-neutral-500">
                  No premature charges. Payment is confirmed after verified driver assignment &amp; trip settlement.
                </p>
              </div>
            </div>

            {/* Price Breakdown Card */}
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900 lg:col-span-5 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                  Estimated Fare Breakdown
                </p>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Base Driver Service</span>
                  <span className="font-semibold tabular-nums">{formatPrice(estimate?.base_fare_tzs || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Distance Fee ({estimate?.estimated_distance_km || 0} km)</span>
                  <span className="font-semibold tabular-nums">{formatPrice(estimate?.distance_fee_tzs || 0)}</span>
                </div>
                {(estimate?.stops_fee_tzs || 0) > 0 && (
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Extra Stops</span>
                    <span className="font-semibold tabular-nums">{formatPrice(estimate?.stops_fee_tzs || 0)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-neutral-200 pt-2.5 text-sm font-bold dark:border-zinc-800">
                  <span>Estimated Total</span>
                  <span className="font-display tabular-nums">{formatPrice(estimate?.total_amount_tzs || 0)}</span>
                </div>
              </div>

              <div className="rounded-xl border border-neutral-200 bg-white p-3 text-[11px] text-neutral-600 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300">
                <p className="font-bold text-[#0A0A0A] dark:text-white">Cancellation &amp; Safety Policy</p>
                <p className="mt-1">{estimate?.cancellation_policy || "Free cancellation before driver dispatch."}</p>
                <p className="mt-1 text-emerald-700 dark:text-emerald-400">
                  Includes digital before/after vehicle inspection, 6-digit Trip Start OTP, and live GPS tracking.
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200 pt-4 dark:border-zinc-800">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="rounded-full border border-neutral-200 px-5 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
            >
              ← Back
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={handleConfirmBooking}
              className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-7 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
              {user ? "Confirm & Request Professional Driver" : "Continue to Sign In / Create Account"}
            </button>
          </div>
        </section>
      )}

      {/* Guest Auth Gate Modal — shown after guest chooses route, vehicle & driver */}
      {showAuthGate && !user && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md">
          <div className="rv-surface w-full max-w-md rounded-2xl border p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-600 dark:text-emerald-400">
                  Selection Saved
                </p>
                <h3 className="mt-0.5 font-display text-lg font-bold">Sign In or Create Account to Hire</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthGate(false)}
                className="rounded-lg p-1.5 hover:bg-neutral-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-neutral-600 dark:text-zinc-300">
              For safety, 6-digit Trip Start OTP verification, and live GPS tracking, you need a ROVANTA account before dispatching a professional driver. Your trip details are saved and will be waiting when you return.
            </p>

            <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900 space-y-1">
              <p className="font-semibold">
                {pickup.address} → {destination.address}
              </p>
              <p className="text-neutral-500">
                Driver:{" "}
                <strong className="text-[#0A0A0A] dark:text-white">
                  {discoveryMode === "AUTO_MATCH"
                    ? "Fastest Verified Auto-Match"
                    : selectedDriverObj?.display_name || "Selected Driver"}
                </strong>
              </p>
              <p className="text-neutral-500">
                Estimated Total:{" "}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {formatPrice(estimate?.total_amount_tzs || 0)}
                </strong>
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  saveGuestDraft();
                  router.push("/auth?mode=login&next=/hire-driver");
                }}
                className="rounded-full bg-[#0A0A0A] px-4 py-2.5 text-xs font-bold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  saveGuestDraft();
                  router.push("/auth?mode=register&next=/hire-driver");
                }}
                className="rounded-full bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                Create Free Account
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Public Driver Profile Modal (Zero Private KYC Data Exposed!) */}
      {inspectDriver && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-md">
          <div className="rv-surface flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-zinc-800">
              <div className="flex items-center gap-3">
                <div className="h-12 w-12 overflow-hidden rounded-2xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                  {resolveUrl(inspectDriver.profile_photo_url) ? (
                    <img src={resolveUrl(inspectDriver.profile_photo_url)!} alt={inspectDriver.display_name} className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center font-display font-bold">
                      {inspectDriver.display_name.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-display text-base font-bold">{inspectDriver.display_name}</h3>
                  <p className="text-xs text-neutral-500">
                    {inspectDriver.base_city} · ★ {inspectDriver.rating_avg.toFixed(2)} ({inspectDriver.completed_bookings_count} trips)
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setInspectDriver(null)} className="rounded-full p-1.5 text-neutral-400 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
              <div className="flex flex-wrap gap-1.5">
                {inspectDriver.badges.map((b) => (
                  <span key={b} className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-3 w-3" /> {b}
                  </span>
                ))}
              </div>
              {inspectDriver.bio && <p className="leading-relaxed text-neutral-600 dark:text-zinc-300">{inspectDriver.bio}</p>}
              <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Experience</p>
                  <p className="font-bold">{inspectDriver.years_experience} years</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Licence Classes</p>
                  <p className="font-bold">{inspectDriver.licence_categories.join(", ")}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Transmission</p>
                  <p className="font-bold capitalize">{inspectDriver.transmission_capability}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-neutral-400">Languages</p>
                  <p className="font-bold">{inspectDriver.languages.join(", ")}</p>
                </div>
              </div>
              {inspectDriver.training_certificates.length > 0 && (
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Certifications</p>
                  {inspectDriver.training_certificates.map((c, idx) => (
                    <p key={idx} className="flex items-center gap-1.5 font-medium">
                      <Award className="h-3.5 w-3.5 text-emerald-600" /> {c.title} {c.issuer ? `— ${c.issuer}` : ""}
                    </p>
                  ))}
                </div>
              )}
              {inspectDriver.reviews.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">Verified Reviews</p>
                  {inspectDriver.reviews.map((r, i) => (
                    <div key={i} className="rounded-xl border border-neutral-200 p-3 dark:border-zinc-800">
                      <p className="font-bold">{r.customer_first_name} · ★ {r.rating}.0</p>
                      <p className="mt-1 text-neutral-600 dark:text-zinc-300">&ldquo;{r.comment}&rdquo;</p>
                    </div>
                  ))}
                </div>
              )}
              <p className="text-[10px] italic text-neutral-400">
                For privacy &amp; data protection, verified phone, email, and masked identity verification card are revealed strictly to the booking customer once this driver accepts.
              </p>
            </div>

            <div className="flex shrink-0 justify-end gap-2 border-t border-neutral-200 px-5 py-3 dark:border-zinc-800">
              <button type="button" onClick={() => setInspectDriver(null)} className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer">
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setDiscoveryMode("MANUAL");
                  setSelectedDriverId(inspectDriver.driver_user_id);
                  setInspectDriver(null);
                }}
                className="rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                Select Driver
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
