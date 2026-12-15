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

export interface VehicleCategoryCatalog {
  groups: string[];
  categories: VehicleCategoryOption[];
}

export const VEHICLE_CATEGORY_GROUPS: string[] = [
  "Cars & Road",
  "Commercial & Farm",
  "Two & Three-Wheelers",
  "Marine & Water",
  "Aviation & Air",
];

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

const CATEGORY_MATCH_ALIASES: Record<string, string[]> = {
  SUV: ["suv", "prado", "harrier", "fortuner", "rav4", "4x4", "jippu"],
  "Safari 4x4": ["safari", "safari 4x4", "land cruiser 78", "game drive"],
  Sedan: ["sedan", "saloon", "corolla", "crown", "mark x", "premio"],
  Hatchback: ["hatchback", "compact car", "vitz", "demio", "swift", "small car"],
  Luxury: ["luxury", "vip car", "alphard", "mercedes", "range rover", "lexus"],
  Van: ["van", "minibus", "hiace", "noah"],
  "Bus / Coach": ["bus", "coach", "coaster", "basi"],
  Pickup: ["pickup", "pick up", "hilux", "ranger", "double cab"],
  "Truck / Lorry": ["truck", "lorry", "lori", "fuso", "canter", "tipper", "flatbed"],
  Tractor: ["tractor", "trekta", "farm machinery", "harvester", "plough"],
  "Heavy Equipment": ["heavy equipment", "excavator", "loader", "crane", "forklift", "bulldozer"],
  Motorcycle: ["motorcycle", "motorbike", "motorycle", "boda", "bodaboda", "pikipiki", "two wheeler", "2 wheeler"],
  "Bajaji / Tuk-Tuk": ["bajaji", "bajaj", "tuk tuk", "tuktuk", "three wheeler", "3 wheeler"],
  "Scooter / Bike": ["scooter", "moped", "vespa", "scooty"],
  Bicycle: ["bicycle", "baiskeli", "e-bike", "ebike", "mountain bike", "road bike"],
  "Boat / Yacht": ["boat", "boti", "yacht", "speedboat", "fishing boat"],
  "Ferry / Dhow": ["ferry", "dhow", "passenger boat"],
  "Jet Ski": ["jet ski", "jetski", "watercraft"],
  Airplane: ["airplane", "aeroplane", "plane", "cessna", "ndege", "bush plane"],
  "Private Jet": ["private jet", "business jet"],
  Helicopter: ["helicopter", "helikopta", "chopper"],
};

const GROUP_MATCH_ALIASES: Record<string, string[]> = {
  "Two & Three-Wheelers": ["two wheeler", "two wheelers", "two wheels", "2 wheeler", "2 wheels", "three wheeler", "three wheels", "3 wheeler"],
  "Marine & Water": ["marine", "water transport", "sea transport"],
  "Aviation & Air": ["aviation", "air transport", "aircraft"],
  "Commercial & Farm": ["farm machinery", "heavy machinery", "construction equipment"],
};

const CATEGORY_STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "have", "near", "around", "please",
  "need", "find", "show", "looking", "look", "want", "search", "available", "vehicle", "vehicles",
  "rent", "rental", "hire", "book", "any", "some", "good", "best", "cheap", "affordable",
  "tafadhali", "nahitaji", "tafuta", "katika", "kwa", "na", "ya", "wa", "za",
]);

function editDistance(a: string, b: string): number {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const dp: number[] = Array.from({ length: cols }, (_, j) => j);
  for (let i = 1; i < rows; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j < cols; j++) {
      const temp = dp[j];
      dp[j] = Math.min(
        dp[j] + 1,
        dp[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      prev = temp;
    }
  }
  return dp[cols - 1];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (!maxLen) return 0;
  return 1 - editDistance(a, b) / maxLen;
}

function normalizeWords(text: string): string {
  return (text.toLowerCase().match(/[a-z0-9]+/g) || []).join(" ");
}

function phraseScore(phrase: string, normQuery: string, qTokens: string[]): number {
  const pNorm = normalizeWords(phrase);
  if (!pNorm) return 0;
  if (pNorm.length >= 3 && ` ${normQuery} `.includes(` ${pNorm} `)) {
    return 120 + pNorm.length;
  }
  const pTokens = pNorm.split(" ");
  if (pTokens.length === 1) {
    const p = pTokens[0];
    if (p.length < 3 || CATEGORY_STOP_WORDS.has(p)) return 0;
    let best = 0;
    for (const token of qTokens) {
      if (token === p) {
        best = Math.max(best, 90 + p.length);
      } else if (token.length >= 4 && p.length >= 4 && Math.abs(token.length - p.length) <= 2) {
        const ratio = similarity(token, p);
        if (ratio >= 0.84) best = Math.max(best, 70 * ratio);
      }
    }
    return best;
  }
  const ratios: number[] = [];
  const used = new Set<number>();
  for (const p of pTokens) {
    if (CATEGORY_STOP_WORDS.has(p) || p.length < 3) {
      ratios.push(1);
      continue;
    }
    const exactIdx = qTokens.findIndex((t, i) => !used.has(i) && t === p);
    if (exactIdx >= 0) {
      used.add(exactIdx);
      ratios.push(1);
      continue;
    }
    let bestRatio = 0;
    let bestIdx = -1;
    qTokens.forEach((token, i) => {
      if (used.has(i) || token.length < 4 || Math.abs(token.length - p.length) > 2) return;
      const ratio = similarity(token, p);
      if (ratio > bestRatio) {
        bestRatio = ratio;
        bestIdx = i;
      }
    });
    if (bestRatio >= 0.86) {
      used.add(bestIdx);
      ratios.push(bestRatio);
    } else {
      return 0;
    }
  }
  return (70 * ratios.reduce((sum, r) => sum + r, 0)) / ratios.length;
}

export function matchVehicleCategoryIds(
  query: string,
  categories: VehicleCategoryOption[] = ALL_VEHICLE_CATEGORIES
): string[] {
  const normQuery = normalizeWords(query || "");
  if (!normQuery) return [];
  const qTokens = normQuery.split(" ");
  const groupScores: Record<string, number> = {};
  for (const [group, aliases] of Object.entries(GROUP_MATCH_ALIASES)) {
    const score = Math.max(0, ...aliases.map((a) => phraseScore(a, normQuery, qTokens)));
    if (score > 0) groupScores[group] = score * 0.9;
  }
  const scored: Array<[number, string]> = [];
  for (const cat of categories) {
    const phrases = [
      cat.id,
      cat.label,
      ...(CATEGORY_MATCH_ALIASES[cat.id] || []),
      ...normalizeWords(cat.id).split(" "),
      ...normalizeWords(cat.label).split(" "),
      ...normalizeWords(cat.desc || "").split(" "),
    ];
    let score = Math.max(0, ...phrases.filter(Boolean).map((p) => phraseScore(p, normQuery, qTokens)));
    score = Math.max(score, groupScores[cat.group] || 0);
    if (score >= 45) scored.push([score, cat.id]);
  }
  if (!scored.length) return [];
  scored.sort((a, b) => b[0] - a[0]);
  const cutoff = Math.max(45, scored[0][0] * 0.65);
  return scored
    .filter(([score]) => score >= cutoff)
    .map(([, id]) => id)
    .filter((id, i, arr) => arr.indexOf(id) === i)
    .slice(0, 6);
}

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
