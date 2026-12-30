"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Building2, CheckCircle2, Loader2, Plus } from "lucide-react";
import { apiFetch, BusinessProfile } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";
import { TANZANIA_REGIONS } from "@/lib/vehicleOptions";

export default function BusinessRegisterPage() {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();

  const [existing, setExisting] = useState<
    Array<{ business_id: string; name: string; slug: string; role: string; capabilities: { effective_status: string } }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  const [category, setCategory] = useState("vehicle_rental");
  const [city, setCity] = useState("Dar es Salaam");
  const [phone, setPhone] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !token) {
      router.replace("/business/auth?next=/business/register");
      return;
    }
    setPhone(user.phone || "");
    apiFetch<{
      b2b_businesses: Array<{
        business_id: string;
        name: string;
        slug: string;
        role: string;
        capabilities: { effective_status: string };
      }>;
    }>("/api/service-subscriptions/entitlements", {}, token)
      .then((res) => setExisting(res.b2b_businesses || []))
      .catch(() => setExisting([]))
      .finally(() => setLoading(false));
  }, [authLoading, user, token, router]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || name.trim().length < 2) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await apiFetch<BusinessProfile>(
        "/api/businesses",
        {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            category,
            city,
            contact_phone: phone.trim() || undefined,
            whatsapp_number: phone.trim() || undefined,
            description: description.trim() || undefined,
            operating_locations: [city],
            marketplace_enabled: true,
            payment_model: "agency",
          }),
        },
        token
      );
      router.push(`/business/plans?business_id=${encodeURIComponent(created.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not register business");
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading B2B onboarding…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-10 text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/services">
            <BrandLogo size="sm" badge="B2B" />
          </Link>
          <Link href="/business" className="text-xs font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white">
            Back to Workspace →
          </Link>
        </div>

        {/* Existing Businesses (prevents accidental duplicate creation!) */}
        {existing.length > 0 && (
          <div className="rounded-3xl border border-amber-500/30 bg-white p-6 shadow-xs dark:bg-[#111113]">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#C83D19] dark:text-amber-400">
              Existing Business Workspaces Found
            </p>
            <h2 className="mt-1 font-display text-lg font-bold">
              Continue With an Existing Business (No Duplicate Needed)
            </h2>
            <div className="mt-4 space-y-2.5">
              {existing.map((b) => (
                <div
                  key={b.business_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div>
                    <p className="font-display text-sm font-bold">{b.name}</p>
                    <p className="text-[11px] text-neutral-500">
                      /b/{b.slug} · Role: {b.role} · Subscription: {b.capabilities.effective_status}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/business/plans?business_id=${encodeURIComponent(b.business_id)}`}
                      className="rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700"
                    >
                      Manage Plan
                    </Link>
                    <Link
                      href={`/business?business_id=${encodeURIComponent(b.business_id)}`}
                      className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-1.5 text-xs font-bold text-white"
                    >
                      Open Workspace <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Register New Business Form */}
        <form
          onSubmit={handleCreate}
          className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111113] sm:p-8 space-y-5"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#92400E] via-[#D97706] to-[#F59E0B] text-white">
              <Building2 className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold">Register a New B2B Business</h1>
              <p className="text-xs text-neutral-500">
                Step 1 of 3 · Business Details → Choose Plan → Activate Workspace
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-neutral-500 sm:col-span-2">
              Company / Brand Name *
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Kilimanjaro Executive Fleet Ltd"
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>

            <label className="text-xs font-medium text-neutral-500">
              Business Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              >
                <option value="vehicle_rental">Car Rental Company / Fleet</option>
                <option value="safari_tours">Safari &amp; Tour Operator</option>
                <option value="transport_moving">Cargo, Moving &amp; Logistics</option>
                <option value="chauffeur_service">Professional Driver Agency</option>
                <option value="fleet_agency">Multi-Service Mobility Agency</option>
              </select>
            </label>

            <label className="text-xs font-medium text-neutral-500">
              Headquarters Region
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              >
                {TANZANIA_REGIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-neutral-500 sm:col-span-2">
              Business Phone / WhatsApp
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+255 7XX XXX XXX"
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>

            <label className="text-xs font-medium text-neutral-500 sm:col-span-2">
              Business Overview (Optional)
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe your fleet size, branches, or mobility services..."
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3.5 text-xs font-bold text-white shadow-md hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>Register Business &amp; Choose Plan</span>
          </button>

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-neutral-500">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#D97706]" />
            Normal individual vehicle owners do not need B2B registration — use{" "}
            <Link href="/owner" className="font-bold underline">Personal Owner</Link>.
          </p>
        </form>
      </div>
    </div>
  );
}
