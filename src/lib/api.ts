const PRODUCTION_RENDER_API = "https://revanta-backend.onrender.com";

export function getApiUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  if (typeof window !== "undefined") {
    if (configured && /^https?:\/\//i.test(configured)) {
      return configured;
    }
    if (window.location.hostname.endsWith(".vercel.app")) {
      return PRODUCTION_RENDER_API;
    }
    if (window.location.protocol === "https:") {
      return "";
    }
    return `${window.location.protocol}//${window.location.hostname}:8000`;
  }
  return (
    process.env.BACKEND_INTERNAL_URL ||
    configured ||
    (process.env.VERCEL ? PRODUCTION_RENDER_API : "http://backend:8000")
  );
}

export const API_URL = getApiUrl();

export function resolveMediaUrl(url?: string | null): string | null {
  if (!url) return null;
  // Auto-heal private S3 API URLs (*.r2.cloudflarestorage.com/uploads/...) through our cached public media proxy
  const r2ApiIdx = url.indexOf(".r2.cloudflarestorage.com/");
  if (r2ApiIdx !== -1) {
    const afterHost = url.slice(r2ApiIdx + ".r2.cloudflarestorage.com/".length).replace(/^\/+/, "");
    // Strip optional bucket name prefix if present before uploads/
    const uploadsIdx = afterHost.indexOf("uploads/");
    const key = uploadsIdx !== -1 ? afterHost.slice(uploadsIdx) : afterHost;
    if (key.startsWith("uploads/")) {
      return `${getApiUrl()}/api/uploads/public/${key}`;
    }
  }
  if (url.startsWith("http://") || url.startsWith("https://") || url.startsWith("/images/")) {
    return url;
  }
  return `${getApiUrl()}${url.startsWith("/") ? "" : "/"}${url}`;
}

export interface UserPublic {
  id: string;
  email: string;
  account_verified: boolean;
  account_verification_channel?: "email" | "phone";
  account_verification_expires_at?: string | null;
  username: string;
  full_name: string;
  phone?: string | null;
  account_type: string;
  enabled_roles?: string[];
  verification_status: string;
  owner_verification_status?: string;
  owner_onboarding_deadline?: string | null;
  driver_onboarding_deadline?: string | null;
  business_name?: string | null;
  tin_number?: string | null;
  nida_or_passport?: string | null;
  driving_licence_no?: string | null;
  kyc_submitted_at?: string | null;
  kyc_reviewed_at?: string | null;
  kyc_review_note?: string | null;
  avatar_url?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  date_of_birth?: string | null;
  residential_address?: string | null;
  city?: string | null;
  preferred_language: string;
  is_admin: boolean;
  staff_role?: string;
  custom_permissions?: string[];
  assigned_support_agent_id?: string | null;
  preferences?: Record<string, unknown>;
  created_at?: string | null;
}

export interface VerificationChallenge {
  verification_required: true;
  verification_method?: "email_link" | "sms_otp" | string;
  email: string;
  channel: "email" | "phone";
  destination_masked: string;
  expires_at: string;
  expired: boolean;
  code_active?: boolean;
  delivery_accepted: boolean;
  delivery_error_code?: string | null;
  delivery_error?: string | null;
  message: string;
  live_token?: string | null;
  reopened?: boolean;
  reopened_at?: string | null;
  input_available_at?: string | null;
}

export interface VehicleAddon {
  id: string;
  name_en: string;
  name_sw: string;
  price_tzs: number;
  pricing_type: "daily" | "flat";
}

export interface OwnerBadge {
  id: string;
  username: string;
  full_name: string;
  business_name?: string | null;
  account_type: string;
  verification_status: string;
  city?: string | null;
  avatar_url?: string | null;
  phone?: string | null;
}

