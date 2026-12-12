export interface CustomerVehicle {
  id: string;
  owner_user_id: string;
  make: string;
  model: string;
  year: number;
  plate_number: string;
  color: string;
  category: string;
  transmission: "Automatic" | "Manual";
  fuel_type: string;
  current_fuel_level: string;
  odometer_km: number;
  photos: string[];
  special_instructions?: string | null;
  created_at?: string | null;
}

export interface DriverPublicReview {
  rating: number;
  comment?: string | null;
  customer_first_name: string;
  date?: string | null;
}

export interface PublicDriverProfile {
  profile_id: string;
  driver_user_id: string;
  display_name: string;
  profile_photo_url?: string | null;
  badges: string[];
  years_experience: number;
  licence_categories: string[];
  transmission_capability: "both" | "automatic" | "manual";
  vehicle_categories: string[];
  languages: string[];
  bio?: string | null;
  training_certificates: Array<{ title?: string; issuer?: string; year?: number }>;
  base_city: string;
  service_areas: string[];
  working_hours: Record<string, string>;
  is_available: boolean;
  rating_avg: number;
  completed_bookings_count: number;
  distance_km?: number | null;
  eta_minutes: number;
  estimated_price_tzs?: number | null;
  approx_lat?: number | null;
  approx_lng?: number | null;
  reviews: DriverPublicReview[];
}

export interface DriverFullProfile {
  id: string;
  user_id: string;
  application_status:
    | "DRAFT"
    | "SUBMITTED"
    | "UNDER_REVIEW"
    | "ADDITIONAL_INFORMATION_REQUIRED"
    | "APPROVED"
    | "REJECTED"
    | "SUSPENDED"
    | "EXPIRED";
  display_name: string;
  email?: string | null;
  phone?: string | null;
  profile_photo_url?: string | null;
  date_of_birth?: string | null;
  residential_address?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  phone_verified: boolean;
  identity_doc_type: "NIDA" | "PASSPORT" | "NATIONAL_ID";
  identity_doc_number?: string | null;
  identity_verified: boolean;
  has_identity_front: boolean;
  has_identity_back: boolean;
  has_selfie_liveness: boolean;
  has_licence_photo: boolean;
  licence_number?: string | null;
  licence_categories: string[];
  licence_expiry_date?: string | null;
  licence_days_to_expiry?: number | null;
  licence_expired: boolean;
  years_experience: number;
  transmission_capability: "both" | "automatic" | "manual";
  vehicle_categories: string[];
  bio?: string | null;
  previous_employers: string[];
  languages: string[];
  training_certificates: Array<{ title: string; issuer?: string; year?: number }>;
  references_list: Array<{ name: string; phone?: string; relation?: string }>;
  is_available: boolean;
  eligible_for_bookings: boolean;
  working_hours: Record<string, string>;
  service_areas: string[];
  base_city: string;
  current_lat?: number | null;
  current_lng?: number | null;
  last_location_at?: string | null;
  location_consent: boolean;
  data_processing_consent: boolean;
  payout_provider: string;
  payout_number?: string | null;
  payout_account_name?: string | null;
  admin_review_notes?: string | null;
  requested_documents_note?: string | null;
  verified_at?: string | null;
  verification_history: Array<{ status: string; actor: string; notes: string; at: string }>;
  rating_avg: number;
  completed_bookings_count: number;
  documents_meta?: Record<string, boolean>;
}

export interface DriverPricingConfig {
  one_way_base_tzs: number;
  return_trip_base_tzs: number;
  hourly_rate_tzs: number;
  half_day_rate_tzs: number;
  full_day_rate_tzs: number;
  long_distance_per_km_tzs: number;
  per_km_tzs: number;
  extra_stop_fee_tzs: number;
  waiting_fee_per_15m_tzs: number;
  overtime_per_hour_tzs: number;
  cancellation_fee_tzs: number;
  commission_pct: number;
  cancellation_policy_text: string;
}

export interface DriverEstimateResult {
  estimated_distance_km: number;
  estimated_drive_minutes: number;
  base_fare_tzs: number;
  distance_fee_tzs: number;
  stops_fee_tzs: number;
  waiting_fee_tzs: number;
  overtime_fee_tzs: number;
  platform_commission_tzs: number;
  driver_earnings_tzs: number;
  total_amount_tzs: number;
  commission_pct: number;
  cancellation_policy: string;
}

