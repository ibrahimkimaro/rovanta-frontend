"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Building2,
  Car,
  CheckCircle2,
  Code2,
  Loader2,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface ServiceEntitlements {
  personal_owner: {
    enabled: boolean;
    activated: boolean;
    requires_subscription: boolean;
    route: string;
  };
  b2b_businesses: Array<{
    business_id: string;
    name: string;
    slug: string;
    role: string;
    account_status: string;
    capabilities: { effective_status: string; can_access_workspace: boolean };
  }>;
  developer_organizations: Array<{
    developer_org_id: string;
    name: string;
    slug: string;
    role: string;
    capabilities: { effective_status: string; can_use_production_api: boolean };
  }>;
}

export default function ServicesSelectionPage() {
  const { user, token, loading: authLoading } = useAuth();
  const [entitlements, setEntitlements] = useState<ServiceEntitlements | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    apiFetch<ServiceEntitlements>("/api/service-subscriptions/entitlements", {}, token)
      .then(setEntitlements)
      .catch(() => setEntitlements(null))
      .finally(() => setLoading(false));
  }, [token]);

  const b2bList = entitlements?.b2b_businesses || [];
  const devList = entitlements?.developer_organizations || [];

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-14 text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <Sparkles className="h-3.5 w-3.5" /> One RideFlare Account · Three Independent Services
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Choose Your RideFlare Service
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-zinc-400">
            Access Personal Vehicle Hosting, the B2B Business Workspace, or the Developer API Portal — each operates independently with its own dashboard and entitlements.
          </p>
        </div>

        {(authLoading || loading) && (
          <div className="mt-6 inline-flex items-center gap-2 text-xs text-neutral-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking your active service entitlements…
          </div>
        )}

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* 1. PERSONAL OWNER */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                  <Car className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  No Subscription Required
                </span>
              </div>
              <h2 className="mt-5 font-display text-xl font-bold">Personal Owner</h2>
              <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                Built for individual vehicle owners who simply want to list their car, manage bookings, sign digital agreements, and receive direct mobile money payments.
              </p>
              <ul className="mt-4 space-y-2 text-xs text-neutral-700 dark:text-zinc-300">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>Zero B2B registration or subscription needed</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>Personal listings, bookings, agreements &amp; receipts</span>
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#D97706]" />
                  <span>Never affected by B2B or API plan expiry</span>
                </li>
              </ul>
            </div>

            <Link
              href={user ? "/owner" : "/auth?next=/owner"}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] py-3 text-xs font-bold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
            >
              <span>Open Personal Owner Dashboard</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </motion.div>

          {/* 2. B2B BUSINESS */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.06 }}
            className="relative flex flex-col justify-between overflow-hidden rounded-3xl border border-amber-500/40 bg-gradient-to-br from-[#0A0A0A] via-[#17120C] to-[#0A0A0A] p-6 text-white shadow-xl"
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#92400E] via-[#D97706] to-[#F59E0B] text-white">
                  <Building2 className="h-5 w-5" />
                </span>
                <span className="rounded-full border border-amber-400/30 bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  B2B Subscription
                </span>
              </div>
              <h2 className="mt-5 font-display text-xl font-bold">B2B Business Workspace</h2>
              <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                Dedicated multi-branch fleet OS for car rental companies, tour operators, and moving agencies with white-label websites, staff RBAC &amp; invitations.
              </p>

              {b2bList.length > 0 ? (
                <div className="mt-4 space-y-2 rounded-2xl border border-white/10 bg-white/[0.05] p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Your Businesses ({b2bList.length})
                  </p>
                  {b2bList.map((b) => (
                    <div key={b.business_id} className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold">{b.name}</span>
                      <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                        {b.role} · {b.capabilities.effective_status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <ul className="mt-4 space-y-2 text-xs text-zinc-200">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Branded /b/your-company website &amp; AI builder</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>Branches, email team invites &amp; 6-role RBAC</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#F59E0B]" />
                    <span>14-day free trial or verified paid B2B plans</span>
                  </li>
                </ul>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <Link
                href={
                  !user
                    ? "/auth?next=/business"
                    : b2bList.length > 0
                      ? "/business"
                      : "/business/register"
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3 text-xs font-bold text-white shadow-md hover:brightness-110"
              >
                <span>{b2bList.length > 0 ? "Enter Business Workspace" : "Register Business & Plans"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/business/plans"
                className="text-center text-[11px] font-semibold text-zinc-300 hover:text-white"
              >
                Compare B2B Plans →
              </Link>
            </div>
          </motion.div>

          {/* 3. DEVELOPER / API INTEGRATION */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.12 }}
            className="flex flex-col justify-between rounded-3xl border border-neutral-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E84D25] via-[#F26419] to-[#F59E0B] text-white">
                  <Code2 className="h-5 w-5" />
                </span>
                <span className="rounded-full bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Sandbox Free · Paid Prod
                </span>
              </div>
              <h2 className="mt-5 font-display text-xl font-bold">API Integration Portal</h2>
              <p className="mt-2 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                Integrate RideFlare vehicle availability, dynamic pricing quotes, atomic bookings, and HMAC webhooks into your hotel, travel app, or ERP.
              </p>

              {devList.length > 0 ? (
                <div className="mt-4 space-y-2 rounded-2xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                    Developer Orgs ({devList.length})
                  </p>
                  {devList.map((d) => (
                    <div key={d.developer_org_id} className="flex items-center justify-between text-xs">
                      <span className="truncate font-semibold">{d.name}</span>
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                        {d.capabilities.effective_status}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <ul className="mt-4 space-y-2 text-xs text-neutral-700 dark:text-zinc-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>Instant free Sandbox keys &amp; live ping tester</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>Scoped Production keys, rate limits &amp; logs</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-[#D97706]" />
                    <span>Independent of B2B &amp; Personal Owner plans</span>
                  </li>
                </ul>
              )}
            </div>

            <div className="mt-6 flex flex-col gap-2">
              <Link
                href={
                  !user
                    ? "/auth?next=/developers/dashboard"
                    : devList.length > 0
                      ? "/developers/dashboard"
                      : "/developers/register"
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0A0A0A] py-3 text-xs font-bold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-[#0A0A0A]"
              >
                <span>{devList.length > 0 ? "Open Developer Portal" : "Register Developer Org"}</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/developers"
                className="text-center text-[11px] font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white"
              >
                Read API Documentation →
              </Link>
            </div>
          </motion.div>
        </div>

        {user?.is_admin && (
          <div className="mt-8 flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="flex items-center gap-2.5 text-xs">
              <ShieldCheck className="h-4 w-4 text-[#D97706]" />
              <span className="font-semibold">Super Admin Service Management</span>
              <span className="text-neutral-500">Manage B2B Customers, API Organizations &amp; Subscriptions</span>
            </div>
            <Link
              href="/admin/services/b2b"
              className="rounded-full bg-[#0A0A0A] px-4 py-1.5 text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A]"
            >
              Open Service Management →
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