export interface Vehicle {
  id: string;
  slug: string;
  owner_id: string;
  title: string;
  make: string;
  model: string;
  year: number;
  plate_number: string;
  category: string;
  transmission: string;
  fuel_type: string;
  seats: number;
  city: string;
  operating_zone: string;
  cross_border_allowed: boolean;
  travel_scope?: "ALL_TANZANIA" | "INCLUDE_REGIONS" | "EXCLUDE_REGIONS" | "CITY_ONLY" | string;
  allowed_regions?: string[];
  excluded_regions?: string[];
  pricing_modes?: string[];
  hourly_rate_tzs?: number | null;
  min_hours?: number | null;
  per_km_rate_tzs?: number | null;
  base_trip_fee_tzs?: number | null;
  use_cases?: string[];
  business_id?: string | null;
  rental_mode: "self_drive" | "chauffeur" | "both";
  daily_rate_tzs: number;
  weekly_rate_tzs?: number | null;
  monthly_rate_tzs?: number | null;
  deposit_tzs: number;
  one_way_fee_tzs: number;
  chauffeur_daily_tzs: number;
  image_url: string;
  gallery_urls: string[];
  features: string[];
  description_en: string;
  description_sw: string;
  insurance_type: string;
  insurance_expires_at?: string | null;
  latra_expires_at?: string | null;
  roadworthiness_expires_at?: string | null;
  is_verified: boolean;
  is_available: boolean;
  auto_locked_reason?: string | null;
  odometer_km?: number;
  next_service_km?: number;
  default_agreement_terms?: string | null;
  default_fuel_policy?: string;
  default_late_fee_tzs?: number;
  mileage_limit_km_per_day?: number;
  cancellation_policy?: string;
  requests_count?: number;
  pending_requests_count?: number;
  is_currently_rented?: boolean;
  current_rental_end_date?: string | null;
  next_available_date?: string | null;
  remaining_rental_days?: number | null;
  booked_ranges?: Array<{ start_date: string; end_date: string; status: string }>;
  active_booking_id?: string | null;
  active_booking_ref?: string | null;
  active_renter_name?: string | null;
  active_renter_phone?: string | null;
  active_renter_avatar?: string | null;
  views_count: number;
  rating_avg: number;
  trips_count: number;
  owner: OwnerBadge;
  addons: VehicleAddon[];
}

export interface InspectionRecord {
  odometer_km: number;
  fuel_level: string;
  spare_tyre_ok: boolean;
  keys_handed: boolean;
  exterior_ok: boolean;
  interior_ok: boolean;
  notes?: string;
  photos?: string[];
  recorded_by?: string;
  recorded_at?: string;
}

export interface TrafficFine {
  id: string;
  reference: string;
  reason: string;
  amount_tzs: number;
  infraction_date: string;
  logged_at?: string;
}

