export type B2BServiceId =
  | "cars"
  | "cargo_moving"
  | "boats"
  | "drivers"
  | "transfers_shuttle";

export interface B2BServiceDefinition {
  id: B2BServiceId;
  label: string;
  shortLabel: string;
  badge: string;
  promoTitle: string;
  promoDesc: string;
  matchCategories: string[];
  matchUseCases: string[];
  vehicleTypeSuggestions: string[];
}

export const B2B_SERVICE_CATALOG: B2BServiceDefinition[] = [
  {
    id: "cars",
    label: "Cars & SUVs Rental",
    shortLabel: "Cars & SUVs",
    badge: "Self-Drive & Safari",
    promoTitle: "Verified Cars, SUVs & 4x4 Rentals",
    promoDesc:
      "Daily, weekly, and upcountry rentals with flexible pickup, transparent pricing, and instant digital agreements.",
    matchCategories: ["SUV", "Sedan", "Compact", "4x4", "Safari", "Luxury", "Hatchback", "Saloon"],
    matchUseCases: ["city_errands", "upcountry_travel", "safari_tourism", "wedding_vip"],
    vehicleTypeSuggestions: ["SUV", "Sedan", "4x4 Safari", "Luxury Executive"],
  },
  {
    id: "cargo_moving",
    label: "Cargo & Moving (Mizigo / Kuhama)",
    shortLabel: "Moving & Cargo",
    badge: "Kuhama & Mizigo",
    promoTitle: "House Moving & Cargo Transport (Kubeba Mizigo)",
    promoDesc:
      "Book Pickups, Kirikuu, Canter, and Cargo Trucks for house moving (kuhamisha vitu vya ndani), furniture, and shop deliveries by route or KM.",
    matchCategories: ["Truck", "Pickup", "Cargo", "Canter", "Kirikuu", "Van", "Moving", "Lorry"],
    matchUseCases: ["moving_cargo"],
    vehicleTypeSuggestions: ["Pickup / Kirikuu", "Canter / Cargo Truck", "Box Moving Van"],
  },
  {
    id: "boats",
    label: "Boats & Marine Charters",
    shortLabel: "Boats & Marine",
    badge: "Sea & Island",
    promoTitle: "Boats, Speedboats & Marine Charters",
    promoDesc:
      "Private island transfers, coastal excursions, fishing charters, and Zanzibar / lake marine transport.",
    matchCategories: ["Boat", "Yacht", "Speedboat", "Marine", "Ferry", "Dhow"],
    matchUseCases: ["safari_tourism"],
    vehicleTypeSuggestions: ["Speedboat", "Yacht / Dhow", "Fishing Boat"],
  },
  {
    id: "drivers",
    label: "Professional Drivers & Chauffeurs",
    shortLabel: "Pro Drivers",
    badge: "Vetted Chauffeurs",
    promoTitle: "Hire Verified Professional Drivers",
    promoDesc:
      "Experienced, NIDA-verified drivers available by the hour or day for corporate errands, events, or your own vehicle.",
    matchCategories: [],
    matchUseCases: ["airport_transfer", "wedding_vip", "city_errands"],
    vehicleTypeSuggestions: ["Executive Chauffeur", "Safari Tour Driver"],
  },
  {
    id: "transfers_shuttle",
    label: "Airport Transfers & Shuttles",
    shortLabel: "Transfers & Vans",
    badge: "Door-to-Door",
    promoTitle: "Airport Pickups & Group Shuttles",
    promoDesc:
      "On-time airport transfers, hotel shuttles, and group vans/Coasters for corporate teams and families.",
    matchCategories: ["Van", "Minibus", "Coaster", "Shuttle", "Bus", "SUV"],
    matchUseCases: ["airport_transfer", "upcountry_travel"],
    vehicleTypeSuggestions: ["Airport Shuttle Van", "Coaster / Group Bus"],
  },
];

export const ALL_B2B_VEHICLE_TYPES = [
  "SUV",
  "Sedan",
  "4x4 Safari",
  "Luxury Executive",
  "Pickup / Kirikuu",
  "Canter / Cargo Truck",
  "Box Moving Van",
  "Speedboat",
  "Yacht / Dhow",
  "Airport Shuttle Van",
  "Coaster / Group Bus",
  "Motorbike / Bajaji",
] as const;

export const CARGO_LOAD_PRESETS = [
  "House Moving (Kuhama Nyumba)",
  "Furniture & Appliances (Samani)",
  "Shop & Wholesale Goods (Mizigo ya Duka)",
  "Office Relocation",
  "Construction Materials",
] as const;

export function getServiceDef(id: B2BServiceId): B2BServiceDefinition | undefined {
  return B2B_SERVICE_CATALOG.find((s) => s.id === id);
}
