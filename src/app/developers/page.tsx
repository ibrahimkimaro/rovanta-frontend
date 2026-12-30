"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Code2,
  Copy,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  Terminal,
  Webhook,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

type EndpointKey = "vehicles" | "availability" | "quote" | "booking" | "webhook";

const ENDPOINT_SAMPLES: Record<
  EndpointKey,
  {
    method: string;
    path: string;
    title: string;
    desc: string;
    curl: string;
    response: string;
  }
> = {
  vehicles: {
    method: "GET",
    path: "/api/vehicles?city=Dar+es+Salaam&pricing_mode=hourly",
    title: "Search Verified Fleet & Business Inventory",
    desc: "Filter available vehicles by city, destination region (respecting owner travel rules), category, pricing mode (daily/hourly/per_km), use case, or business_id.",
    curl: `curl -X GET "https://api.rideflare.com/api/vehicles?city=Dar+es+Salaam&destination_region=Arusha&pricing_mode=daily" \\
  -H "Accept: application/json" \\
  -H "Authorization: Bearer <YOUR_API_TOKEN>"`,
    response: `[
  {
    "id": "8e41c9a0-...",
    "slug": "toyota-land-cruiser-prado-tx",
    "title": "2022 Toyota Land Cruiser Prado TX",
    "city": "Dar es Salaam",
    "travel_scope": "ALL_TANZANIA",
    "pricing_modes": ["daily", "hourly"],
    "daily_rate_tzs": 240000,
    "hourly_rate_tzs": 40000,
    "deposit_tzs": 400000,
    "is_available": true
  }
]`,
  },
  availability: {
    method: "GET",
    path: "/api/vehicles/{vehicle_id}/availability",
    title: "Real-Time 3-Layer Availability Check",
    desc: "Returns confirmed booking windows, owner-blocked maintenance dates, and active 15-minute checkout holds so your app never double-books.",
    curl: `curl -X GET "https://api.rideflare.com/api/vehicles/8e41c9a0-.../availability" \\
  -H "Accept: application/json"`,
    response: `{
  "vehicle_id": "8e41c9a0-...",
  "is_available": true,
  "booked_ranges": [
    { "start_date": "2026-12-28", "end_date": "2026-12-31", "status": "ACTIVE" }
  ],
  "blocked_dates": [
    { "id": "blk-01", "start_date": "2027-01-05", "end_date": "2027-01-06", "reason": "Scheduled Service" }
  ],
  "active_holds": []
}`,
  },
  quote: {
    method: "POST",
    path: "/api/bookings/quote",
    title: "Authoritative Price Quote & Conflict Check",
    desc: "Calculates exact Daily, Weekly, Hourly, or Per-KM Moving totals including chauffeur fees, add-ons, one-way fees, and deposit custody.",
    curl: `curl -X POST "https://api.rideflare.com/api/bookings/quote" \\
  -H "Content-Type: application/json" \\
  -d '{
    "vehicle_id": "8e41c9a0-...",
    "start_date": "2027-01-10",
    "end_date": "2027-01-10",
    "pricing_mode": "per_km",
    "estimated_km": 35,
    "pickup_city": "Dar es Salaam",
    "dropoff_city": "Dar es Salaam",
    "rental_mode": "chauffeur"
  }'`,
    response: `{
  "vehicle_id": "8e41c9a0-...",
  "pricing_mode": "per_km",
  "base_amount_tzs": 162500,
  "chauffeur_amount_tzs": 0,
  "addons_amount_tzs": 0,
  "deposit_tzs": 200000,
  "total_amount_tzs": 362500,
  "available": true
}`,
  },
  booking: {
    method: "POST",
    path: "/api/bookings",
    title: "Create Atomic Reservation (Partner API Channel)",
    desc: "Creates a concurrency-safe reservation using PostgreSQL row locking (SELECT ... FOR UPDATE), generates a unique reference, and notifies the fleet owner.",
    curl: `curl -X POST "https://api.rideflare.com/api/bookings" \\
  -H "Content-Type: application/json" \\
  -H "Authorization: Bearer <YOUR_API_TOKEN>" \\
  -d '{
    "vehicle_id": "8e41c9a0-...",
    "start_date": "2027-01-10",
    "end_date": "2027-01-13",
    "pickup_city": "Dar es Salaam",
    "dropoff_city": "Dar es Salaam",
    "rental_mode": "self_drive",
    "pricing_mode": "daily",
    "channel": "partner_api",
    "payment_method": "MOBILE_MONEY"
  }'`,
    response: `{
  "id": "b7f2c110-...",
  "booking_ref": "MRL-2027-4821",
  "status": "REQUESTED",
  "channel": "partner_api",
  "total_amount_tzs": 1120000,
  "handover_pin": "492817"
}`,
  },
  webhook: {
    method: "WEBHOOK",
    path: "POST https://your-partner-site.com/webhooks/rideflare",
    title: "Signed Real-Time Lifecycle Webhooks",
    desc: "Receive HMAC-SHA256 signed notifications whenever a booking is approved, dual-signed, paid, or completed.",
    curl: `// Verify X-RideFlare-Signature header in Node.js
import crypto from "crypto";

const expected = crypto
  .createHmac("sha256", process.env.MYRYDELINK_WEBHOOK_SECRET)
  .update(rawBody)
  .digest("hex");

if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
  return res.status(401).send("Invalid signature");
}`,
    response: `{
  "event": "payment.confirmed",
  "timestamp": "2027-01-10T09:14:22Z",
  "business_id": "biz-9012-...",
  "data": {
    "booking_ref": "MRL-2027-4821",
    "status": "READY_FOR_HANDOVER",
    "payment_status": "OWNER_CONFIRMED",
    "receipt_number": "RCT-2027-99102"
  }
}`,
  },
};

