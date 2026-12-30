"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Building2,
  Calendar,
  Car,
  ClipboardCheck,
  CreditCard,
  Globe,
  KeyRound,
  LayoutGrid,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Palette,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { apiFetch, Booking, Vehicle } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { BrandLogo } from "@/components/BrandLogo";
import { WorkspaceServiceSwitcher } from "@/components/services/WorkspaceServiceSwitcher";
import { BusinessWorkspacePanel } from "@/components/owner/BusinessWorkspacePanel";
import { VehicleBlockedDatesDialog } from "@/components/owner/VehicleBlockedDatesDialog";
import { BookingsDirectory } from "@/components/bookings/BookingsDirectory";
import { OwnerPaymentsDashboard } from "@/components/payments/OwnerPaymentsDashboard";
import { SettingsView } from "@/components/settings/SettingsView";
import { TANZANIA_REGIONS } from "@/lib/vehicleOptions";

type BizTab =
  | "overview"
  | "profile"
  | "fleet"
  | "bookings"
  | "drivers"
  | "branches"
  | "team"
  | "finance"
  | "website"
  | "auth"
  | "calendar"
  | "subscription"
  | "settings";

interface EntitledBusiness {
  business_id: string;
  name: string;
  slug: string;
  role: string;
  branch_id: string | null;
  account_status: string;
  verification_status: string;
  trial_used: boolean;
  capabilities: {
    effective_status: string;
    can_access_workspace: boolean;
    can_create_listings_and_bookings: boolean;
    days_remaining: number;
  };
}

interface BranchRow {
  id: string;
  name: string;
  city: string;
  address?: string | null;
  phone?: string | null;
  is_headquarters: boolean;
}

interface InviteRow {
  id: string;
  email: string;
  role: string;
  status: string;
  expires_at: string | null;
}

function BusinessWorkspaceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, loading: authLoading, logout } = useAuth();
  const { formatPrice } = useCurrency();

  const [tab, setTab] = useState<BizTab>("overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [businesses, setBusinesses] = useState<EntitledBusiness[]>([]);
  const [selectedBizId, setSelectedBizId] = useState(searchParams.get("business_id") || "");
  const [fleet, setFleet] = useState<Vehicle[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [branches, setBranches] = useState<BranchRow[]>([]);
  const [invitations, setInvitations] = useState<InviteRow[]>([]);
  const [blockedVehicle, setBlockedVehicle] = useState<Vehicle | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Branch form
  const [brName, setBrName] = useState("");
  const [brCity, setBrCity] = useState("Dar es Salaam");
  const [brAddress, setBrAddress] = useState("");
  const [brPhone, setBrPhone] = useState("");
  const [savingBr, setSavingBr] = useState(false);

  // Email Invitation form
  const [invEmail, setInvEmail] = useState("");
  const [invRole, setInvRole] = useState("MANAGER");
  const [invBranchId, setInvBranchId] = useState("");
  const [sendingInv, setSendingInv] = useState(false);
  const [lastInviteUrl, setLastInviteUrl] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setErr(null);
    setTimeout(() => setToast(null), 4500);
  };

  const loadEntitlements = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const inviteTok = searchParams.get("invite_token");
      if (inviteTok) {
        try {
          await apiFetch("/api/businesses/invitations/accept", {
            method: "POST",
            body: JSON.stringify({ token: inviteTok }),
          }, token);
          notify("Team invitation accepted! Welcome to your business workspace.");
        } catch (e) {
          setErr(e instanceof Error ? e.message : "Could not accept invitation");
        }
      }
      const res = await apiFetch<{ b2b_businesses: EntitledBusiness[] }>(
        "/api/service-subscriptions/entitlements",
        {},
        token
      );
      const list = res.b2b_businesses || [];
      setBusinesses(list);
      const requested = searchParams.get("business_id");
      const pick =
        (requested && list.find((b) => b.business_id === requested)?.business_id) ||
        (selectedBizId && list.find((b) => b.business_id === selectedBizId)?.business_id) ||
        list[0]?.business_id ||
        "";
      setSelectedBizId(pick);
    } finally {
      setLoading(false);
    }
  }, [token, searchParams, selectedBizId]);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !token) {
      const inv = searchParams.get("invite_token");
      const next = inv ? `/business?invite_token=${encodeURIComponent(inv)}` : "/business";
      router.replace(`/business/auth?next=${encodeURIComponent(next)}`);
      return;
    }
    loadEntitlements();
  }, [authLoading, user, token, router, loadEntitlements]);

  const loadTenantData = useCallback(async () => {
    if (!token || !selectedBizId) return;
    try {
      const [cars, bks, brs, invs] = await Promise.all([
        apiFetch<Vehicle[]>(`/api/vehicles?mine=true&business_id=${encodeURIComponent(selectedBizId)}`, {}, token).catch(() => []),
        apiFetch<Booking[]>(`/api/bookings?business_id=${encodeURIComponent(selectedBizId)}`, {}, token).catch(() => []),
        apiFetch<{ branches: BranchRow[] }>(`/api/businesses/${encodeURIComponent(selectedBizId)}/branches`, {}, token).catch(() => ({ branches: [] })),
        apiFetch<{ invitations: InviteRow[] }>(`/api/businesses/${encodeURIComponent(selectedBizId)}/invitations`, {}, token).catch(() => ({ invitations: [] })),
      ]);
      setFleet(cars);
      setBookings(bks);
      setBranches(brs.branches || []);
      setInvitations(invs.invitations || []);
    } catch {
      // handled silently
    }
  }, [token, selectedBizId]);

  useEffect(() => {
    loadTenantData();
  }, [loadTenantData]);

  const activeBiz = businesses.find((b) => b.business_id === selectedBizId) || null;
  const subStatus = activeBiz?.capabilities.effective_status || "NONE";

  const handleAddBranch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedBizId || brName.trim().length < 2) return;
    setSavingBr(true);
    try {
      await apiFetch(
        `/api/businesses/${encodeURIComponent(selectedBizId)}/branches`,
        {
          method: "POST",
          body: JSON.stringify({
            name: brName.trim(),
            city: brCity,
            address: brAddress.trim() || undefined,
            phone: brPhone.trim() || undefined,
            is_headquarters: branches.length === 0,
          }),
        },
        token
      );
      setBrName("");
      setBrAddress("");
      setBrPhone("");
      await loadTenantData();
      notify("Branch added to business workspace");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not add branch");
    } finally {
      setSavingBr(false);
    }
  };

  const handleSendInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedBizId || !invEmail.trim()) return;
    setSendingInv(true);
    try {
      const res = await apiFetch<{ invite_url: string }>(
        `/api/businesses/${encodeURIComponent(selectedBizId)}/invitations`,
        {
          method: "POST",
          body: JSON.stringify({
            email: invEmail.trim(),
            role: invRole,
            branch_id: invBranchId || null,
          }),
        },
        token
      );
      setInvEmail("");
      setLastInviteUrl(res.invite_url);
      await loadTenantData();
      notify("Team email invitation created & sent!");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not send invitation");
    } finally {
      setSendingInv(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading B2B Business Workspace…
      </div>
    );
  }

  if (!activeBiz) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] p-6 text-center dark:bg-[#09090B]">
        <BrandLogo size="md" badge="B2B" />
        <h1 className="mt-6 font-display text-2xl font-bold">No B2B Business Workspace Yet</h1>
        <p className="mt-2 max-w-md text-xs text-neutral-500">
          Register your company to unlock multi-branch fleet management, branded white-label websites, and team RBAC — or use Personal Owner if you only rent out your own car.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            href="/business/register"
            className="rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-6 py-2.5 text-xs font-bold text-white"
          >
            Register Business &amp; Plans →
          </Link>
          <Link
            href="/owner"
            className="rounded-full border border-neutral-300 px-5 py-2.5 text-xs font-semibold dark:border-zinc-700"
          >
            Use Personal Owner (Free)
          </Link>
        </div>
      </div>
    );
  }

  const navItems: Array<{ id: BizTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Overview", icon: LayoutGrid },
    { id: "profile", label: "Business Profile", icon: Building2 },
    { id: "fleet", label: `Fleet & Vehicles (${fleet.length})`, icon: Car },
    { id: "bookings", label: `Bookings (${bookings.length})`, icon: ClipboardCheck },
    { id: "drivers", label: "Pro Drivers", icon: UserCheck },
    { id: "branches", label: `Branches (${branches.length})`, icon: MapPin },
    { id: "team", label: "Team & Invitations", icon: Users },
    { id: "finance", label: "Finance & Payments", icon: Wallet },
    { id: "website", label: "Business Website (AI)", icon: Palette },
    { id: "auth", label: "Auth & Signup", icon: Lock },
    { id: "calendar", label: "Availability Calendar", icon: Calendar },
    { id: "subscription", label: "Subscription & Billing", icon: CreditCard },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  const renderNav = () => (
    <div className="flex flex-1 flex-col justify-between overflow-y-auto p-3">
      <div className="space-y-1">
        {businesses.length > 1 && (
          <select
            value={selectedBizId}
            onChange={(e) => setSelectedBizId(e.target.value)}
            className="mb-3 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-bold dark:border-zinc-800 dark:bg-zinc-900"
          >
            {businesses.map((b) => (
              <option key={b.business_id} value={b.business_id}>
                {b.name} ({b.role})
              </option>
            ))}
          </select>
        )}

        {navItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setDrawerOpen(false);
              }}
              className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-sm"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-4 border-t border-neutral-200 pt-3 dark:border-zinc-800 space-y-1">
        <Link
          href={`/b/${activeBiz.slug}`}
          target="_blank"
          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-neutral-600 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
        >
          <Globe className="h-3.5 w-3.5 text-[#D97706]" /> Open Live Storefront
        </Link>
        <button
          type="button"
          onClick={() => {
            logout();
            router.replace("/business/auth");
          }}
          className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-neutral-500 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#0B0B0E] lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-4 dark:border-zinc-800">
          <BrandLogo size="sm" badge="B2B" />
        </div>
        {renderNav()}
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-neutral-200 bg-white/95 px-4 backdrop-blur dark:border-zinc-800 dark:bg-[#0B0B0E]/95 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-xl border border-neutral-200 p-2 lg:hidden dark:border-zinc-800 cursor-pointer"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold">{activeBiz.name}</p>
              <p className="text-[11px] text-neutral-500">
                Role: {activeBiz.role} · Plan Status:{" "}
                <strong className="text-[#D97706]">{subStatus}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <WorkspaceServiceSwitcher current="business" />
            <Link
              href={`/business/plans?business_id=${encodeURIComponent(activeBiz.business_id)}`}
              className="hidden sm:inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-3.5 py-1.5 text-xs font-bold text-white"
            >
              <Sparkles className="h-3.5 w-3.5" /> Plan &amp; Billing
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-full flex-1 space-y-5 p-4 sm:p-8">
          {/* Subscription Gate / Status Banner */}
          {!activeBiz.capabilities.can_create_listings_and_bookings && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-50 px-5 py-3.5 text-xs text-amber-950 dark:bg-amber-950/35 dark:text-amber-200">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-[#D97706]" />
                <span>
                  <strong>B2B Subscription Status: {subStatus}.</strong>{" "}
                  New listings and new bookings are paused until activated or renewed. Existing active rentals can still be completed and your data exported safely.
                </span>
              </div>
              <Link
                href={`/business/plans?business_id=${encodeURIComponent(activeBiz.business_id)}`}
                className="rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-1.5 font-bold text-white"
              >
                {activeBiz.trial_used ? "Choose B2B Plan →" : "Start Free Trial / Subscribe →"}
              </Link>
            </div>
          )}

          {toast && (
            <div className="rounded-2xl bg-[#0A0A0A] px-4 py-3 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]">
              {toast}
            </div>
          )}
          {err && (
            <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
              {err}
            </div>
          )}

          {tab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: "Business Vehicles", value: String(fleet.length) },
                  { label: "Business Bookings", value: String(bookings.length) },
                  { label: "Branches", value: String(branches.length) },
                  {
                    label: "Booking Volume",
                    value: formatPrice(bookings.reduce((s, b) => s + (b.total_amount_tzs || 0), 0)),
                  },
                ].map((k) => (
                  <div key={k.label} className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">{k.label}</p>
                    <p className="mt-1.5 font-display text-2xl font-bold tabular-nums">{k.value}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <button
                  type="button"
                  onClick={() => setTab("website")}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 text-left hover:border-amber-500 dark:border-zinc-800 dark:bg-[#111113] cursor-pointer"
                >
                  <Palette className="h-5 w-5 text-[#D97706]" />
                  <p className="mt-3 font-display text-sm font-bold">Customize Branded Website</p>
                  <p className="mt-1 text-xs text-neutral-500">/b/{activeBiz.slug} · Templates, AI Builder &amp; Route Finder</p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("branches")}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 text-left hover:border-amber-500 dark:border-zinc-800 dark:bg-[#111113] cursor-pointer"
                >
                  <MapPin className="h-5 w-5 text-[#D97706]" />
                  <p className="mt-3 font-display text-sm font-bold">Manage Branches &amp; Locations</p>
                  <p className="mt-1 text-xs text-neutral-500">Assign branch-level staff &amp; fleet offices</p>
                </button>
                <button
                  type="button"
                  onClick={() => setTab("team")}
                  className="rounded-2xl border border-neutral-200 bg-white p-5 text-left hover:border-amber-500 dark:border-zinc-800 dark:bg-[#111113] cursor-pointer"
                >
                  <Users className="h-5 w-5 text-[#D97706]" />
                  <p className="mt-3 font-display text-sm font-bold">Invite Staff &amp; Set RBAC</p>
                  <p className="mt-1 text-xs text-neutral-500">Email invitations &amp; 6-role team permissions</p>
                </button>
              </div>
            </div>
          )}

          {["profile", "website", "auth", "drivers", "calendar"].includes(tab) && (
            <BusinessWorkspacePanel
              fleet={fleet}
              activeSubTab={tab as "profile" | "website" | "auth" | "drivers" | "calendar"}
              onOpenBlockedDates={(v) => setBlockedVehicle(v)}
              onNotify={notify}
            />
          )}

          {tab === "fleet" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-bold">Tenant Fleet ({fleet.length})</h2>
                <Link
                  href="/owner?tab=vehicles"
                  className="rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white"
                >
                  + Add Vehicle
                </Link>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {fleet.map((v) => (
                  <div key={v.id} className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
                    <p className="font-display text-sm font-bold">{v.title}</p>
                    <p className="text-xs text-neutral-500">{v.plate_number} · {v.city}</p>
                    <p className="mt-2 font-display text-sm font-bold">{formatPrice(v.daily_rate_tzs)}/day</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "bookings" && (
            <BookingsDirectory bookings={bookings} portalRole="owner" />
          )}

          {tab === "finance" && <OwnerPaymentsDashboard />}

          {tab === "branches" && (
            <div className="space-y-5">
              <form onSubmit={handleAddBranch} className="grid grid-cols-1 gap-3 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113] sm:grid-cols-4">
                <div className="sm:col-span-4">
                  <h2 className="font-display text-base font-bold">Add Business Branch / Office</h2>
                </div>
                <input
                  required
                  value={brName}
                  onChange={(e) => setBrName(e.target.value)}
                  placeholder="Branch name (e.g. Arusha Airport Desk)"
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
                <select
                  value={brCity}
                  onChange={(e) => setBrCity(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {TANZANIA_REGIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <input
                  value={brAddress}
                  onChange={(e) => setBrAddress(e.target.value)}
                  placeholder="Street / Address"
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
                <button
                  type="submit"
                  disabled={savingBr}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> {savingBr ? "Saving..." : "Add Branch"}
                </button>
              </form>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {branches.map((br) => (
                  <div key={br.id} className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
                    <div>
                      <p className="font-display text-sm font-bold">
                        {br.name} {br.is_headquarters ? "· HQ" : ""}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {br.city} {br.address ? `· ${br.address}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!token) return;
                        await apiFetch(`/api/businesses/${selectedBizId}/branches/${br.id}`, { method: "DELETE" }, token);
                        loadTenantData();
                        notify("Branch removed");
                      }}
                      className="text-neutral-400 hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "team" && (
            <div className="space-y-6">
              <form onSubmit={handleSendInvite} className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113] space-y-3">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#D97706]" />
                  <h2 className="font-display text-sm font-bold">Send Email Team Invitation (New or Existing Users)</h2>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
                  <input
                    required
                    type="email"
                    value={invEmail}
                    onChange={(e) => setInvEmail(e.target.value)}
                    placeholder="employee@company.co.tz"
                    className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <select
                    value={invRole}
                    onChange={(e) => setInvRole(e.target.value)}
                    className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    {["ADMIN", "MANAGER", "BOOKING_AGENT", "FINANCE", "STAFF"].map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                  <select
                    value={invBranchId}
                    onChange={(e) => setInvBranchId(e.target.value)}
                    className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <option value="">All Branches</option>
                    {branches.map((br) => (
                      <option key={br.id} value={br.id}>{br.name} ({br.city})</option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    disabled={sendingInv}
                    className="rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    {sendingInv ? "Sending..." : "Send Invite Link"}
                  </button>
                </div>
                {lastInviteUrl && (
                  <p className="rounded-xl bg-amber-50 px-3 py-2 font-mono text-[11px] text-amber-900 dark:bg-amber-950/30 dark:text-amber-200 break-all">
                    Invite Link: {lastInviteUrl}
                  </p>
                )}
                {invitations.length > 0 && (
                  <div className="space-y-1.5 pt-2">
                    {invitations.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2 text-xs dark:bg-zinc-900">
                        <span>{inv.email} · <strong>{inv.role}</strong></span>
                        <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                          {inv.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </form>

              <BusinessWorkspacePanel
                fleet={fleet}
                activeSubTab="staff"
                onOpenBlockedDates={(v) => setBlockedVehicle(v)}
                onNotify={notify}
              />
            </div>
          )}

          {tab === "subscription" && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113] space-y-4">
              <h2 className="font-display text-lg font-bold">Subscription &amp; Billing</h2>
              <p className="text-xs text-neutral-500">
                Current Plan Status: <strong className="text-[#D97706]">{subStatus}</strong>
              </p>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  href={`/business/subscription?business_id=${encodeURIComponent(activeBiz.business_id)}`}
                  className="rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-2.5 text-xs font-bold text-white"
                >
                  Open Billing, Invoices &amp; Data Export →
                </Link>
                <Link
                  href={`/business/plans?business_id=${encodeURIComponent(activeBiz.business_id)}`}
                  className="rounded-full border border-neutral-300 px-5 py-2.5 text-xs font-semibold dark:border-zinc-700"
                >
                  Upgrade / Renew Plan
                </Link>
              </div>
            </div>
          )}

          {tab === "settings" && <SettingsView portalRole="owner" />}
        </main>
      </div>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-10 flex h-full w-72 flex-col bg-white dark:bg-[#0B0B0E]">
            <div className="flex h-16 items-center justify-between border-b border-neutral-200 px-4 dark:border-zinc-800">
              <BrandLogo size="sm" badge="B2B" />
              <button type="button" onClick={() => setDrawerOpen(false)} className="p-1.5 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNav()}
          </aside>
        </div>
      )}

      {blockedVehicle && (
        <VehicleBlockedDatesDialog
          vehicle={blockedVehicle}
          onClose={() => {
            setBlockedVehicle(null);
            loadTenantData();
          }}
        />
      )}
    </div>
  );
}

export default function BusinessWorkspacePage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">Loading Business Workspace…</div>}>
      <BusinessWorkspaceInner />
    </Suspense>
  );
}