export interface Booking {
  id: string;
  booking_ref: string;
  vehicle_id: string;
  renter_id: string;
  owner_id: string;
  start_date: string;
  end_date: string;
  pickup_city: string;
  dropoff_city: string;
  rental_mode: string;
  intended_zone: string;
  cross_border_requested: boolean;
  channel?: string | null;
  pricing_mode?: "daily" | "hourly" | "per_km" | string;
  estimated_hours?: number | null;
  estimated_km?: number | null;
  business_id?: string | null;
  selected_addons: Array<{
    id: string;
    name_en: string;
    name_sw: string;
    cost_tzs: number;
  }>;
  base_amount_tzs: number;
  addons_amount_tzs: number;
  one_way_fee_tzs: number;
  deposit_tzs: number;
  total_amount_tzs: number;
  payment_method: string;
  corporate_lpo_ref?: string | null;
  status: string;
  handover_pin?: string | null;
  owner_signed_at?: string | null;
  renter_signed_at?: string | null;
  owner_signature_method?: string | null;
  renter_signature_method?: string | null;
  owner_signature_data?: string | null;
  renter_signature_data?: string | null;
  agreement_hash?: string | null;
  agreement_pdf_available?: boolean;
  custom_agreement_text?: string | null;
  invoice_items?: Array<{ label: string; amount_tzs: number }>;
  late_fee_per_day_tzs?: number;
  fuel_policy?: string;
  deposit_status?: "HELD" | "REFUND_PENDING" | "REFUNDED" | "PARTIALLY_DEDUCTED" | "DISPUTE_HOLD" | string;
  handover_inspection?: InspectionRecord | null;
  return_inspection?: InspectionRecord | null;
  fines?: TrafficFine[];
  co_driver_name?: string | null;
  co_driver_licence?: string | null;
  paid_at?: string | null;
  payment_status?: string;
  receipt_number?: string | null;
  receipt_verification_token?: string | null;
  transaction_ref?: string | null;
  voucher_no?: string | null;
  activated_at?: string | null;
  original_return_deadline?: string | null;
  current_return_deadline?: string | null;
  extension_history?: Array<{
    id: string;
    extra_days: number;
    extra_cost_tzs: number;
    original_return_deadline?: string | null;
    previous_end_date?: string;
    proposed_end_date?: string;
    proposed_return_deadline?: string | null;
    status: string;
    requested_by?: string;
    requested_at?: string;
    approved_by?: string | null;
    approved_at?: string | null;
  }>;
  handover_confirmed_at?: string | null;
  server_now?: string | null;
  rating?: number | null;
  review_text?: string | null;
  notes?: string | null;
  created_at: string;
  vehicle_title?: string | null;
  vehicle_slug?: string | null;
  vehicle_image?: string | null;
  vehicle_plate?: string | null;
  vehicle_category?: string | null;
  renter_name?: string | null;
  owner_name?: string | null;
  renter_info?: {
    id: string;
    full_name: string;
    email?: string | null;
    phone?: string | null;
    avatar_url?: string | null;
    city?: string | null;
    verification_status?: string | null;
    driving_licence_no?: string | null;
    nida_or_passport_masked?: string | null;
    emergency_contact_name?: string | null;
    emergency_contact_phone?: string | null;
  } | null;
  owner_info?: {
    id: string;
    full_name: string;
    business_name?: string | null;
    email?: string | null;
    phone?: string | null;
    avatar_url?: string | null;
    city?: string | null;
    verification_status?: string | null;
    tin_number?: string | null;
  } | null;
  role?: "owner" | "renter" | null;
}

export interface VehicleBlockedDate {
  id: string;
  start_date: string;
  end_date: string;
  reason?: string | null;
}

export interface VehicleAvailabilityResponse {
  vehicle_id: string;
  is_available: boolean;
  booked_ranges: Array<{ start_date: string; end_date: string; status: string }>;
  blocked_dates: VehicleBlockedDate[];
  active_holds: Array<{ id: string; start_date: string; end_date: string; expires_at: string }>;
}

export interface BookingQuoteResponse {
  vehicle_id: string;
  pricing_mode: string;
  days: number;
  estimated_hours?: number | null;
  estimated_km?: number | null;
  base_amount_tzs: number;
  chauffeur_amount_tzs: number;
  addons_amount_tzs: number;
  one_way_fee_tzs: number;
  deposit_tzs: number;
  total_amount_tzs: number;
  available: boolean;
  unavailable_reason?: string | null;
}

export interface BusinessAnalytics {
  vehicles_count: number;
  bookings_count: number;
  active_staff_count: number;
  confirmed_revenue_tzs: number;
}

export interface BusinessProfile {
  id: string;
  slug: string;
  owner_user_id: string;
  name: string;
  category: string;
  logo_url?: string | null;
  description?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  whatsapp_number?: string | null;
  city: string;
  operating_locations: string[];
  marketplace_enabled: boolean;
  payment_model: "agency" | "platform_collection" | string;
  commission_rate_bps?: number;
  verification_status: string;
  default_policies?: Record<string, unknown>;
  website_config?: Record<string, unknown>;
  custom_domain?: string | null;
  domain_verified?: boolean;
  is_active: boolean;
  my_role?: string | null;
  my_permissions?: string[];
  created_at?: string | null;
  analytics?: BusinessAnalytics;
}