export default function DevelopersApiPage() {
  const { lang } = useI18n();
  const isSw = lang === "sw";
  const [activeTab, setActiveTab] = useState<EndpointKey>("vehicles");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const sample = ENDPOINT_SAMPLES[activeTab];

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const widgetSnippet = `<iframe
  src="https://rideflare.com/b/your-business-slug?embed=true"
  width="100%"
  height="720"
  style="border:0;border-radius:16px;"
  loading="lazy"
  title="Book with RideFlare"
></iframe>`;

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Hero */}
      <section className="border-b border-neutral-200/80 bg-white dark:border-zinc-800 dark:bg-[#0B0B0E]">
        <div className="mx-auto max-w-full px-4 py-16 sm:px-8 lg:px-12">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="max-w-4xl"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
              <Code2 className="h-3.5 w-3.5" />
              {isSw ? "RideFlare API & Waendelezaji" : "RideFlare Developer API"}
            </span>
            <h1 className="mt-4 font-display text-3xl font-bold tracking-[-0.03em] sm:text-5xl">
              {isSw
                ? "Unganisha Ukodishaji Magari & Madereva Kwenye Mfumo Wako."
                : "Integrate Live Vehicle Rentals & Drivers Into Any App or Website."}
            </h1>
            <p className="mt-4 text-base leading-relaxed text-neutral-600 dark:text-zinc-400">
              {isSw
                ? "Tumia REST API yetu ya haraka kuangalia upatikanaji wa magari moja kwa moja, kukokotoa bei za siku/saa/KM, na kutuma maombi ya uhifadhi yaliyolindwa dhidi ya double-booking."
                : "Connect hotels, travel portals, corporate ERPs, and partner apps directly to RideFlare's centralized booking engine with real-time availability, atomic locking, and signed webhooks."}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/developers/dashboard"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-6 py-3 text-xs font-bold text-white shadow-md shadow-amber-700/20 hover:brightness-110"
              >
                {isSw ? "Fungua Dashibodi ya API" : "Open Developer Portal"}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/developers/register"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-xs font-semibold hover:border-amber-500 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-amber-400"
              >
                {isSw ? "Sajili Shirika la API" : "Register Developer Org"}
              </Link>
              <Link
                href="/developers/plans"
                className="inline-flex items-center gap-2 rounded-full border border-neutral-300 bg-white px-5 py-3 text-xs font-semibold hover:border-amber-500 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-amber-400"
              >
                {isSw ? "Mipango ya API" : "API Plans & Sandbox"}
              </Link>
            </div>
          </motion.div>

          <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: KeyRound, title: "Bearer / Scoped API Keys", desc: "Per-business isolated credentials & RBAC." },
              { icon: Layers, title: "Atomic Concurrency", desc: "PostgreSQL row locks prevent double-bookings." },
              { icon: Webhook, title: "HMAC-SHA256 Webhooks", desc: "Instant alerts for approval, signing & payment." },
              { icon: Lock, title: "PDPA 2022 Safe", desc: "Encrypted KYC & zero raw PII exposure." },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-neutral-200 bg-neutral-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/50"
                >
                  <Icon className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                  <p className="mt-2 font-display text-xs font-bold">{item.title}</p>
                  <p className="mt-1 text-[11px] text-neutral-500 dark:text-zinc-400">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Endpoint Playground / Docs */}
      <section className="mx-auto max-w-full px-4 py-14 sm:px-8 lg:px-12">
        <div className="mb-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
            REST API Reference (JSON)
          </p>
          <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight">
            {isSw ? "Endpoints Kuu za Kuunganisha" : "Core Integration Endpoints"}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "vehicles", label: "GET Vehicles" },
              { key: "availability", label: "GET Availability" },
              { key: "quote", label: "POST Quote" },
              { key: "booking", label: "POST Booking" },
              { key: "webhook", label: "Webhooks (HMAC)" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`rounded-full border px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === tab.key
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border-neutral-200 bg-white text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111113] lg:col-span-5">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-blue-600/10 px-2 py-0.5 font-mono text-[11px] font-bold text-blue-700 dark:bg-blue-400/15 dark:text-blue-300">
                {sample.method}
              </span>
              <code className="truncate font-mono text-xs text-neutral-500">{sample.path}</code>
            </div>
            <h3 className="mt-3 font-display text-lg font-bold">{sample.title}</h3>
            <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">{sample.desc}</p>

            <div className="mt-5 rounded-2xl bg-neutral-50 p-4 text-[11px] text-neutral-600 dark:bg-zinc-900 dark:text-zinc-300 space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-[#0A0A0A] dark:text-white">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Production Guarantees
              </p>
              <p>• Rate-limited &amp; tenant-scoped per business ID</p>
              <p>• Unified inventory across Web, Mobile &amp; White-Label</p>
              <p>• All prices returned in integer TZS (no float drift)</p>
            </div>
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#0D0D10] text-zinc-100">
              <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5 text-[11px] text-zinc-400">
                <span className="inline-flex items-center gap-1.5 font-mono">
                  <Terminal className="h-3.5 w-3.5" /> Request Example
                </span>
                <button
                  type="button"
                  onClick={() => copyText("req", sample.curl)}
                  className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-zinc-700 cursor-pointer"
                >
                  {copiedKey === "req" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "req" ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-emerald-300">
                {sample.curl}
              </pre>
            </div>

            <div className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#0D0D10] text-zinc-100">
              <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5 text-[11px] text-zinc-400">
                <span className="font-mono">200 OK · JSON Response</span>
                <button
                  type="button"
                  onClick={() => copyText("res", sample.response)}
                  className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-zinc-700 cursor-pointer"
                >
                  {copiedKey === "res" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copiedKey === "res" ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-sky-300">
                {sample.response}
              </pre>
            </div>
          </div>
        </div>

        {/* Embeddable Widget Snippet */}
        <div className="mt-10 rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                No-Code Option · Embeddable Booking Widget
              </p>
              <h3 className="mt-1 font-display text-lg font-bold">
                {isSw ? "Pachika Booking Widget Kwenye Tovuti Yako" : "Drop a Live Booking Widget Into Any Website"}
              </h3>
              <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
                {isSw
                  ? "Unatumia WordPress, Wix au tovuti ya kawaida? Nakili kipande hiki cha HTML kuonyesha magari yako moja kwa moja."
                  : "Using WordPress, Webflow, or a custom hotel site? Paste this snippet to embed live availability & booking."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText("widget", widgetSnippet)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {copiedKey === "widget" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedKey === "widget" ? "Copied Snippet" : "Copy HTML Snippet"}
            </button>
          </div>
          <pre className="mt-4 overflow-x-auto rounded-2xl bg-[#0D0D10] p-4 font-mono text-xs text-zinc-200">
            {widgetSnippet}
          </pre>
        </div>
      </section>
    </div>
  );
}
