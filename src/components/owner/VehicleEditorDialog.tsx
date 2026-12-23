"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Car,
  Check,
  Compass,
  DollarSign,
  Globe,
  Loader2,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  UploadCloud,
  Wrench,
  X,
} from "lucide-react";
import { getApiUrl, apiFetch, resolveMediaUrl, Vehicle } from "@/lib/api";
import { ImageCropDialog } from "@/components/media/ImageCropDialog";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { useI18n } from "@/lib/i18n";
import {
  ALL_VEHICLE_CATEGORIES,
  VEHICLE_CATEGORY_GROUPS,
  VEHICLE_FUEL_TYPES,
  VEHICLE_OPERATING_ZONES,
  VEHICLE_TRANSMISSIONS,
  type VehicleCategoryOption,
} from "@/lib/vehicleCategories";
import {
  PRICING_MODE_OPTIONS,
  TANZANIA_REGIONS,
  TRAVEL_SCOPE_OPTIONS,
  VEHICLE_USE_CASES,
  type PricingModeId,
  type TravelScope,
} from "@/lib/vehicleOptions";

interface VehicleEditorDialogProps {
  open: boolean;
  editingVehicle?: Vehicle | null;
  onClose: () => void;
  onSaved: (vehicle: Vehicle, isEdit: boolean) => void;
}

const CATEGORIES = ALL_VEHICLE_CATEGORIES;
const CATEGORY_GROUPS = ["All", ...VEHICLE_CATEGORY_GROUPS] as const;

const CITIES = ["Dar es Salaam", "Arusha", "Zanzibar", "Dodoma", "Moshi", "Mwanza"];

const FEATURE_PRESETS = [
  "4WD Full-Time",
  "Dual Zone A/C",
  "Leather Seats",
  "Bluetooth & CarPlay",
  "GPS Security",
  "Roof Rack",
  "Pop-up Safari Roof",
  "Commercial Insurance",
  "Spare Tyre & Jack",
  "First Aid Kit",
];

const ADDON_PRESETS: Array<{ name_en: string; name_sw: string; price_tzs: number; pricing_type: "daily" | "flat" }> = [
  { name_en: "Rooftop Safari Tent", name_sw: "Hema la Juu ya Gari", price_tzs: 45000, pricing_type: "daily" },
  { name_en: "12V Car Fridge", name_sw: "Friji ya Gari (12V)", price_tzs: 25000, pricing_type: "daily" },
  { name_en: "Child Safety Seat", name_sw: "Kiti cha Mtoto", price_tzs: 15000, pricing_type: "daily" },
  { name_en: "Airport Meet & Greet (JNIA/JRO)", name_sw: "Kupokewa Uwanja wa Ndege", price_tzs: 40000, pricing_type: "flat" },
  { name_en: "4G Portable Wi-Fi", name_sw: "Intaneti ya Wi-Fi 4G", price_tzs: 20000, pricing_type: "daily" },
];

const PHOTO_PRESETS = [
  { label: "Prado TX (Dar)", url: "/images/car-prado.jpg" },
  { label: "Safari 4x4 (Arusha)", url: "/images/car-safari.jpg" },
  { label: "Harrier SUV", url: "/images/car-harrier.jpg" },
  { label: "Alphard VIP", url: "/images/car-alphard.jpg" },
  { label: "RAV4 AWD", url: "/images/car-rav4.jpg" },
];

const STEPS = [
  { id: 0, label: "Identity & Specs", icon: Car },
  { id: 1, label: "Photos & Features", icon: Camera },
  { id: 2, label: "Rates & Add-Ons", icon: DollarSign },
  { id: 3, label: "Compliance & Publish", icon: ShieldCheck },
];

const inputCls =
  "mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-sm outline-none transition-colors focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white";
const lblCls = "block text-xs font-semibold text-neutral-600 dark:text-zinc-300";