export interface AssignedDriverCard {
  user_id: string;
  profile_id?: string | null;
  full_name: string;
  profile_photo_url?: string | null;
  phone?: string | null;
  email?: string | null;
  identity_verified: boolean;
  identity_doc_type: string;
  identity_doc_masked?: string | null;
  licence_number?: string | null;
  licence_categories: string[];
  licence_expiry_date?: string | null;
  years_experience: number;
  transmission_capability: string;
  languages: string[];
  rating_avg: number;
  completed_bookings_count: number;
  eta_minutes: number;
  payout_provider: string;
  payout_number?: string | null;
  payout_account_name?: string | null;
}

export interface HandoverChecklistData {
  scratches?: string;
  existing_damage?: string;
  fuel_level?: string;
  odometer_km?: number;
  accessories?: string[];
  keys_count?: number;
  photos?: string[];
  customer_notes?: string;
  driver_notes?: string;
  customer_confirmed_at?: string;
  customer_confirmed_by?: string;
  driver_confirmed_at?: string;
  driver_confirmed_by?: string;
  disagreements?: Array<{ by: string; role: string; note: string; at: string }>;
  updated_at?: string;
}

export interface DriverBookingDetail {
  id: string;
  booking_ref: string;
  role: "customer" | "driver" | "admin" | "candidate";
  status: string;
  booking_type: string;
  discovery_mode: string;
  preferred_driver_id?: string | null;
  booking_date: string;
  pickup_time: string;
  duration_hours: number;
  estimated_distance_km: number;
  pickup_lat: number;
  pickup_lng: number;
  pickup_address: string;
  pickup_city: string;
  pickup_landmark?: string | null;
  pickup_instructions?: string | null;
  dest_lat: number;
  dest_lng: number;
  dest_address: string;
  dest_city: string;
  dest_instructions?: string | null;
  stops: Array<{ lat: number; lng: number; address: string; label?: string }>;
  handover_to_recipient: boolean;
  recipient_name?: string | null;
  recipient_phone?: string | null;
  vehicle_snapshot: Record<string, unknown>;
  customer?: {
    user_id: string;
    full_name: string;
    phone?: string | null;
    email?: string | null;
    avatar_url?: string | null;
    verification_status: string;
    emergency_contact_name?: string | null;
    emergency_contact_phone?: string | null;
  } | null;
  assigned_driver?: AssignedDriverCard | null;
  trip_start_otp?: string | null;
  delivery_confirm_otp?: string | null;
  accepted_at?: string | null;
  arrived_at?: string | null;
  started_at?: string | null;
  destination_reached_at?: string | null;
  completed_at?: string | null;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  pre_trip_inspection?: HandoverChecklistData | null;
  post_trip_inspection?: HandoverChecklistData | null;
  base_fare_tzs: number;
  distance_fee_tzs: number;
  stops_fee_tzs: number;
  waiting_fee_tzs: number;
  overtime_fee_tzs: number;
  cancellation_fee_tzs: number;
  platform_commission_tzs: number;
  driver_earnings_tzs: number;
  total_amount_tzs: number;
  payment_method: string;
  payment_status: string;
  payer_phone?: string | null;
  payment_reference?: string | null;
  has_payment_evidence?: boolean;
  payment_evidence_url?: string | null;
  payment_confirmed_at?: string | null;
  payment_confirmed_by_name?: string | null;
  receipt_number?: string | null;
  receipt_verification_token?: string | null;
  location_tracking_enabled: boolean;
  last_driver_lat?: number | null;
  last_driver_lng?: number | null;
  last_driver_heading?: number | null;
  last_driver_speed_kmh?: number | null;
  last_driver_loc_at?: string | null;
  route_deviation_alert: boolean;
  delay_alert: boolean;
  location_trail?: Array<{
    lat: number;
    lng: number;
    speed_kmh?: number | null;
    heading?: number | null;
    recorded_at?: string | null;
  }>;
  incidents?: Array<{
    id: string;
    kind: string;
    severity: string;
    reporter_role: string;
    description: string;
    status: string;
    admin_notes?: string | null;
    created_at?: string | null;
  }>;
  customer_rating?: number | null;
  customer_review?: string | null;
  driver_rating?: number | null;
  driver_review?: string | null;
  dispute_reason?: string | null;
  dispute_resolution?: string | null;
  created_at?: string | null;
}

