export const TANZANIA_REGIONS = [
  "Dar es Salaam",
  "Arusha",
  "Dodoma",
  "Mwanza",
  "Zanzibar",
  "Kilimanjaro",
  "Morogoro",
  "Tanga",
  "Mbeya",
  "Iringa",
  "Pwani",
  "Tabora",
  "Singida",
  "Shinyanga",
  "Kagera",
  "Kigoma",
  "Mara",
  "Manyara",
  "Lindi",
  "Mtwara",
  "Ruvuma",
  "Rukwa",
  "Katavi",
  "Njombe",
  "Geita",
  "Simiyu",
  "Songwe",
] as const;

export type TravelScope =
  | "ALL_TANZANIA"
  | "INCLUDE_REGIONS"
  | "EXCLUDE_REGIONS"
  | "CITY_ONLY";

export const TRAVEL_SCOPE_OPTIONS: Array<{
  id: TravelScope;
  labelEn: string;
  labelSw: string;
  descEn: string;
  descSw: string;
}> = [
  {
    id: "ALL_TANZANIA",
    labelEn: "All Tanzania",
    labelSw: "Tanzania Nzima",
    descEn: "Allowed to travel across all 27 regions",
    descSw: "Inaruhusiwa kusafiri mikoa yote 27",
  },
  {
    id: "INCLUDE_REGIONS",
    labelEn: "Selected Regions Only",
    labelSw: "Mikoa Maalum Pekee",
    descEn: "Only permitted inside the regions you pick",
    descSw: "Inaruhusiwa mikoa uliyochagua pekee",
  },
  {
    id: "EXCLUDE_REGIONS",
    labelEn: "Exclude Specific Regions",
    labelSw: "Ondoa Baadhi ya Mikoa",
    descEn: "Allowed everywhere except the regions you exclude",
    descSw: "Popote Tanzania isipokuwa mikoa uliyoondoa",
  },
  {
    id: "CITY_ONLY",
    labelEn: "Home City Only",
    labelSw: "Ndani ya Mji Wake Pekee",
    descEn: "Restricted to the vehicle's base city",
    descSw: "Ndani ya mji gari linapopatikana pekee",
  },
];

export type PricingModeId = "daily" | "hourly" | "per_km";

export const PRICING_MODE_OPTIONS: Array<{
  id: PricingModeId;
  labelEn: string;
  labelSw: string;
}> = [
  { id: "daily", labelEn: "Daily Rate", labelSw: "Kwa Siku" },
  { id: "hourly", labelEn: "Hourly Rate", labelSw: "Kwa Saa" },
  { id: "per_km", labelEn: "Per-KM / Moving", labelSw: "Kwa KM / Kuhama" },
];

export const VEHICLE_USE_CASES: Array<{
  id: string;
  labelEn: string;
  labelSw: string;
}> = [
  { id: "moving_cargo", labelEn: "Moving & Cargo", labelSw: "Kuhama & Mizigo" },
  { id: "city_errands", labelEn: "City Errands", labelSw: "Safari za Mjini" },
  { id: "upcountry_travel", labelEn: "Upcountry Travel", labelSw: "Safari za Mikoani" },
  { id: "safari_tourism", labelEn: "Safari & Tourism", labelSw: "Utalii & Safari" },
  { id: "airport_transfer", labelEn: "Airport Transfer", labelSw: "Uwanja wa Ndege" },
  { id: "wedding_vip", labelEn: "Wedding & VIP", labelSw: "Harusi & VIP" },
];

export function vehicleAllowsRegion(
  v: {
    city?: string;
    travel_scope?: string | null;
    allowed_regions?: string[] | null;
    excluded_regions?: string[] | null;
  },
  region: string
): boolean {
  if (!region || region === "All") return true;
  const target = region.trim().toLowerCase();
  const scope = (v.travel_scope || "ALL_TANZANIA").toUpperCase();
  if (scope === "CITY_ONLY") {
    return (v.city || "").trim().toLowerCase() === target;
  }
  if (scope === "INCLUDE_REGIONS") {
    const allowed = (v.allowed_regions || []).map((r) => r.trim().toLowerCase());
    return allowed.length === 0 || allowed.includes(target);
  }
  if (scope === "EXCLUDE_REGIONS") {
    const excluded = (v.excluded_regions || []).map((r) => r.trim().toLowerCase());
    return !excluded.includes(target);
  }
  return true;
}
