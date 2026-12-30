"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  MapPin,
  Palette,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import {
  apiFetch,
  BusinessProfile,
  BusinessStaffMember,
  Vehicle,
  VehicleAvailabilityResponse,
} from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { TANZANIA_REGIONS } from "@/lib/vehicleOptions";
import { WebsiteBuilderTab } from "./WebsiteBuilderTab";
import { BusinessApiKeysTab } from "./BusinessApiKeysTab";
import { BusinessAuthConfigTab } from "./BusinessAuthConfigTab";
import { BusinessDriversTab } from "./BusinessDriversTab";

export type BusinessSubTab =
  | "profile"
  | "website"
  | "auth"
  | "drivers"
  | "staff"
  | "calendar"
  | "apikeys";

interface BusinessWorkspacePanelProps {
  fleet: Vehicle[];
  activeSubTab: BusinessSubTab;
  onOpenBlockedDates: (vehicle: Vehicle) => void;
  onNotify: (msg: string) => void;
}

const CATEGORY_LABELS: Record<string, string> = {
  vehicle_rental: "Vehicle Rental Fleet",
  chauffeur_service: "Professional Driver & Chauffeur",
  transport_moving: "Transport, Cargo & Moving",
  safari_tours: "Safari & Tour Operator",
  fleet_agency: "Multi-Service Mobility Agency",
};

const ROLE_OPTIONS = [
  "OWNER",
  "ADMIN",
  "MANAGER",
  "BOOKING_AGENT",
  "FINANCE",
  "STAFF",
] as const;