export function VehicleEditorDialog({
  open,
  editingVehicle,
  onClose,
  onSaved,
}: VehicleEditorDialogProps) {
  const { token } = useAuth();
  const { formatPrice } = useCurrency();
  const { lang } = useI18n();

  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState<VehicleCategoryOption[]>(CATEGORIES);
  const [categoryGroups, setCategoryGroups] = useState<string[]>([...CATEGORY_GROUPS]);
  const [catGroup, setCatGroup] = useState<string>("All");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [cropQueue, setCropQueue] = useState<File[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form fields
  const [title, setTitle] = useState("");
  const [make, setMake] = useState("Toyota");
  const [model, setModel] = useState("");
  const [year, setYear] = useState(2022);
  const [plate, setPlate] = useState("");
  const [category, setCategory] = useState("SUV");
  const [transmission, setTransmission] = useState("Automatic");
  const [fuelType, setFuelType] = useState("Diesel");
  const [seats, setSeats] = useState(5);
  const [city, setCity] = useState("Dar es Salaam");

  const [photos, setPhotos] = useState<string[]>([]);
  const [features, setFeatures] = useState<string[]>(["Commercial Insurance", "GPS Security", "Dual Zone A/C"]);

  const [rentalMode, setRentalMode] = useState<"self_drive" | "chauffeur" | "both">("both");
  const [zone, setZone] = useState("Upcountry Paved Roads");
  const [crossBorder, setCrossBorder] = useState(false);
  const [travelScope, setTravelScope] = useState<TravelScope>("ALL_TANZANIA");
  const [allowedRegions, setAllowedRegions] = useState<string[]>([]);
  const [excludedRegions, setExcludedRegions] = useState<string[]>([]);
  const [pricingModes, setPricingModes] = useState<PricingModeId[]>(["daily"]);
  const [hourlyRate, setHourlyRate] = useState<number>(0);
  const [minHours, setMinHours] = useState<number>(3);
  const [perKmRate, setPerKmRate] = useState<number>(0);
  const [baseTripFee, setBaseTripFee] = useState<number>(0);
  const [useCases, setUseCases] = useState<string[]>([]);
  const [dailyRate, setDailyRate] = useState(240000);
  const [weeklyRate, setWeeklyRate] = useState(1500000);
  const [monthlyRate, setMonthlyRate] = useState(5200000);
  const [deposit, setDeposit] = useState(400000);
  const [oneWayFee, setOneWayFee] = useState(250000);
  const [chauffeurDaily, setChauffeurDaily] = useState(65000);
  const [addons, setAddons] = useState<
    Array<{ name_en: string; name_sw: string; price_tzs: number; pricing_type: "daily" | "flat" }>
  >([]);
  const [customAddonName, setCustomAddonName] = useState("");
  const [customAddonPrice, setCustomAddonPrice] = useState(25000);
  const [customAddonType, setCustomAddonType] = useState<"daily" | "flat">("daily");

  const [insuranceType, setInsuranceType] = useState("Commercial Hire & Reward");
  const [insExp, setInsExp] = useState("2027-08-30");
  const [latraExp, setLatraExp] = useState("2027-08-30");
  const [roadExp, setRoadExp] = useState("2027-06-30");
  const [odometerKm, setOdometerKm] = useState(42000);
  const [nextServiceKm, setNextServiceKm] = useState(47000);
  const [descEn, setDescEn] = useState("");
  const [descSw, setDescSw] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    apiFetch<{ groups?: string[]; categories?: VehicleCategoryOption[] }>(
      "/api/vehicles/categories"
    )
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res?.categories) ? res.categories : [];
        if (list.length) {
          setCategories(list);
          const groups = Array.from(new Set(list.map((c) => c.group)));
          setCategoryGroups(["All", ...groups]);
        }
      })
      .catch(() => {
        // Keep built-in category catalog if the live catalog cannot be loaded.
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setError(null);
    if (editingVehicle) {
      setTitle(editingVehicle.title);
      setMake(editingVehicle.make);
      setModel(editingVehicle.model);
      setYear(editingVehicle.year);
      setPlate(editingVehicle.plate_number);
      setCategory(editingVehicle.category);
      setTransmission(editingVehicle.transmission);
      setFuelType(editingVehicle.fuel_type);
      setSeats(editingVehicle.seats);
      setCity(editingVehicle.city);
      setPhotos(
        editingVehicle.gallery_urls?.length
          ? editingVehicle.gallery_urls
          : editingVehicle.image_url
          ? [editingVehicle.image_url]
          : []
      );
      setFeatures(editingVehicle.features || []);
      setRentalMode(editingVehicle.rental_mode);
      setZone(editingVehicle.operating_zone);
      setCrossBorder(editingVehicle.cross_border_allowed);
      setTravelScope((editingVehicle.travel_scope as TravelScope) || "ALL_TANZANIA");
      setAllowedRegions(editingVehicle.allowed_regions || []);
      setExcludedRegions(editingVehicle.excluded_regions || []);
      setPricingModes(
        editingVehicle.pricing_modes?.length
          ? (editingVehicle.pricing_modes as PricingModeId[])
          : ["daily"]
      );
      setHourlyRate(editingVehicle.hourly_rate_tzs || 0);
      setMinHours(editingVehicle.min_hours || 3);
      setPerKmRate(editingVehicle.per_km_rate_tzs || 0);
      setBaseTripFee(editingVehicle.base_trip_fee_tzs || 0);
      setUseCases(editingVehicle.use_cases || []);
      setDailyRate(editingVehicle.daily_rate_tzs);
      setWeeklyRate(editingVehicle.weekly_rate_tzs || Math.round(editingVehicle.daily_rate_tzs * 6.3));
      setMonthlyRate(editingVehicle.monthly_rate_tzs || Math.round(editingVehicle.daily_rate_tzs * 22));
      setDeposit(editingVehicle.deposit_tzs);
      setOneWayFee(editingVehicle.one_way_fee_tzs || 0);
      setChauffeurDaily(editingVehicle.chauffeur_daily_tzs || 60000);
      setAddons(
        (editingVehicle.addons || []).map((a) => ({
          name_en: a.name_en,
          name_sw: a.name_sw,
          price_tzs: a.price_tzs,
          pricing_type: a.pricing_type,
        }))
      );
      setInsuranceType(editingVehicle.insurance_type || "Commercial Hire & Reward");
      setInsExp(editingVehicle.insurance_expires_at || "2027-08-30");
      setLatraExp(editingVehicle.latra_expires_at || "2027-08-30");
      setRoadExp(editingVehicle.roadworthiness_expires_at || "2027-06-30");
      setOdometerKm(editingVehicle.odometer_km || 0);
      setNextServiceKm(editingVehicle.next_service_km || 5000);
      setDescEn(editingVehicle.description_en || "");
      setDescSw(editingVehicle.description_sw || "");
    } else {
      setTitle("");
      setMake("Toyota");
      setModel("");
      setYear(2022);
      setPlate("");
      setCategory("SUV");
      setTransmission("Automatic");
      setFuelType("Diesel");
      setSeats(5);
      setCity("Dar es Salaam");
      setPhotos([]);
      setFeatures(["Commercial Insurance", "GPS Security", "Dual Zone A/C"]);
      setRentalMode("both");
      setZone("Upcountry Paved Roads");
      setCrossBorder(false);
      setTravelScope("ALL_TANZANIA");
      setAllowedRegions([]);
      setExcludedRegions([]);
      setPricingModes(["daily"]);
      setHourlyRate(0);
      setMinHours(3);
      setPerKmRate(0);
      setBaseTripFee(0);
      setUseCases([]);
      setDailyRate(240000);
      setWeeklyRate(1500000);
      setMonthlyRate(5200000);
      setDeposit(400000);
      setOneWayFee(250000);
      setChauffeurDaily(65000);
      setAddons([]);
      setInsuranceType("Commercial Hire & Reward");
      setInsExp("2027-08-30");
      setLatraExp("2027-08-30");
      setRoadExp("2027-06-30");
      setOdometerKm(42000);
      setNextServiceKm(47000);
      setDescEn("");
      setDescSw("");
    }
  }, [open, editingVehicle]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const uploadSingleFile = async (file: File) => {
    if (!token) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/uploads/vehicle-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.detail || "Photo upload failed");
      }
      const data = await res.json();
      setPhotos((prev) => [...prev, data.url]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const queueFilesForCrop = (files: FileList | null) => {
    if (!files || !files.length) return;
    const valid = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (!valid.length) return;
    setCropQueue((prev) => [...prev, ...valid]);
  };

  const toggleFeature = (feat: string) => {
    setFeatures((prev) => (prev.includes(feat) ? prev.filter((f) => f !== feat) : [...prev, feat]));
  };

  const togglePricingMode = (mode: PricingModeId) => {
    setPricingModes((prev) => {
      if (prev.includes(mode)) {
        return prev.length > 1 ? prev.filter((m) => m !== mode) : prev;
      }
      return [...prev, mode];
    });
  };

  const toggleRegion = (region: string) => {
    if (travelScope === "INCLUDE_REGIONS") {
      setAllowedRegions((prev) =>
        prev.includes(region) ? prev.filter((r) => r !== region) : [...prev, region]
      );
    } else if (travelScope === "EXCLUDE_REGIONS") {
      setExcludedRegions((prev) =>
        prev.includes(region) ? prev.filter((r) => r !== region) : [...prev, region]
      );
    }
  };

  const toggleUseCase = (uc: string) => {
    setUseCases((prev) => (prev.includes(uc) ? prev.filter((x) => x !== uc) : [...prev, uc]));
  };

  const addCustomAddon = () => {
    if (!customAddonName.trim()) return;
    setAddons((prev) => [
      ...prev,
      {
        name_en: customAddonName.trim(),
        name_sw: customAddonName.trim(),
        price_tzs: Number(customAddonPrice) || 0,
        pricing_type: customAddonType,
      },
    ]);
    setCustomAddonName("");
  };

  const canProceedStep0 = title.trim().length >= 3 && make.trim().length >= 2 && model.trim().length >= 1 && plate.trim().length >= 3;

  const handleSubmit = async () => {
    if (!token) return;
    if (!canProceedStep0) {
      setStep(0);
      setError("Please fill in vehicle title, make, model, and plate number, and select a category.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const cover = photos[0] || "/images/car-prado.jpg";
      const gallery = photos.length > 0 ? photos : [cover];
      const payload = {
        title: title.trim(),
        make: make.trim(),
        model: model.trim(),
        year: Number(year),
        plate_number: plate.trim().toUpperCase(),
        category,
        transmission,
        fuel_type: fuelType,
        seats: Number(seats),
        city,
        operating_zone: zone,
        cross_border_allowed: crossBorder,
        travel_scope: travelScope,
        allowed_regions: travelScope === "INCLUDE_REGIONS" ? allowedRegions : [],
        excluded_regions: travelScope === "EXCLUDE_REGIONS" ? excludedRegions : [],
        pricing_modes: pricingModes,
        hourly_rate_tzs: pricingModes.includes("hourly") && hourlyRate > 0 ? Number(hourlyRate) : null,
        min_hours: pricingModes.includes("hourly") ? Math.max(1, Number(minHours) || 1) : 1,
        per_km_rate_tzs: pricingModes.includes("per_km") && perKmRate > 0 ? Number(perKmRate) : null,
        base_trip_fee_tzs: pricingModes.includes("per_km") && baseTripFee > 0 ? Number(baseTripFee) : null,
        use_cases: useCases,
        rental_mode: rentalMode,
        daily_rate_tzs: Number(dailyRate),
        weekly_rate_tzs: Number(weeklyRate) || undefined,
        monthly_rate_tzs: Number(monthlyRate) || undefined,
        deposit_tzs: Number(deposit),
        one_way_fee_tzs: Number(oneWayFee),
        chauffeur_daily_tzs: Number(chauffeurDaily),
        image_url: cover,
        gallery_urls: gallery,
        features,
        description_en:
          descEn.trim() ||
          `${year} ${make} ${model} maintained for reliable Tanzania travel with verified LATRA & commercial insurance compliance.`,
        description_sw:
          descSw.trim() ||
          `${make} ${model} ya ${year} iliyothibitishwa kwa safari salama Tanzania ikiwa na bima ya biashara na leseni ya LATRA.`,
        insurance_type: insuranceType,
        insurance_expires_at: insExp || null,
        latra_expires_at: latraExp || null,
        roadworthiness_expires_at: roadExp || null,
        odometer_km: Number(odometerKm) || 0,
        next_service_km: Number(nextServiceKm) || 5000,
        addons,
      };

      const saved = editingVehicle
        ? await apiFetch<Vehicle>(
            `/api/vehicles/${editingVehicle.id}`,
            { method: "PATCH", body: JSON.stringify(payload) },
            token
          )
        : await apiFetch<Vehicle>(
            "/api/vehicles",
            { method: "POST", body: JSON.stringify(payload) },
            token
          );

      onSaved(saved, Boolean(editingVehicle));
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save vehicle");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-md sm:p-6">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2 }}
          className="rv-surface flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border shadow-2xl sm:max-h-[92vh] sm:min-h-[680px] sm:rounded-3xl"
        >
          {/* Sticky Dialog Header */}
          <div className="shrink-0 border-b border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6 sm:py-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
                  {editingVehicle
                    ? lang === "sw"
                      ? "Hariri Gari Lako"
                      : "Edit Fleet Listing"
                    : lang === "sw"
                    ? "Chombo Kipya"
                    : "New Fleet Listing"}
                </p>
                <h2 className="truncate font-display text-base font-bold tracking-tight sm:text-lg">
                  {editingVehicle
                    ? editingVehicle.title
                    : lang === "sw"
                    ? "Ongeza Chombo Kwenye Meli Yako"
                    : "Add Vehicle to Your Fleet"}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dialog"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white dark:hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Stepper Pills */}
            <div className="mt-2.5 grid grid-cols-4 gap-1.5 sm:mt-4 sm:gap-2">
              {STEPS.map((s) => {
                const Icon = s.icon;
                const active = step === s.id;
                const done = step > s.id;
                const swLabels = ["Taarifa na Aina", "Picha na Sifa", "Bei na Ziada", "Vyeti na Chapisha"];
                const label = lang === "sw" ? swLabels[s.id] || s.label : s.label;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setStep(s.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border px-2 py-1.5 text-left text-[11px] font-semibold transition-all cursor-pointer sm:justify-start sm:gap-2 sm:px-2.5 sm:py-2 ${
                      active
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                        : done
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-neutral-200 text-neutral-500 hover:border-neutral-400 dark:border-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-current/15">
                      {done ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
                    </span>
                    <span className="hidden truncate sm:inline">{label}</span>
                    <span className="sm:hidden">{s.id + 1}</span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-center text-[11px] font-semibold text-neutral-600 dark:text-zinc-300 sm:hidden">
              {lang === "sw"
                ? `Hatua ${step + 1} kati ya 4 · ${["Taarifa na Aina", "Picha na Sifa", "Bei na Ziada", "Vyeti na Chapisha"][step]}`
                : `Step ${step + 1} of 4 · ${STEPS[step]?.label}`}
            </p>
          </div>

          {/* Scrollable Step Body */}
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-4 sm:px-6 sm:py-5 sm:space-y-5">
            {error && (
              <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
                {error}
              </div>
            )}

            {/* STEP 0: Identity & Specs */}
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={lblCls}>Vehicle Category (Land · Sea · Air)</span>
                    <div className="flex flex-wrap gap-1">
                      {categoryGroups.map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setCatGroup(g)}
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
                            catGroup === g
                              ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                              : "border border-neutral-200 text-neutral-500 hover:border-neutral-400 dark:border-zinc-800 dark:text-zinc-400"
                          }`}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-2.5 grid max-h-48 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                    {categories.filter((c) => catGroup === "All" || c.group === catGroup).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategory(cat.id);
                          if (["Motorcycle", "Scooter / Bike", "Bicycle", "Jet Ski"].includes(cat.id)) {
                            setSeats(cat.id === "Bicycle" ? 1 : 2);
                          }
                          if (cat.id === "Bicycle") {
                            setTransmission("Single-Speed / Pedal");
                            setFuelType("Human-Powered");
                          } else if (["Boat / Yacht", "Jet Ski"].includes(cat.id)) {
                            setTransmission("Marine Throttle");
                            setFuelType("Marine Diesel");
                            setZone("Coastal & Marine Waters");
                          } else if (["Airplane", "Private Jet", "Helicopter"].includes(cat.id)) {
                            setTransmission("Turboprop / Jet");
                            setFuelType("Jet-A1 / Avgas");
                            setZone("Regional Aviation / Charter");
                          } else if (cat.id === "Tractor") {
                            setZone("Off-Road / Farm & Site");
                          }
                        }}
                        className={`rounded-2xl border p-2.5 text-left transition-all cursor-pointer ${
                          category === cat.id
                            ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                            : "border-neutral-200 bg-neutral-50 hover:border-neutral-400 dark:border-zinc-800 dark:bg-zinc-900"
                        }`}
                      >
                        <p className="text-xs font-bold">{cat.label}</p>
                        <p className="mt-0.5 text-[10px] opacity-70">{cat.desc}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className={lblCls}>Public Listing Title *</label>
                    <input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="e.g., Toyota Prado TX-L, Massey Ferguson Tractor, Yamaha Speedboat, Cessna Charter..."
                      className={inputCls}
                    />
                    <p className="mt-1 text-[11px] text-neutral-500">
                      Write your own descriptive title. Search, filtering, and AI matching primarily use the selected Vehicle Category above.
                    </p>
                  </div>
                  <div>
                    <label className={lblCls}>Make / Manufacturer *</label>
                    <input value={make} onChange={(e) => setMake(e.target.value)} placeholder="Toyota / Yamaha / Cessna / John Deere" className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Model *</label>
                    <input value={model} onChange={(e) => setModel(e.target.value)} placeholder="Prado / Fuso / MT-07 / Citation / 208B" className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Manufacturing Year *</label>
                    <input type="number" min={1960} max={2028} value={year} onChange={(e) => setYear(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Registration / Plate / Tail / Hull ID *</label>
                    <input value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="T 482 DQX / 5H-ROV / ZNZ-042" className={`${inputCls} font-mono uppercase`} />
                  </div>
                  <div>
                    <label className={lblCls}>Base City / Hub</label>
                    <select value={city} onChange={(e) => setCity(e.target.value)} className={inputCls}>
                      {CITIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className={lblCls}>Drive / Controls</label>
                      <select value={transmission} onChange={(e) => setTransmission(e.target.value)} className={inputCls}>
                        {VEHICLE_TRANSMISSIONS.map((tr) => (
                          <option key={tr} value={tr}>{tr}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={lblCls}>Fuel / Power</label>
                      <select value={fuelType} onChange={(e) => setFuelType(e.target.value)} className={inputCls}>
                        {VEHICLE_FUEL_TYPES.map((ft) => (
                          <option key={ft} value={ft}>{ft}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={lblCls}>Seats / Cap.</label>
                      <input type="number" min={1} max={200} value={seats} onChange={(e) => setSeats(Number(e.target.value))} className={inputCls} />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 1: Media & Features */}
            {step === 1 && (
              <div className="space-y-5">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    queueFilesForCrop(e.dataTransfer.files);
                  }}
                  className={`rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                    dragOver
                      ? "border-[#0A0A0A] bg-neutral-100 dark:border-white dark:bg-zinc-800"
                      : "border-neutral-300 bg-neutral-50 dark:border-zinc-700 dark:bg-zinc-900/60"
                  }`}
                >
                  <UploadCloud className="mx-auto h-8 w-8 text-neutral-400" />
                  <p className="mt-2 text-xs font-semibold">
                    {uploading ? "Uploading optimized HD WebP photo…" : "Drag & drop exterior, interior & dashboard photos"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Align &amp; crop before upload · Auto-compressed to fast HD WebP (~150–250 KB)
                  </p>
                  <label className="mt-3 inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]">
                    {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
                    Select &amp; Align Photos
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        queueFilesForCrop(e.target.files);
                        e.target.value = "";
                      }}
                    />
                  </label>
                </div>

                {photos.length > 0 && (
                  <div>
                    <span className={lblCls}>Uploaded Gallery (click any photo to set as Cover)</span>
                    <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      {photos.map((url, idx) => (
                        <div
                          key={url + idx}
                          onClick={() => {
                            if (idx === 0) return;
                            setPhotos([url, ...photos.filter((_, i) => i !== idx)]);
                          }}
                          className={`group relative aspect-[4/3] overflow-hidden rounded-xl border-2 cursor-pointer ${
                            idx === 0
                              ? "border-[#0A0A0A] dark:border-white"
                              : "border-transparent hover:border-neutral-400"
                          }`}
                        >
                          <img src={resolveMediaUrl(url) || url} alt="" className="h-full w-full object-cover" />
                          {idx === 0 && (
                            <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-[#0A0A0A]/85 px-2 py-0.5 text-[9px] font-bold text-white">
                              <Star className="h-2.5 w-2.5 fill-current" /> COVER
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPhotos((prev) => prev.filter((_, i) => i !== idx));
                            }}
                            className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/75 text-white hover:bg-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-neutral-500">Quick studio presets:</span>
                  {PHOTO_PRESETS.map((p) => (
                    <button
                      key={p.url}
                      type="button"
                      onClick={() => setPhotos((prev) => (prev.includes(p.url) ? prev : [...prev, p.url]))}
                      className="rounded-full border border-neutral-200 px-2.5 py-1 hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
                    >
                      + {p.label}
                    </button>
                  ))}
                </div>

                <div>
                  <span className={lblCls}>Included Vehicle Features</span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {FEATURE_PRESETS.map((feat) => {
                      const on = features.includes(feat);
                      return (
                        <button
                          key={feat}
                          type="button"
                          onClick={() => toggleFeature(feat)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            on
                              ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                              : "border-neutral-200 text-neutral-600 hover:border-neutral-400 dark:border-zinc-800 dark:text-zinc-400"
                          }`}
                        >
                          {on && <Check className="h-3 w-3" />}
                          {feat}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Rates, Operating Zones & Trip Add-Ons */}
            {step === 2 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className={lblCls}>Daily Rate (TZS) *</label>
                    <input
                      type="number"
                      value={dailyRate}
                      onChange={(e) => {
                        const d = Number(e.target.value);
                        setDailyRate(d);
                        setWeeklyRate(Math.round(d * 6.3));
                        setMonthlyRate(Math.round(d * 22));
                      }}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={lblCls}>Weekly Rate (TZS)</label>
                    <input type="number" value={weeklyRate} onChange={(e) => setWeeklyRate(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Monthly Rate (TZS)</label>
                    <input type="number" value={monthlyRate} onChange={(e) => setMonthlyRate(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Security Deposit Custody (TZS)</label>
                    <input type="number" value={deposit} onChange={(e) => setDeposit(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>One-Way Relocation Fee (TZS)</label>
                    <input type="number" value={oneWayFee} onChange={(e) => setOneWayFee(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Chauffeur Daily Rate (TZS)</label>
                    <input type="number" value={chauffeurDaily} onChange={(e) => setChauffeurDaily(Number(e.target.value))} className={inputCls} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <span className={lblCls}>Rental Service Mode</span>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "both", label: "Both" },
                          { id: "self_drive", label: "Self-Drive" },
                          { id: "chauffeur", label: "Chauffeur" },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setRentalMode(m.id)}
                          className={`rounded-xl border py-2 text-xs font-semibold cursor-pointer ${
                            rentalMode === m.id
                              ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                              : "border-neutral-200 dark:border-zinc-800"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className={lblCls}>Permitted Operating Zone (Geofence)</label>
                    <select value={zone} onChange={(e) => setZone(e.target.value)} className={inputCls}>
                      {VEHICLE_OPERATING_ZONES.map((z) => (
                        <option key={z} value={z}>{z}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <label className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs cursor-pointer dark:border-zinc-800 dark:bg-zinc-900">
                  <span className="flex items-center gap-2.5">
                    <Globe className="h-4 w-4 text-neutral-500" />
                    <span>
                      <strong className="block">COMESA Cross-Border Eligible</strong>
                      <span className="text-[11px] text-neutral-500">
                        Allow travel to Kenya, Uganda, Rwanda, or Zambia with authorization letter workflow.
                      </span>
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={crossBorder}
                    onChange={(e) => setCrossBorder(e.target.checked)}
                    className="h-4 w-4 accent-[#0A0A0A]"
                  />
                </label>

                {/* Flexible Pricing Modes (Daily / Hourly / Per-KM Moving) */}
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 space-y-3">
                  <div>
                    <p className="text-xs font-bold">
                      {lang === "sw" ? "Njia za Bei (Kwa Siku / Kwa Saa / Kwa KM)" : "Flexible Pricing Modes (Daily / Hourly / Per-KM Moving)"}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {lang === "sw"
                        ? "Wezesha bei za saa au kilomita kwa magari ya kuhama, mizigo, au safari fupi."
                        : "Enable hourly or per-km pricing for moving trucks, cargo, or short city trips."}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRICING_MODE_OPTIONS.map((pm) => {
                      const active = pricingModes.includes(pm.id);
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => togglePricingMode(pm.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                              : "border-neutral-200 bg-white text-neutral-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                          {lang === "sw" ? pm.labelSw : pm.labelEn}
                        </button>
                      );
                    })}
                  </div>

                  {pricingModes.includes("hourly") && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                      <div>
                        <label className={lblCls}>Hourly Rate (TZS / hr)</label>
                        <input
                          type="number"
                          value={hourlyRate}
                          onChange={(e) => setHourlyRate(Number(e.target.value))}
                          placeholder="e.g. 35000"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={lblCls}>Minimum Booking Hours</label>
                        <input
                          type="number"
                          min={1}
                          value={minHours}
                          onChange={(e) => setMinHours(Math.max(1, Number(e.target.value)))}
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}

                  {pricingModes.includes("per_km") && (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-1">
                      <div>
                        <label className={lblCls}>Per-KM Rate (TZS / km)</label>
                        <input
                          type="number"
                          value={perKmRate}
                          onChange={(e) => setPerKmRate(Number(e.target.value))}
                          placeholder="e.g. 3500"
                          className={inputCls}
                        />
                      </div>
                      <div>
                        <label className={lblCls}>Base Trip / Loading Fee (TZS)</label>
                        <input
                          type="number"
                          value={baseTripFee}
                          onChange={(e) => setBaseTripFee(Number(e.target.value))}
                          placeholder="e.g. 40000"
                          className={inputCls}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Tanzania Regional Travel Scope */}
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 space-y-3">
                  <div>
                    <p className="text-xs font-bold">
                      {lang === "sw" ? "Mipaka ya Mikoa ya Tanzania" : "Tanzania Travel Area & Regional Restrictions"}
                    </p>
                    <p className="text-[11px] text-neutral-500">
                      {lang === "sw"
                        ? "Chagua kama gari linaweza kwenda Tanzania nzima, mikoa maalum pekee, au kuondoa baadhi ya mikoa."
                        : "Control whether this vehicle can travel nationwide, only in selected regions, or exclude specific regions."}
                    </p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {TRAVEL_SCOPE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setTravelScope(opt.id)}
                        className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                          travelScope === opt.id
                            ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                            : "border-neutral-200 bg-white text-neutral-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                        }`}
                      >
                        <p className="text-xs font-bold">{lang === "sw" ? opt.labelSw : opt.labelEn}</p>
                        <p className="mt-0.5 text-[10px] opacity-75">{lang === "sw" ? opt.descSw : opt.descEn}</p>
                      </button>
                    ))}
                  </div>

                  {(travelScope === "INCLUDE_REGIONS" || travelScope === "EXCLUDE_REGIONS") && (
                    <div className="pt-1">
                      <p className="mb-2 text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
                        {travelScope === "INCLUDE_REGIONS"
                          ? lang === "sw"
                            ? `Chagua mikoa inayoruhusiwa (${allowedRegions.length}):`
                            : `Select permitted regions (${allowedRegions.length}):`
                          : lang === "sw"
                          ? `Chagua mikoa isiyoruhusiwa (${excludedRegions.length}):`
                          : `Select excluded regions (${excludedRegions.length}):`}
                      </p>
                      <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
                        {TANZANIA_REGIONS.map((region) => {
                          const selected =
                            travelScope === "INCLUDE_REGIONS"
                              ? allowedRegions.includes(region)
                              : excludedRegions.includes(region);
                          return (
                            <button
                              key={region}
                              type="button"
                              onClick={() => toggleRegion(region)}
                              className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                selected
                                  ? travelScope === "EXCLUDE_REGIONS"
                                    ? "border-red-600 bg-red-600 text-white"
                                    : "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                                  : "border-neutral-200 bg-white text-neutral-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                              }`}
                            >
                              {region}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Best For / Customer Needs */}
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 space-y-2.5">
                  <p className="text-xs font-bold">
                    {lang === "sw" ? "Matumizi Yanayofaa (Mahitaji ya Mteja)" : "Recommended Customer Needs / Use Cases"}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {VEHICLE_USE_CASES.map((uc) => {
                      const on = useCases.includes(uc.id);
                      return (
                        <button
                          key={uc.id}
                          type="button"
                          onClick={() => toggleUseCase(uc.id)}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            on
                              ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                              : "border-neutral-200 bg-white text-neutral-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                          }`}
                        >
                          {on && <Check className="h-3 w-3" />}
                          {lang === "sw" ? uc.labelSw : uc.labelEn}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Trip & Safari Add-Ons Inventory (PRD §5.3) */}
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="flex items-center gap-1.5 text-xs font-bold">
                    <Compass className="h-3.5 w-3.5" /> Trip &amp; Safari Add-Ons Inventory
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {ADDON_PRESETS.map((preset) => (
                      <button
                        key={preset.name_en}
                        type="button"
                        onClick={() =>
                          setAddons((prev) =>
                            prev.some((a) => a.name_en === preset.name_en) ? prev : [...prev, preset]
                          )
                        }
                        className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 cursor-pointer"
                      >
                        + {preset.name_en} ({formatPrice(preset.price_tzs)})
                      </button>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      value={customAddonName}
                      onChange={(e) => setCustomAddonName(e.target.value)}
                      placeholder="Custom add-on (e.g., Recovery Gear)"
                      className="flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <input
                      type="number"
                      value={customAddonPrice}
                      onChange={(e) => setCustomAddonPrice(Number(e.target.value))}
                      className="w-28 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    />
                    <select
                      value={customAddonType}
                      onChange={(e) => setCustomAddonType(e.target.value as "daily" | "flat")}
                      className="rounded-xl border border-neutral-200 bg-white px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      <option value="daily">Per day</option>
                      <option value="flat">Flat fee</option>
                    </select>
                    <button
                      type="button"
                      onClick={addCustomAddon}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0A0A0A] px-3.5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add
                    </button>
                  </div>

                  {addons.length > 0 && (
                    <div className="mt-3 space-y-1.5">
                      {addons.map((a, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs dark:bg-zinc-950"
                        >
                          <span className="font-medium">
                            {a.name_en}{" "}
                            <span className="text-[10px] uppercase text-neutral-400">({a.pricing_type})</span>
                          </span>
                          <div className="flex items-center gap-2.5">
                            <span className="font-bold tabular-nums">{formatPrice(a.price_tzs)}</span>
                            <button
                              type="button"
                              onClick={() => setAddons((prev) => prev.filter((_, i) => i !== idx))}
                              className="text-neutral-400 hover:text-red-500 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: Compliance, Maintenance & Preview */}
            {step === 3 && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className={lblCls}>Motor Insurance Cover</label>
                    <select value={insuranceType} onChange={(e) => setInsuranceType(e.target.value)} className={inputCls}>
                      <option value="Commercial Hire & Reward">Commercial Hire &amp; Reward</option>
                      <option value="Safari & Tour Operator">Safari &amp; Tour Operator</option>
                      <option value="Comprehensive Private">Comprehensive Private</option>
                    </select>
                  </div>
                  <div>
                    <label className={lblCls}>Insurance Expiry Date (Auto-Lock)</label>
                    <input type="date" value={insExp} onChange={(e) => setInsExp(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>LATRA Rental Licence Expiry</label>
                    <input type="date" value={latraExp} onChange={(e) => setLatraExp(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Roadworthiness Inspection Expiry</label>
                    <input type="date" value={roadExp} onChange={(e) => setRoadExp(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>
                      <Wrench className="mr-1 inline h-3 w-3" /> Current Odometer (km)
                    </label>
                    <input type="number" value={odometerKm} onChange={(e) => setOdometerKm(Number(e.target.value))} className={inputCls} />
                  </div>
                  <div>
                    <label className={lblCls}>Next Service Threshold (km)</label>
                    <input type="number" value={nextServiceKm} onChange={(e) => setNextServiceKm(Number(e.target.value))} className={inputCls} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className={lblCls}>Description (English)</label>
                    <textarea
                      rows={3}
                      value={descEn}
                      onChange={(e) => setDescEn(e.target.value)}
                      placeholder="Highlight comfort, highway performance, safari readiness..."
                      className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                    />
                  </div>
                  <div>
                    <label className={lblCls}>Maelezo (Kiswahili)</label>
                    <textarea
                      rows={3}
                      value={descSw}
                      onChange={(e) => setDescSw(e.target.value)}
                      placeholder="Elezea ubora wa gari na safari zinazofaa..."
                      className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                    />
                  </div>
                </div>

                {/* Live Listing Preview */}
                <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                    <Sparkles className="h-3 w-3" /> Live Listing Preview
                  </p>
                  <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center">
                    <img
                      src={photos[0] || "/images/car-prado.jpg"}
                      alt="Preview"
                      className="h-24 w-36 rounded-xl object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-base font-bold">
                        {title || `${year} ${make} ${model || "Vehicle"}`}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {plate || "T 000 XXX"} · {city} · {zone} · {seats} seats
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-display font-bold tabular-nums">{formatPrice(dailyRate)} / day</span>
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Deposit: {formatPrice(deposit)}
                        </span>
                        {addons.length > 0 && (
                          <span className="rounded-full border border-neutral-200 px-2 py-0.5 text-[10px] dark:border-zinc-700">
                            {addons.length} add-on{addons.length === 1 ? "" : "s"}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Sticky Footer Navigation */}
          <div className="flex shrink-0 items-center justify-between border-t border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6 sm:py-4">
            <button
              type="button"
              onClick={() => (step === 0 ? onClose() : setStep((s) => s - 1))}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {step === 0 ? "Cancel" : "Back"}
            </button>

            <div className="flex items-center gap-2">
              {step < 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (step === 0 && !canProceedStep0) {
                      setError("Please enter title, make, model, and plate number.");
                      return;
                    }
                    setError(null);
                    setStep((s) => s + 1);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {editingVehicle ? "Save Vehicle Changes" : "Publish Vehicle to Fleet"}
                </button>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      <ImageCropDialog
        file={cropQueue[0] || null}
        shape="landscape"
        title={
          cropQueue.length > 1
            ? `Align & Optimize Vehicle Photo (1 of ${cropQueue.length})`
            : "Align & Optimize Vehicle Photo"
        }
        onCancel={() => setCropQueue((prev) => prev.slice(1))}
        onConfirm={(optimized) => {
          setCropQueue((prev) => prev.slice(1));
          void uploadSingleFile(optimized);
        }}
      />
    </AnimatePresence>
  );
}