export interface BusinessStaffMember {
  id: string;
  business_id: string;
  user_id: string;
  role: string;
  permissions: string[];
  effective_permissions: string[];
  is_active: boolean;
  joined_at?: string | null;
  user?: {
    id: string;
    full_name: string;
    email: string;
    username: string;
    phone?: string | null;
    avatar_url?: string | null;
  } | null;
}

export interface OwnerPaymentProfile {
  id: string;
  owner_id: string;
  account_holder_name: string;
  mobile_money_provider: "M-Pesa" | "Airtel Money" | "Mixx by Yas" | "HaloPesa" | string;
  mobile_money_number: string;
  bank_name?: string | null;
  bank_account_name?: string | null;
  bank_account_number_masked?: string | null;
  has_bank_account: boolean;
  default_payment_method: "MOBILE_MONEY" | "CASH" | string;
  verification_status: string;
  updated_at?: string | null;
}

export interface PaymentSubmission {
  id: string;
  payment_id: string;
  booking_id: string;
  payment_method: string;
  mobile_money_provider?: string | null;
  transaction_reference?: string | null;
  amount_tzs: number;
  payer_phone?: string | null;
  has_evidence: boolean;
  evidence_filename?: string | null;
  evidence_mime?: string | null;
  evidence_size?: number | null;
  notes?: string | null;
  status: string;
  reviewed_at?: string | null;
  review_notes?: string | null;
  created_at: string;
}

export interface PaymentAdjustment {
  id: string;
  kind: "PARTIAL_PAYMENT" | "ADJUSTMENT" | "REFUND" | "REVERSAL" | "DISPUTE" | string;
  amount_tzs: number;
  reason: string;
  reference?: string | null;
  created_by_name: string;
  created_at: string;
}

export interface DigitalReceipt {
  id: string;
  receipt_number: string;
  verification_token: string;
  booking_ref: string;
  vehicle_summary: string;
  owner_name: string;
  renter_name: string;
  amount_received_tzs: number;
  currency: string;
  payment_method: string;
  mobile_money_provider?: string | null;
  transaction_reference?: string | null;
  confirmed_at: string;
  confirmed_by_name: string;
  statement: string;
  pdf_available?: boolean;
  generated_at: string;
}

export interface PublicReceiptVerify {
  valid: boolean;
  status: string;
  receipt_number: string;
  booking_ref: string;
  vehicle_summary: string;
  owner_name: string;
  renter_masked_name: string;
  amount_received_tzs: number;
  currency: string;
  payment_method: string;
  mobile_money_provider?: string | null;
  transaction_reference_masked?: string | null;
  confirmed_at: string;
  confirmed_by_name: string;
  statement: string;
  generated_at: string;
}

export interface BookingPaymentDetail {
  id: string;
  booking_id: string;
  booking_ref: string;
  booking_status: string;
  vehicle_title?: string | null;
  vehicle_plate?: string | null;
  renter_id: string;
  renter_name?: string | null;
  owner_id: string;
  owner_name?: string | null;
  payment_method: "MOBILE_MONEY" | "CASH" | string;
  mobile_money_provider?: string | null;
  owner_account_name?: string | null;
  owner_mobile_number?: string | null;
  owner_provider?: string | null;
  amount_due_tzs: number;
  amount_paid_tzs: number;
  remaining_tzs: number;
  currency: string;
  payment_status: string;
  verification_source: string;
  confirmed_at?: string | null;
  confirmed_by_name?: string | null;
  rejection_reason?: string | null;
  dispute_reason?: string | null;
  locked: boolean;
  instructions: {
    mode: string;
    title: string;
    provider?: string | null;
    account_name?: string | null;
    mobile_number?: string | null;
    amount_due_tzs: number;
    remaining_tzs: number;
    currency: string;
    disclaimer: string;
    steps: string[];
  };
  submissions: PaymentSubmission[];
  adjustments: PaymentAdjustment[];
  receipt?: DigitalReceipt | null;
  created_at: string;
  updated_at: string;
}