export function BusinessWorkspacePanel({
  fleet,
  activeSubTab,
  onOpenBlockedDates,
  onNotify,
}: BusinessWorkspacePanelProps) {
  const { token } = useAuth();
  const { formatPrice } = useCurrency();

  const subTab = activeSubTab;
  const [loading, setLoading] = useState(true);
  const [businesses, setBusinesses] = useState<BusinessProfile[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const selectedIdRef = useRef<string>("");
  selectedIdRef.current = selectedId;
  const [activeBiz, setActiveBiz] = useState<BusinessProfile | null>(null);
  const [staff, setStaff] = useState<BusinessStaffMember[]>([]);
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, VehicleAvailabilityResponse>>({});
  const [error, setError] = useState<string | null>(null);

  // Edit business form
  const [name, setName] = useState("");
  const [slugHandle, setSlugHandle] = useState("");
  const [category, setCategory] = useState("vehicle_rental");
  const [city, setCity] = useState("Dar es Salaam");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [description, setDescription] = useState("");
  const [operatingLocations, setOperatingLocations] = useState<string[]>([]);
  const [marketplaceEnabled, setMarketplaceEnabled] = useState(true);
  const [paymentModel, setPaymentModel] = useState<"agency" | "platform_collection">("agency");
  const [customDomain, setCustomDomain] = useState("");
  const [savingBiz, setSavingBiz] = useState(false);

  // New business creation form
  const [creatingNew, setCreatingNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newCategory, setNewCategory] = useState("vehicle_rental");
  const [newCity, setNewCity] = useState("Dar es Salaam");

  // Invite staff form
  const [staffIdentifier, setStaffIdentifier] = useState("");
  const [staffRole, setStaffRole] = useState<string>("MANAGER");
  const [invitingStaff, setInvitingStaff] = useState(false);

  const hydrateForm = (biz: BusinessProfile) => {
    setName(biz.name || "");
    setSlugHandle((biz.slug || "").replace(/-[23456789abcdefghjkmnpqrstuvwxyz]{6,8}$/, ""));
    setCategory(biz.category || "vehicle_rental");
    setCity(biz.city || "Dar es Salaam");
    setContactEmail(biz.contact_email || "");
    setContactPhone(biz.contact_phone || "");
    setWhatsapp(biz.whatsapp_number || "");
    setDescription(biz.description || "");
    setOperatingLocations(biz.operating_locations || []);
    setMarketplaceEnabled(Boolean(biz.marketplace_enabled));
    setPaymentModel(biz.payment_model === "platform_collection" ? "platform_collection" : "agency");
    setCustomDomain(biz.custom_domain || "");
  };

  const loadBusinessDetail = useCallback(
    async (bizId: string) => {
      if (!token || !bizId) return;
      try {
        const [detail, staffRes] = await Promise.all([
          apiFetch<BusinessProfile>(`/api/businesses/${bizId}`, {}, token),
          apiFetch<{ staff: BusinessStaffMember[] }>(`/api/businesses/${bizId}/staff`, {}, token),
        ]);
        setActiveBiz(detail);
        hydrateForm(detail);
        setStaff(staffRes.staff || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load business details");
      }
    },
    [token]
  );

  const loadBusinesses = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ businesses: BusinessProfile[] }>("/api/businesses/me", {}, token);
      const list = res.businesses || [];
      setBusinesses(list);
      const currentSelected = selectedIdRef.current;
      const targetId =
        currentSelected && list.some((b) => b.id === currentSelected)
          ? currentSelected
          : list[0]?.id || "";
      setSelectedId(targetId);
      if (targetId) {
        await loadBusinessDetail(targetId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load businesses");
    } finally {
      setLoading(false);
    }
  }, [token, loadBusinessDetail]);

  useEffect(() => {
    loadBusinesses();
  }, [loadBusinesses]);

  useEffect(() => {
    if (subTab !== "calendar" || !fleet.length) return;
    let cancelled = false;
    Promise.all(
      fleet.map((v) =>
        apiFetch<VehicleAvailabilityResponse>(`/api/vehicles/${v.id}/availability`, {}, token || undefined)
          .then((data) => [v.id, data] as const)
          .catch(() => null)
      )
    ).then((entries) => {
      if (cancelled) return;
      const next: Record<string, VehicleAvailabilityResponse> = {};
      for (const e of entries) {
        if (e) next[e[0]] = e[1];
      }
      setAvailabilityMap(next);
    });
    return () => {
      cancelled = true;
    };
  }, [subTab, fleet, token]);

  const handleSaveBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activeBiz) return;
    setSavingBiz(true);
    setError(null);
    try {
      const updated = await apiFetch<BusinessProfile>(
        `/api/businesses/${activeBiz.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: name.trim(),
            slug: slugHandle.trim() || name.trim(),
            category,
            city,
            contact_email: contactEmail.trim() || null,
            contact_phone: contactPhone.trim() || null,
            whatsapp_number: whatsapp.trim() || null,
            description: description.trim() || null,
            operating_locations: operatingLocations,
            marketplace_enabled: marketplaceEnabled,
            payment_model: paymentModel,
            custom_domain: customDomain.trim() || null,
          }),
        },
        token
      );
      setActiveBiz((prev) => ({ ...updated, analytics: prev?.analytics }));
      hydrateForm(updated);
      setBusinesses((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
      onNotify("Business tenant profile & distribution settings saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save business profile");
    } finally {
      setSavingBiz(false);
    }
  };

  const handleCreateBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || newName.trim().length < 2) return;
    setSavingBiz(true);
    setError(null);
    try {
      const created = await apiFetch<BusinessProfile>(
        "/api/businesses",
        {
          method: "POST",
          body: JSON.stringify({
            name: newName.trim(),
            slug: newSlug.trim() || undefined,
            category: newCategory,
            city: newCity,
            operating_locations: [newCity],
            marketplace_enabled: true,
            payment_model: "agency",
          }),
        },
        token
      );
      setBusinesses((prev) => [...prev, created]);
      setSelectedId(created.id);
      setCreatingNew(false);
      setNewName("");
      setNewSlug("");
      await loadBusinessDetail(created.id);
      onNotify(`Business "${created.name}" created (${created.slug}.rideflare.com)`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create business");
    } finally {
      setSavingBiz(false);
    }
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !activeBiz || !staffIdentifier.trim()) return;
    setInvitingStaff(true);
    setError(null);
    try {
      await apiFetch(
        `/api/businesses/${activeBiz.id}/staff`,
        {
          method: "POST",
          body: JSON.stringify({
            identifier: staffIdentifier.trim(),
            role: staffRole,
            permissions: [],
          }),
        },
        token
      );
      setStaffIdentifier("");
      await loadBusinessDetail(activeBiz.id);
      onNotify("Staff member added with role " + staffRole);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add staff member");
    } finally {
      setInvitingStaff(false);
    }
  };

  const handleChangeStaffRole = async (memberId: string, role: string) => {
    if (!token || !activeBiz) return;
    try {
      await apiFetch(
        `/api/businesses/${activeBiz.id}/staff/${memberId}`,
        { method: "PATCH", body: JSON.stringify({ role }) },
        token
      );
      await loadBusinessDetail(activeBiz.id);
      onNotify(`Updated staff role to ${role}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update role");
    }
  };

  const handleRemoveStaff = async (memberId: string) => {
    if (!token || !activeBiz) return;
    try {
      await apiFetch(`/api/businesses/${activeBiz.id}/staff/${memberId}`, { method: "DELETE" }, token);
      await loadBusinessDetail(activeBiz.id);
      onNotify("Staff member removed from business");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove staff member");
    }
  };

  const toggleLocation = (region: string) => {
    setOperatingLocations((prev) =>
      prev.includes(region) ? prev.filter((r) => r !== region) : [...prev, region]
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-xs text-neutral-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Business Ecosystem…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Bar: Business Switcher + Sub-tabs */}
      <div className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Multi-Tenant Business Workspace
            </p>
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              {businesses.length > 1 ? (
                <select
                  value={selectedId}
                  onChange={(e) => {
                    setSelectedId(e.target.value);
                    loadBusinessDetail(e.target.value);
                  }}
                  className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs font-bold dark:border-zinc-700 dark:bg-zinc-900"
                >
                  {businesses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.my_role || "OWNER"})
                    </option>
                  ))}
                </select>
              ) : (
                <h2 className="font-display text-base font-bold">{activeBiz?.name || "My Business"}</h2>
              )}
              {activeBiz?.slug && (
                <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  /b/{activeBiz.slug}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCreatingNew((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" /> New Business
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Create New Business Drawer/Card */}
      {creatingNew && (
        <form
          onSubmit={handleCreateBusiness}
          className="rv-surface grid grid-cols-1 gap-3 rounded-2xl border p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="sm:col-span-2 lg:col-span-4">
            <h3 className="font-display text-sm font-bold">Register New Independent Business Tenant</h3>
            <p className="text-xs text-neutral-500">
              Each business gets its own isolated fleet, bookings, staff roles, and subdomain.
            </p>
          </div>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            required
            placeholder="Business name (e.g., Safari Wheels TZ)"
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
          />
          <input
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            placeholder="Subdomain slug (optional, e.g., safariwheels)"
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
          <select
            value={newCity}
            onChange={(e) => setNewCity(e.target.value)}
            className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            {TANZANIA_REGIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              disabled={savingBiz}
              className="rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {savingBiz ? "Creating..." : "Create Business Tenant"}
            </button>
            <button
              type="button"
              onClick={() => setCreatingNew(false)}
              className="rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Tenant KPIs (shown on Business Profile) */}
      {subTab === "profile" && activeBiz?.analytics && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: "Tenant Vehicles", value: String(activeBiz.analytics.vehicles_count) },
            { label: "Tenant Bookings", value: String(activeBiz.analytics.bookings_count) },
            { label: "Active Staff", value: String(activeBiz.analytics.active_staff_count) },
            { label: "Confirmed Revenue", value: formatPrice(activeBiz.analytics.confirmed_revenue_tzs) },
          ].map((k) => (
            <div key={k.label} className="rv-surface rounded-2xl border p-4 shadow-xs">
              <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">{k.label}</p>
              <p className="mt-1.5 font-display text-xl font-bold tabular-nums">{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* SUB-TAB 1: BUSINESS PROFILE, MARKETPLACE OPT-IN & PAYMENT MODEL */}
      {subTab === "profile" && activeBiz && (
        <form onSubmit={handleSaveBusiness} className="rv-surface space-y-5 rounded-2xl border p-5 shadow-sm sm:p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium text-neutral-500">
              Company / Brand Name (Public Storefront Title)
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setSlugHandle(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/^-+|-+$/g, "")
                  );
                }}
                required
                placeholder="e.g. Safari Wheels Tanzania"
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Secure Company URL Handle (Personal Identity Hidden)
              <div className="mt-1 flex items-center rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900">
                <span className="font-mono text-xs text-neutral-400">/b/</span>
                <input
                  value={slugHandle}
                  onChange={(e) =>
                    setSlugHandle(
                      e.target.value
                        .toLowerCase()
                        .replace(/[^a-z0-9-]+/g, "-")
                        .replace(/^-+/g, "")
                    )
                  }
                  placeholder="safari-wheels-tz"
                  className="min-w-0 flex-1 bg-transparent font-mono text-sm font-semibold text-[#0A0A0A] outline-none dark:text-white"
                />
                <span className="ml-1.5 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  +{activeBiz.slug.split("-").pop()}
                </span>
              </div>
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Business Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              >
                {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Headquarters City
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              >
                {TANZANIA_REGIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Custom Domain (Optional — Phase 3 White-Label)
              <input
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                placeholder="e.g. safariwheels.co.tz"
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Business Email
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Business Phone / WhatsApp
              <input
                value={whatsapp}
                onChange={(e) => {
                  setWhatsapp(e.target.value);
                  setContactPhone(e.target.value);
                }}
                placeholder="+255 7XX XXX XXX"
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-neutral-500">
            Business Bio / About
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your fleet, corporate contracts, safari services, or moving trucks..."
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>

          {/* Operating Locations */}
          <div>
            <p className="text-xs font-bold flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" /> Operating Regions ({operatingLocations.length} selected)
            </p>
            <div className="mt-2 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
              {TANZANIA_REGIONS.map((region) => {
                const on = operatingLocations.includes(region);
                return (
                  <button
                    key={region}
                    type="button"
                    onClick={() => toggleLocation(region)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                      on
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border-neutral-200 bg-neutral-50 text-neutral-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
                    }`}
                  >
                    {on && <Check className="mr-1 inline h-3 w-3" />}
                    {region}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Marketplace Opt-In vs Independent Mode + Payment Model */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="flex items-start justify-between gap-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs cursor-pointer dark:border-zinc-800 dark:bg-zinc-900">
              <span>
                <strong className="flex items-center gap-1.5 text-sm">
                  <Globe className="h-4 w-4 text-emerald-500" /> Public Marketplace Exposure
                </strong>
                <span className="mt-1 block text-[11px] text-neutral-500">
                  When ON, your vehicles appear on the public RideFlare Marketplace. Turn OFF to operate strictly as an independent private fleet.
                </span>
              </span>
              <input
                type="checkbox"
                checked={marketplaceEnabled}
                onChange={(e) => setMarketplaceEnabled(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#0A0A0A]"
              />
            </label>

            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              <strong className="block text-sm">Revenue &amp; Settlement Model</strong>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "agency", label: "Agency (Direct Pay)", sub: "Clients pay you directly" },
                    { id: "platform_collection", label: "Platform Collection", sub: "RideFlare collects & settles" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPaymentModel(m.id)}
                    className={`rounded-xl border p-2.5 text-left cursor-pointer ${
                      paymentModel === m.id
                        ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border-neutral-200 bg-white dark:border-zinc-700 dark:bg-zinc-950"
                    }`}
                  >
                    <p className="font-bold">{m.label}</p>
                    <p className="text-[10px] opacity-75">{m.sub}</p>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingBiz}
            className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            {savingBiz ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Save Business Settings
          </button>
        </form>
      )}

      {/* SUB-TAB: WHITE-LABEL WEBSITE BUILDER (PHASE 3) */}
      {subTab === "website" && activeBiz && (
        <WebsiteBuilderTab
          business={activeBiz}
          onUpdated={(updated) => {
            setActiveBiz((prev) => ({ ...updated, analytics: prev?.analytics }));
            setBusinesses((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
          }}
          onNotify={onNotify}
        />
      )}

      {/* SUB-TAB: BRANDED AUTH & OAUTH CONFIGURATION (PHASE 4) */}
      {subTab === "auth" && activeBiz && (
        <BusinessAuthConfigTab
          business={activeBiz}
          onUpdated={(updated) => {
            setActiveBiz((prev) => ({ ...updated, analytics: prev?.analytics }));
            setBusinesses((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated } : b)));
          }}
          onNotify={onNotify}
        />
      )}

      {/* SUB-TAB: BUSINESS-MANAGED PRO DRIVERS (PHASE 4) */}
      {subTab === "drivers" && activeBiz && (
        <BusinessDriversTab business={activeBiz} onNotify={onNotify} />
      )}

      {/* SUB-TAB: SCOPED BUSINESS API KEYS */}
      {subTab === "apikeys" && activeBiz && (
        <BusinessApiKeysTab business={activeBiz} onNotify={onNotify} />
      )}

      {/* SUB-TAB 2: STAFF & RBAC MANAGEMENT */}
      {subTab === "staff" && activeBiz && (
        <div className="space-y-4">
          <form
            onSubmit={handleInviteStaff}
            className="rv-surface flex flex-col gap-3 rounded-2xl border p-4 shadow-sm sm:flex-row sm:items-center"
          >
            <div className="flex-1">
              <input
                value={staffIdentifier}
                onChange={(e) => setStaffIdentifier(e.target.value)}
                required
                placeholder="Enter existing RideFlare user email or username..."
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
              />
            </div>
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value)}
              className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-xs font-semibold dark:border-zinc-800 dark:bg-zinc-900"
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r} value={r}>{r.replace(/_/g, " ")}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={invitingStaff}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              {invitingStaff ? "Adding..." : "Add Staff"}
            </button>
          </form>

          <div className="rv-surface divide-y divide-neutral-100 rounded-2xl border shadow-sm dark:divide-zinc-800">
            {staff.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="min-w-0">
                  <p className="text-sm font-bold">{m.user?.full_name || "Staff Member"}</p>
                  <p className="text-xs text-neutral-500">
                    {m.user?.email} · @{m.user?.username}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {m.effective_permissions.slice(0, 6).map((perm) => (
                      <span
                        key={perm}
                        className="rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-[10px] text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300"
                      >
                        {perm}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={m.role}
                    onChange={(e) => handleChangeStaffRole(m.id, e.target.value)}
                    disabled={m.user_id === activeBiz.owner_user_id}
                    className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900"
                  >
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>{r.replace(/_/g, " ")}</option>
                    ))}
                  </select>
                  {m.user_id !== activeBiz.owner_user_id && (
                    <button
                      type="button"
                      onClick={() => handleRemoveStaff(m.id)}
                      className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUB-TAB 3: PHASE 2 CENTRALIZED FLEET AVAILABILITY CALENDAR */}
      {subTab === "calendar" && (
        <div className="space-y-4">
          <div className="rv-surface rounded-2xl border p-4 text-xs text-neutral-500 dark:text-zinc-400">
            <strong className="text-[#0A0A0A] dark:text-white flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Centralized 3-Layer Availability Engine
            </strong>
            <p className="mt-1">
              Confirmed bookings, owner-blocked dates, and active 15-minute checkout holds are synchronized across Marketplace, Mobile, and White-Label channels to prevent double bookings.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {fleet.map((v) => {
              const av = availabilityMap[v.id];
              return (
                <div key={v.id} className="rv-surface rounded-2xl border p-4 shadow-xs space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-display text-sm font-bold">{v.title}</p>
                      <p className="text-[11px] text-neutral-500">{v.plate_number} · {v.city}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenBlockedDates(v)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-3 py-1.5 text-[11px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      <Calendar className="h-3 w-3" /> Block Dates
                    </button>
                  </div>

                  <div className="space-y-1.5 text-[11px]">
                    <p className="font-semibold text-neutral-500">
                      Booked Windows ({av?.booked_ranges.length ?? v.booked_ranges?.length ?? 0}) ·
                      Blocked ({av?.blocked_dates.length ?? 0}) ·
                      Active Holds ({av?.active_holds.length ?? 0})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {(av?.booked_ranges || v.booked_ranges || []).map((r, idx) => (
                        <span
                          key={`b-${idx}`}
                          className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                        >
                          Booked: {r.start_date} → {r.end_date}
                        </span>
                      ))}
                      {(av?.blocked_dates || []).map((b) => (
                        <span
                          key={b.id}
                          className="rounded-md bg-red-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-red-700 dark:text-red-300"
                        >
                          Blocked: {b.start_date} → {b.end_date}
                        </span>
                      ))}
                      {(av?.active_holds || []).map((h) => (
                        <span
                          key={h.id}
                          className="rounded-md bg-amber-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-800 dark:text-amber-300"
                        >
                          Hold: {h.start_date} → {h.end_date}
                        </span>
                      ))}
                      {!(av?.booked_ranges.length || av?.blocked_dates.length || av?.active_holds.length || v.booked_ranges?.length) && (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          100% open &amp; ready for bookings
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