export interface DriverDashboardBrief {
  id: string;
  booking_ref: string;
  status: string;
  booking_type: string;
  discovery_mode: string;
  booking_date: string;
  pickup_time: string;
  duration_hours: number;
  pickup_address: string;
  pickup_city: string;
  dest_address: string;
  dest_city: string;
  estimated_distance_km: number;
  vehicle_summary: string;
  vehicle_plate?: string | null;
  customer_name: string;
  total_amount_tzs: number;
  driver_earnings_tzs: number;
  payment_method: string;
  payment_status: string;
  payer_phone?: string | null;
  has_payment_evidence?: boolean;
  created_at?: string | null;
}

export interface DriverDashboardData {
  profile: DriverFullProfile;
  hired_status?: string;
  active_hired_booking_id?: string | null;
  active_hired_booking_ref?: string | null;
  expiry_warning?: string | null;
  kpis: {
    pending_requests: number;
    active_trips: number;
    completed_trips: number;
    total_earnings_tzs: number;
    confirmed_payouts_tzs: number;
    rating_avg: number;
  };
  pending_requests: DriverDashboardBrief[];
  my_bookings: DriverDashboardBrief[];
  reviews: Array<{
    booking_ref: string;
    rating: number;
    review?: string | null;
    customer_name: string;
    date?: string | null;
  }>;
}

export interface TanzaniaPlace {
  name: string;
  city: string;
  lat: number;
  lng: number;
}

export const TANZANIA_PLACES: TanzaniaPlace[] = [
  { name: "Masaki / Slipway, Dar es Salaam", city: "Dar es Salaam", lat: -6.7484, lng: 39.2779 },
  { name: "Oysterbay / Coco Beach, Dar es Salaam", city: "Dar es Salaam", lat: -6.7745, lng: 39.2825 },
  { name: "Julius Nyerere Int'l Airport (JNIA)", city: "Dar es Salaam", lat: -6.8781, lng: 39.2026 },
  { name: "Dar es Salaam CBD / Serena Hotel", city: "Dar es Salaam", lat: -6.8141, lng: 39.2896 },
  { name: "Mlimani City Mall, Dar es Salaam", city: "Dar es Salaam", lat: -6.7736, lng: 39.2206 },
  { name: "Mikocheni / Shoppers Plaza, Dar es Salaam", city: "Dar es Salaam", lat: -6.7662, lng: 39.2547 },
  { name: "Kariakoo Market, Dar es Salaam", city: "Dar es Salaam", lat: -6.8206, lng: 39.2738 },
  { name: "Upanga East, Dar es Salaam", city: "Dar es Salaam", lat: -6.8075, lng: 39.2798 },
  { name: "Arusha Clock Tower / CBD", city: "Arusha", lat: -3.3731, lng: 36.6943 },
  { name: "Njiro Complex, Arusha", city: "Arusha", lat: -3.4046, lng: 36.7062 },
  { name: "Kilimanjaro Int'l Airport (JRO)", city: "Moshi", lat: -3.4294, lng: 37.0745 },
  { name: "Moshi Town Center", city: "Moshi", lat: -3.3349, lng: 37.3404 },
  { name: "Stone Town, Zanzibar", city: "Zanzibar", lat: -6.1659, lng: 39.1912 },
  { name: "Dodoma City Center", city: "Dodoma", lat: -6.1731, lng: 35.7419 },
  { name: "Mwanza Rock City Mall", city: "Mwanza", lat: -2.5164, lng: 32.9175 },
];

export const BOOKING_TYPES = [
  { id: "ONE_WAY", label: "One-Way Trip", hint: "Point A to Point B drive in your vehicle" },
  { id: "RETURN_TRIP", label: "Return Trip", hint: "Round-trip with driver returning your car" },
  { id: "HOURLY", label: "Hourly Driver", hint: "Flexible hourly executive / event driver" },
  { id: "HALF_DAY", label: "Half-Day (4–5 hrs)", hint: "Meetings, errands, or afternoon events" },
  { id: "FULL_DAY", label: "Full-Day (8–10 hrs)", hint: "Dedicated driver for the whole day" },
  { id: "LONG_DISTANCE", label: "Long-Distance", hint: "Upcountry highways (e.g., Dar → Arusha/Dodoma)" },
  { id: "SCHEDULED", label: "Scheduled Future", hint: "Reserve a verified driver for a future date" },
  { id: "MULTI_STOP", label: "Multi-Destination", hint: "Add multiple stops on your map route" },
] as const;