export interface OwnerPaymentsDashboardData {
  counts: {
    all: number;
    pending: number;
    unpaid_cash: number;
    confirmed: number;
    partial: number;
    rejected: number;
    refunded: number;
    disputed: number;
  };
  total_confirmed_tzs: number;
  total_pending_tzs: number;
  profile: OwnerPaymentProfile | null;
  payments: BookingPaymentDetail[];
}

export interface ConversationSummary {
  topic: string;
  peer_id: string;
  peer_name: string;
  peer_username: string;
  peer_avatar?: string | null;
  peer_city?: string | null;
  peer_role?: "owner" | "renter" | "group" | string;
  kind?: "direct" | "group";
  members_count?: number;
  verification_status?: string;
  booking_id?: string | null;
  booking_ref?: string | null;
  booking_status?: string | null;
  vehicle_title?: string | null;
  vehicle_plate?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  total_amount_tzs?: number | null;
  last_message?: string | null;
  last_at?: string | null;
}

export interface NotificationItem {
  id: string;
  kind: string;
  title: string;
  body: string;
  link?: string | null;
  booking_id?: string | null;
  is_read: boolean;
  created_at?: string | null;
}

export interface NotificationsResponse {
  unread_count: number;
  pending_requests_count: number;
  total_requests_count: number;
  notifications: NotificationItem[];
}

