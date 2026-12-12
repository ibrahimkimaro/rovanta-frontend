export const TANZANIA_REGIONS: string[] = [
  "All",
  "Dar es Salaam",
  "Arusha",
  "Zanzibar (Unguja)",
  "Zanzibar (Pemba)",
  "Dodoma",
  "Mwanza",
  "Kilimanjaro (Moshi)",
  "Mbeya",
  "Morogoro",
  "Tanga",
  "Iringa",
  "Kagera (Bukoba)",
  "Kigoma",
  "Tabora",
  "Mtwara",
  "Lindi",
  "Ruvuma (Songea)",
  "Shinyanga",
  "Mara (Musoma)",
  "Manyara (Babati)",
  "Singida",
  "Rukwa (Sumbawanga)",
  "Pwani (Kibaha / Bagamoyo)",
  "Geita",
  "Katavi (Mpanda)",
  "Njombe",
  "Simiyu (Bariadi)",
  "Songwe",
  "Zanzibar North",
  "Zanzibar South",
  "Zanzibar West",
];

export interface VehicleCategoryOption {
  id: string;
  label: string;
  group: "Cars & Road" | "Commercial & Farm" | "Two & Three-Wheelers" | "Marine & Water" | "Aviation & Air";
  desc: string;
}

export const ALL_VEHICLE_CATEGORIES: VehicleCategoryOption[] = [
  // Cars & Road
  { id: "SUV", label: "Executive SUV", group: "Cars & Road", desc: "Prado, Harrier, Fortuner, RAV4" },
  { id: "Safari 4x4", label: "Safari 4x4", group: "Cars & Road", desc: "Land Cruiser 78, Pop-up roof" },
  { id: "Sedan", label: "Car / Sedan", group: "Cars & Road", desc: "Corolla, Crown, Mark X, Premio" },
  { id: "Hatchback", label: "Compact / Hatchback", group: "Cars & Road", desc: "IST, Vitz, Fit, Demio, Swift" },
  { id: "Luxury", label: "Luxury & VIP Car", group: "Cars & Road", desc: "Alphard, V-Class, Mercedes, Range Rover" },
  { id: "Van", label: "Van / Minibus", group: "Cars & Road", desc: "HiAce, Noah, Alphard, Group transfers" },
  { id: "Bus / Coach", label: "Bus / Coach", group: "Cars & Road", desc: "Coaster, Tour bus, Charter coach" },
  { id: "Pickup", label: "Pickup Truck", group: "Cars & Road", desc: "Hilux, Ranger, Double Cab, Field work" },
  // Commercial & Farm
  { id: "Truck / Lorry", label: "Truck / Lorry", group: "Commercial & Farm", desc: "Cargo truck, Tipper, Flatbed, Semi-trailer" },
  { id: "Tractor", label: "Tractor / Farm Machinery", group: "Commercial & Farm", desc: "Agricultural tractor, Harvester, Plough" },
  { id: "Heavy Equipment", label: "Heavy Equipment / Excavator", group: "Commercial & Farm", desc: "Excavator, Wheel Loader, Crane, Forklift" },
  // Two & Three-Wheelers
  { id: "Motorcycle", label: "Motorcycle / Bodaboda", group: "Two & Three-Wheelers", desc: "Sport, Cruiser, Adventure, Commuter" },
  { id: "Bajaji / Tuk-Tuk", label: "Bajaji / Tuk-Tuk", group: "Two & Three-Wheelers", desc: "Three-wheeler city & town transport" },
  { id: "Scooter / Bike", label: "Scooter / Moped", group: "Two & Three-Wheelers", desc: "City scooter, Delivery bike" },
  { id: "Bicycle", label: "Bicycle / E-Bike", group: "Two & Three-Wheelers", desc: "Mountain bike, Road bike, Electric bike" },
  // Marine & Water
  { id: "Boat / Yacht", label: "Boat / Yacht", group: "Marine & Water", desc: "Speedboat, Fishing boat, Luxury yacht" },
  { id: "Ferry / Dhow", label: "Dhow / Passenger Boat", group: "Marine & Water", desc: "Zanzibar dhow, Island transfer boat" },
  { id: "Jet Ski", label: "Jet Ski / Watercraft", group: "Marine & Water", desc: "Personal watercraft, Coastal recreation" },
  // Aviation & Air
  { id: "Airplane", label: "Airplane / Charter", group: "Aviation & Air", desc: "Cessna Caravan, Bush plane, Regional charter" },
  { id: "Private Jet", label: "Private Jet", group: "Aviation & Air", desc: "Executive business jet charter" },
  { id: "Helicopter", label: "Helicopter", group: "Aviation & Air", desc: "Scenic tour, VIP transfer, Medevac" },
];

export const VEHICLE_CATEGORY_NAMES: string[] = [
  "All",
  ...ALL_VEHICLE_CATEGORIES.map((c) => c.id),
];

export const VEHICLE_TRANSMISSIONS = [
  "Automatic",
  "Manual",
  "CVT / Semi-Auto",
  "Single-Speed / Pedal",
  "Marine Throttle",
  "Turboprop / Jet",
];

export const VEHICLE_FUEL_TYPES = [
  "Diesel",
  "Petrol",
  "Hybrid",
  "Electric",
  "Human-Powered",
  "Marine Diesel",
  "Jet-A1 / Avgas",
];

export const VEHICLE_OPERATING_ZONES = [
  "City Only",
  "Upcountry Paved Roads",
  "Safari & National Parks",
  "Off-Road / Farm & Site",
  "Coastal & Marine Waters",
  "Regional Aviation / Charter",
];