export const FALLBACK_VEHICLES: Vehicle[] = [
  {
    id: "fallback-1",
    slug: "toyota-land-cruiser-prado-tx-dar",
    owner_id: "11111111-1111-4111-8111-111111111101",
    title: "Toyota Land Cruiser Prado TX-L",
    make: "Toyota",
    model: "Land Cruiser Prado",
    year: 2021,
    plate_number: "T 482 DQX",
    category: "SUV",
    transmission: "Automatic",
    fuel_type: "Diesel",
    seats: 7,
    city: "Dar es Salaam",
    operating_zone: "Upcountry Paved Roads",
    cross_border_allowed: true,
    rental_mode: "both",
    daily_rate_tzs: 280000,
    weekly_rate_tzs: 1750000,
    monthly_rate_tzs: 6200000,
    deposit_tzs: 500000,
    one_way_fee_tzs: 350000,
    chauffeur_daily_tzs: 70000,
    image_url: "/images/car-prado.jpg",
    gallery_urls: ["/images/car-prado.jpg", "/images/hero-tanzania.jpg"],
    features: ["4WD Full-Time", "Dual Zone A/C", "Leather Seats", "Commercial Insurance"],
    description_en:
      "Immaculate 2021 Prado TX-L ideal for corporate missions, embassy travel, and smooth upcountry highways from Dar es Salaam to Dodoma or Arusha.",
    description_sw:
      "Toyota Land Cruiser Prado TX-L safi ya 2021 inayofaa kwa safari za kiofisi, ubalozi, na safari za mikoani kutoka Dar es Salaam kwenda Dodoma au Arusha.",
    insurance_type: "Commercial Hire & Reward",
    insurance_expires_at: "2027-08-01",
    latra_expires_at: "2027-06-15",
    roadworthiness_expires_at: "2027-05-01",
    is_verified: true,
    is_available: true,
    views_count: 142,
    rating_avg: 4.96,
    trips_count: 48,
    owner: {
      id: "11111111-1111-4111-8111-111111111101",
      username: "masaki_exec",
      full_name: "Amina Hassan",
      business_name: "Masaki Executive Mobility",
      account_type: "business",
      verification_status: "VERIFIED",
      city: "Dar es Salaam",
    },
    addons: [
      { id: "a1", name_en: "Child Safety Seat", name_sw: "Kiti cha Mtoto", price_tzs: 15000, pricing_type: "daily" },
      { id: "a2", name_en: "Airport Meet & Greet (JNIA)", name_sw: "Kupokewa Uwanja wa Ndege (JNIA)", price_tzs: 40000, pricing_type: "flat" },
    ],
  },
  {
    id: "fallback-2",
    slug: "land-cruiser-78-safari-4x4-arusha",
    owner_id: "11111111-1111-4111-8111-111111111102",
    title: "Toyota Land Cruiser 78 Safari 4x4",
    make: "Toyota",
    model: "Land Cruiser 78",
    year: 2020,
    plate_number: "T 719 EAA",
    category: "Safari 4x4",
    transmission: "Manual",
    fuel_type: "Diesel",
    seats: 5,
    city: "Arusha",
    operating_zone: "Safari & National Parks",
    cross_border_allowed: true,
    rental_mode: "both",
    daily_rate_tzs: 420000,
    weekly_rate_tzs: 2650000,
    monthly_rate_tzs: 9500000,
    deposit_tzs: 800000,
    one_way_fee_tzs: 450000,
    chauffeur_daily_tzs: 110000,
    image_url: "/images/car-safari.jpg",
    gallery_urls: ["/images/car-safari.jpg", "/images/hero-tanzania.jpg"],
    features: ["Dual Fuel Tanks", "Snorkel & Diff Lock", "2 Spare Tyres", "COMESA Ready"],
    description_en:
      "Expedition-ready Land Cruiser 78 outfitted for Serengeti, Ngorongoro, Tarangire, and cross-border Kenya overland journeys.",
    description_sw:
      "Land Cruiser 78 iliyoandaliwa mahsusi kwa safari za mbugani Serengeti, Ngorongoro, Tarangire, na kuvuka mpaka kwenda Kenya.",
    insurance_type: "Commercial Safari & COMESA",
    insurance_expires_at: "2027-10-01",
    latra_expires_at: "2027-09-01",
    roadworthiness_expires_at: "2027-07-01",
    is_verified: true,
    is_available: true,
    views_count: 218,
    rating_avg: 4.98,
    trips_count: 64,
    owner: {
      id: "11111111-1111-4111-8111-111111111102",
      username: "kili_overland",
      full_name: "Baraka Mollel",
      business_name: "Kilimanjaro Overland Fleet",
      account_type: "business",
      verification_status: "VERIFIED",
      city: "Arusha",
    },
    addons: [
      { id: "a3", name_en: "2-Person Rooftop Tent + Bedding", name_sw: "Hema la Juu ya Gari + Matandiko", price_tzs: 65000, pricing_type: "daily" },
      { id: "a4", name_en: "12V Engel Car Fridge (40L)", name_sw: "Friji ya Gari 12V (Lita 40)", price_tzs: 35000, pricing_type: "daily" },
    ],
  },
  {
    id: "fallback-3",
    slug: "toyota-harrier-executive-dar",
    owner_id: "11111111-1111-4111-8111-111111111101",
    title: "Toyota Harrier Hybrid Elegance",
    make: "Toyota",
    model: "Harrier",
    year: 2020,
    plate_number: "T 308 EBM",
    category: "SUV",
    transmission: "Automatic",
    fuel_type: "Hybrid",
    seats: 5,
    city: "Dar es Salaam",
    operating_zone: "City Only",
    cross_border_allowed: false,
    rental_mode: "both",
    daily_rate_tzs: 165000,
    weekly_rate_tzs: 1020000,
    monthly_rate_tzs: 3600000,
    deposit_tzs: 300000,
    one_way_fee_tzs: 250000,
    chauffeur_daily_tzs: 55000,
    image_url: "/images/car-harrier.jpg",
    gallery_urls: ["/images/car-harrier.jpg"],
    features: ["Fuel-Saving Hybrid", "360 Camera", "Push Start", "Masaki / CBD Pickup"],
    description_en:
      "Quiet, refined, and fuel-efficient Toyota Harrier Hybrid tailored for business meetings across Dar es Salaam, Masaki, and Posta.",
    description_sw:
      "Toyota Harrier Hybrid yenye utulivu na matumizi madogo ya mafuta kwa mikutano ya biashara Dar es Salaam, Masaki, na Posta.",
    insurance_type: "Commercial Hire & Reward",
    insurance_expires_at: "2027-07-01",
    latra_expires_at: "2027-05-01",
    roadworthiness_expires_at: "2027-04-01",
    is_verified: true,
    is_available: true,
    views_count: 96,
    rating_avg: 4.91,
    trips_count: 39,
    owner: {
      id: "11111111-1111-4111-8111-111111111101",
      username: "masaki_exec",
      full_name: "Amina Hassan",
      business_name: "Masaki Executive Mobility",
      account_type: "business",
      verification_status: "VERIFIED",
      city: "Dar es Salaam",
    },
    addons: [],
  },
  {
    id: "fallback-4",
    slug: "toyota-alphard-vip-zanzibar",
    owner_id: "11111111-1111-4111-8111-111111111101",
    title: "Toyota Alphard Executive Lounge",
    make: "Toyota",
    model: "Alphard",
    year: 2021,
    plate_number: "Z 914 KL",
    category: "Luxury",
    transmission: "Automatic",
    fuel_type: "Petrol",
    seats: 7,
    city: "Zanzibar",
    operating_zone: "City Only",
    cross_border_allowed: false,
    rental_mode: "chauffeur",
    daily_rate_tzs: 340000,
    weekly_rate_tzs: 2100000,
    monthly_rate_tzs: 7400000,
    deposit_tzs: 400000,
    one_way_fee_tzs: 0,
    chauffeur_daily_tzs: 0,
    image_url: "/images/car-alphard.jpg",
    gallery_urls: ["/images/car-alphard.jpg"],
    features: ["Chauffeur Included", "Captain Chairs", "Privacy Glass", "Stone Town & Nungwi"],
    description_en:
      "First-class chauffeur-driven Toyota Alphard in Zanzibar for VIP airport transfers, diplomatic visits, and coastal resort travel.",
    description_sw:
      "Toyota Alphard ya hadhi ya juu pamoja na dereva Zanzibar kwa safari za VIP, wageni wa heshima, na hoteli za fukweni.",
    insurance_type: "Commercial VIP Chauffeur",
    insurance_expires_at: "2027-09-15",
    latra_expires_at: "2027-08-20",
    roadworthiness_expires_at: "2027-07-10",
    is_verified: true,
    is_available: true,
    views_count: 165,
    rating_avg: 5.0,
    trips_count: 52,
    owner: {
      id: "11111111-1111-4111-8111-111111111101",
      username: "masaki_exec",
      full_name: "Amina Hassan",
      business_name: "Masaki Executive Mobility",
      account_type: "business",
      verification_status: "VERIFIED",
      city: "Dar es Salaam",
    },
    addons: [],
  },
  {
    id: "fallback-5",
    slug: "toyota-rav4-hybrid-dodoma",
    owner_id: "11111111-1111-4111-8111-111111111102",
    title: "Toyota RAV4 AWD Adventure",
    make: "Toyota",
    model: "RAV4",
    year: 2021,
    plate_number: "T 552 DZR",
    category: "SUV",
    transmission: "Automatic",
    fuel_type: "Hybrid",
    seats: 5,
    city: "Dodoma",
    operating_zone: "Upcountry Paved Roads",
    cross_border_allowed: false,
    rental_mode: "both",
    daily_rate_tzs: 145000,
    weekly_rate_tzs: 900000,
    monthly_rate_tzs: 3200000,
    deposit_tzs: 250000,
    one_way_fee_tzs: 280000,
    chauffeur_daily_tzs: 55000,
    image_url: "/images/car-rav4.jpg",
    gallery_urls: ["/images/car-rav4.jpg"],
    features: ["AWD", "Low Fuel Consumption", "Corporate LPO Accepted", "Dodoma Delivery"],
    description_en:
      "Dependable all-wheel-drive Toyota RAV4 stationed in Dodoma for government engagements, NGO field visits, and clean weekend drives.",
    description_sw:
      "Toyota RAV4 AWD ya kuaminika iliyopo Dodoma kwa shughuli za kiserikali, ziara za mashirika (NGO), na safari za starehe.",
    insurance_type: "Commercial Hire & Reward",
    insurance_expires_at: "2027-07-20",
    latra_expires_at: "2027-06-10",
    roadworthiness_expires_at: "2027-05-15",
    is_verified: true,
    is_available: true,
    views_count: 84,
    rating_avg: 4.88,
    trips_count: 31,
    owner: {
      id: "11111111-1111-4111-8111-111111111102",
      username: "kili_overland",
      full_name: "Baraka Mollel",
      business_name: "Kilimanjaro Overland Fleet",
      account_type: "business",
      verification_status: "VERIFIED",
      city: "Arusha",
    },
    addons: [],
  },
  {
    id: "fallback-6",
    slug: "toyota-prado-kilimanjaro-arusha",
    owner_id: "11111111-1111-4111-8111-111111111102",
    title: "Toyota Land Cruiser Prado Kilimanjaro Edition",
    make: "Toyota",
    model: "Land Cruiser Prado",
    year: 2022,
    plate_number: "T 883 ECK",
    category: "Safari 4x4",
    transmission: "Automatic",
    fuel_type: "Diesel",
    seats: 7,
    city: "Moshi",
    operating_zone: "Safari & National Parks",
    cross_border_allowed: true,
    rental_mode: "both",
    daily_rate_tzs: 310000,
    weekly_rate_tzs: 1950000,
    monthly_rate_tzs: 6900000,
    deposit_tzs: 500000,
    one_way_fee_tzs: 300000,
    chauffeur_daily_tzs: 85000,
    image_url: "/images/hero-tanzania.jpg",
    gallery_urls: ["/images/hero-tanzania.jpg", "/images/car-prado.jpg"],
    features: ["KIA Airport Delivery", "All-Terrain Tyres", "7-Seater Comfort", "Cross-Border Ready"],
    description_en:
      "Modern 2022 Prado stationed near Kilimanjaro International Airport (JRO) and Moshi for Northern Circuit lodges and Arusha meetings.",
    description_sw:
      "Toyota Prado ya kisasa (2022) karibu na Uwanja wa Ndege wa Kilimanjaro (JRO) na Moshi kwa safari za Kaskazini na Arusha.",
    insurance_type: "Commercial Safari & COMESA",
    insurance_expires_at: "2027-09-25",
    latra_expires_at: "2027-08-10",
    roadworthiness_expires_at: "2027-07-05",
    is_verified: true,
    is_available: true,
    views_count: 112,
    rating_avg: 4.95,
    trips_count: 27,
    owner: {
      id: "11111111-1111-4111-8111-111111111102",
      username: "kili_overland",
      full_name: "Baraka Mollel",
      business_name: "Kilimanjaro Overland Fleet",
      account_type: "business",
      verification_status: "VERIFIED",
      city: "Arusha",
    },
    addons: [],
  },
];

let unauthorizedHandler: (() => void) | null = null;

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function registerUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedHandler = fn;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }
  const authRoute = path.startsWith("/api/auth/");
  const url =
    authRoute && typeof window !== "undefined"
      ? `${window.location.origin}${path}`
      : `${getApiUrl()}${path}`;
  const res = await fetch(url, {
    ...options,
    headers,
    cache: "no-store",
    credentials: authRoute ? "include" : "same-origin",
  });
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith("/api/auth/login") && !path.startsWith("/api/auth/logout")) {
      unauthorizedHandler?.();
    }
    let msg = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      msg = data.detail || msg;
    } catch {
      // ignore json parse error
    }
    throw new ApiError(msg, res.status);
  }
  return res.json();
}

export async function fetchRealtimeTicket(
  scope: "admin_stream" | "user_stream" | "support_stream" | "doc_image",
  token: string,
  resourceId?: string
): Promise<string | null> {
  try {
    const res = await apiFetch<{ ticket: string }>(
      "/api/auth/realtime-ticket",
      {
        method: "POST",
        body: JSON.stringify({ scope, resource_id: resourceId || null }),
      },
      token
    );
    return res.ticket || null;
  } catch {
    return null;
  }
}
