"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Crosshair,
  Loader2,
  Power,
  RefreshCw,
  ShieldCheck,
  Star,
  Wallet,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";
import { DriverDashboardData } from "@/lib/driverApi";
import { DriverOnboardingWizard } from "@/components/drivers/DriverOnboardingWizard";

type PanelTab = "dispatch" | "verification" | "earnings";

export function ProDriverWorkspacePanel() {
  const router = useRouter();
  const { user, token } = useAuth();
  const { formatPrice } = useCurrency();

  const tokenRef = useRef(token);
  tokenRef.current = token;
  const loadedUserRef = useRef<string | null>(null);

  const [dash, setDash] = useState<DriverDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState<PanelTab>("dispatch");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setError(null);
    setTimeout(() => setToast(null), 4000);
  };

  const loadDashboard = useCallback(async (silent = false) => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    if (!silent) setLoading(true);
    try {
      const res = await apiFetch<DriverDashboardData>("/api/drivers/me/dashboard", {}, activeToken);
      setDash(res);
      if (!silent && res.profile.application_status !== "APPROVED") {
        setSubTab("verification");
      }
    } catch (err) {
      if (!silent) setError(err instanceof Error ? err.message : "Could not load Professional Driver workspace");
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!token || !user) return;
    if (loadedUserRef.current === user.id) return;
    loadedUserRef.current = user.id;
    loadDashboard(false);
  }, [token, user, loadDashboard]);

  const toggleAvailability = async () => {
    if (!tokenRef.current || !dash) return;
    setBusyId("avail");
    setError(null);
    try {
      const updated = await apiFetch<DriverDashboardData["profile"]>(
        "/api/drivers/me/availability",
        { method: "PATCH", body: JSON.stringify({ is_available: !dash.profile.is_available }) },
        tokenRef.current
      );
      setDash((prev) =>
        prev
          ? {
              ...prev,
              profile: updated,
              hired_status:
                prev.hired_status === "HIRED"
                  ? "HIRED"
                  : updated.is_available
                  ? "AVAILABLE"
                  : "OFFLINE",
            }
          : prev
      );
      notify(updated.is_available ? "You are now ONLINE for Professional Driver bookings." : "You are now OFFLINE.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update availability");
    } finally {
      setBusyId(null);
    }
  };

  const updateGpsNow = () => {
    if (!navigator.geolocation || !tokenRef.current) return;
    setBusyId("gps");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const updated = await apiFetch<DriverDashboardData["profile"]>(
            "/api/drivers/me/availability",
            {
              method: "PATCH",
              body: JSON.stringify({
                current_lat: Number(pos.coords.latitude.toFixed(6)),
                current_lng: Number(pos.coords.longitude.toFixed(6)),
                location_consent: true,
              }),
            },
            tokenRef.current!
          );
          setDash((prev) => (prev ? { ...prev, profile: updated } : prev));
          notify("Current service area GPS updated.");
        } catch (err) {
          setError(err instanceof Error ? err.message : "GPS update failed");
        } finally {
          setBusyId(null);
        }
      },
      () => setBusyId(null)
    );
  };

  const handleQuickAccept = async (bookingId: string) => {
    if (!tokenRef.current) return;
    setBusyId(bookingId);
    setError(null);
    try {
      await apiFetch(`/api/driver-bookings/${bookingId}/accept`, { method: "POST" }, tokenRef.current);
      router.push(`/driver/trips/${bookingId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not accept request");
      loadDashboard(true);
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickDecline = async (bookingId: string) => {
    if (!tokenRef.current) return;
    setBusyId(bookingId);
    try {
      await apiFetch(`/api/driver-bookings/${bookingId}/decline`, { method: "POST" }, tokenRef.current);
      notify("Request declined.");
      loadDashboard(true);
    } catch {
      // ignore
    } finally {
      setBusyId(null);
    }
  };

  if (loading && !dash) {
    return (
      <div className="rv-surface flex items-center justify-center rounded-2xl border p-12 text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Professional Driver Workspace…
      </div>
    );
  }

  if (!dash) return null;

  const prof = dash.profile;
  const isHired = dash.hired_status === "HIRED";

  return (
    <div className="space-y-5">
      {toast && (
        <div className="rounded-2xl bg-emerald-600 px-4 py-3 text-xs font-semibold text-white">{toast}</div>
      )}
      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
          {error}
        </div>
      )}
      {dash.expiry_warning && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {dash.expiry_warning}
        </div>
      )}

      {/* Top Live Status Banner (HIRED / AVAILABLE / OFFLINE / APPLICATION STATUS) */}
      <div className="rv-surface rounded-3xl border p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                <Briefcase className="h-3.5 w-3.5" /> Professional Driver Mode · {prof.base_city}
              </span>
              {isHired ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
                  HIRED · {dash.active_hired_booking_ref}
                </span>
              ) : prof.application_status === "APPROVED" ? (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    prof.is_available
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                      : "bg-neutral-200 text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300"
                  }`}
                >
                  {prof.is_available ? "AVAILABLE · ONLINE" : "OFFLINE"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                  {prof.application_status.replace(/_/g, " ")}
                </span>
              )}
            </div>

            <h2 className="font-display text-lg font-bold">
              {isHired
                ? `Currently Hired on Active Trip ${dash.active_hired_booking_ref}`
                : prof.application_status === "APPROVED"
                ? prof.is_available
                  ? "Verified & Online — Ready to Accept Driver Bookings"
                  : "Verified Pro Driver — Currently Offline"
                : "Register & Earn as a MyRydeLink Verified Professional Driver"}
            </h2>
            <p className="text-xs text-neutral-500">
              {isHired
                ? "Your driver status stays HIRED until this trip and handover are completed."
                : prof.application_status === "APPROVED"
                ? "You can continue managing your regular MyRydeLink account while accepting paid professional driving jobs."
                : "Anyone on MyRydeLink (car owners or renters) can register as a verified professional driver without creating a separate account."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isHired && dash.active_hired_booking_id && (
              <Link
                href={`/driver/trips/${dash.active_hired_booking_id}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                Open Active Trip <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
            {prof.application_status === "APPROVED" && (
              <>
                <button
                  type="button"
                  disabled={busyId === "gps"}
                  onClick={updateGpsNow}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3.5 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
                >
                  <Crosshair className="h-3.5 w-3.5 text-emerald-600" /> Update GPS
                </button>
                <button
                  type="button"
                  disabled={busyId === "avail" || !prof.eligible_for_bookings}
                  onClick={toggleAvailability}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold text-white disabled:opacity-40 cursor-pointer ${
                    prof.is_available ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  {prof.is_available ? "Go Offline" : "Go Online"}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Inner Panel Switcher */}
        <div className="flex flex-wrap gap-2 border-t border-neutral-200 pt-3 dark:border-zinc-800">
          {[
            { id: "dispatch" as PanelTab, label: "Dispatch & Trips", icon: ClipboardList, count: dash.kpis.pending_requests + dash.kpis.active_trips },
            { id: "verification" as PanelTab, label: "Driver Registration & KYC", icon: ShieldCheck },
            { id: "earnings" as PanelTab, label: "Earnings & Reviews", icon: Wallet },
          ].map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                subTab === id
                  ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border border-neutral-200 text-neutral-600 hover:bg-neutral-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              {count && count > 0 ? (
                <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {count}
                </span>
              ) : null}
            </button>
          ))}
        </div>
      </div>

      {/* SUB-TAB 1: DISPATCH & ASSIGNED TRIPS */}
      {subTab === "dispatch" && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Status", val: (dash.hired_status || prof.application_status).replace(/_/g, " ") },
              { label: "Pending Requests", val: String(dash.kpis.pending_requests) },
              { label: "Active / Assigned", val: String(dash.kpis.active_trips) },
              { label: "Driver Earnings", val: formatPrice(dash.kpis.total_earnings_tzs) },
            ].map((k) => (
              <div key={k.label} className="rv-surface rounded-2xl border p-4 shadow-xs">
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">{k.label}</p>
                <p className="mt-1 font-display text-base font-bold tabular-nums">{k.val}</p>
              </div>
            ))}
          </div>

          {prof.application_status !== "APPROVED" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              <div>
                <p className="font-bold">Complete Driver KYC to Start Accepting Jobs</p>
                <p className="mt-0.5">
                  Current status: <strong>{prof.application_status.replace(/_/g, " ")}</strong>. Submit your NIDA/Passport and driving licence for Administrator approval.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSubTab("verification")}
                className="rounded-full bg-[#0A0A0A] px-4 py-2 font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                Open KYC Application
              </button>
            </div>
          )}

          {/* Incoming Requests */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold">
                Incoming Driver Requests ({dash.pending_requests.length})
              </h3>
              <button
                type="button"
                onClick={() => loadDashboard(true)}
                className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-[11px] font-semibold dark:border-zinc-800 cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" /> Refresh
              </button>
            </div>
            {dash.pending_requests.length === 0 ? (
              <div className="rv-surface rounded-2xl border p-6 text-center text-xs text-neutral-500">
                No open requests matching your profile right now.
              </div>
            ) : (
              dash.pending_requests.map((r) => (
                <div
                  key={r.id}
                  className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs"
                >
                  <div className="space-y-1">
                    <p className="font-mono font-bold">
                      {r.booking_ref} · {r.booking_type.replace(/_/g, " ")}
                    </p>
                    <p className="font-semibold">
                      {r.pickup_address} → {r.dest_address}
                    </p>
                    <p className="text-neutral-500">
                      {r.booking_date} at {r.pickup_time} · {r.vehicle_summary} · Net:{" "}
                      <strong className="text-emerald-600">{formatPrice(r.driver_earnings_tzs)}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/driver/trips/${r.id}`}
                      className="rounded-full border border-neutral-200 px-3 py-1.5 font-semibold dark:border-zinc-800"
                    >
                      Map
                    </Link>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleQuickDecline(r.id)}
                      className="rounded-full border border-red-300 px-3 py-1.5 font-semibold text-red-600 cursor-pointer"
                    >
                      Decline
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleQuickAccept(r.id)}
                      className="rounded-full bg-emerald-600 px-4 py-1.5 font-bold text-white cursor-pointer"
                    >
                      Accept
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Assigned / Past Driving Jobs */}
          <div className="space-y-3">
            <h3 className="flex items-center gap-1.5 font-display text-sm font-bold">
              <CalendarCheck className="h-4 w-4" /> My Assigned Driving Jobs ({dash.my_bookings.length})
            </h3>
            {dash.my_bookings.length === 0 ? (
              <div className="rv-surface rounded-2xl border p-6 text-center text-xs text-neutral-500">
                Accepted and completed driving jobs will appear here.
              </div>
            ) : (
              dash.my_bookings.map((b) => (
                <Link
                  key={b.id}
                  href={`/driver/trips/${b.id}`}
                  className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs hover:border-[#0A0A0A] dark:hover:border-white transition-colors"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold">{b.booking_ref}</span>
                      <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold dark:bg-zinc-900">
                        {b.status.replace(/_/g, " ")}
                      </span>
                      <span className="rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        {b.payment_status}
                      </span>
                    </div>
                    <p className="font-semibold">
                      {b.pickup_address} → {b.dest_address}
                    </p>
                    <p className="text-neutral-500">
                      {b.booking_date} · Customer: {b.customer_name} · {b.vehicle_summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-display text-sm font-bold text-emerald-600 tabular-nums">
                      {formatPrice(b.driver_earnings_tzs)}
                    </span>
                    <ArrowRight className="h-4 w-4 text-neutral-400" />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: DRIVER KYC & REGISTRATION WIZARD */}
      {subTab === "verification" && (
        <DriverOnboardingWizard
          profile={prof}
          onUpdated={(updated) => setDash((prev) => (prev ? { ...prev, profile: updated } : prev))}
        />
      )}

      {/* SUB-TAB 3: EARNINGS & REVIEWS */}
      {subTab === "earnings" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rv-surface rounded-2xl border p-5">
              <p className="text-[10px] font-bold uppercase text-neutral-400">Completed Driving Earnings</p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums">
                {formatPrice(dash.kpis.total_earnings_tzs)}
              </p>
            </div>
            <div className="rv-surface rounded-2xl border p-5">
              <p className="text-[10px] font-bold uppercase text-neutral-400">Confirmed Payments</p>
              <p className="mt-1 font-display text-xl font-bold text-emerald-600 tabular-nums">
                {formatPrice(dash.kpis.confirmed_payouts_tzs)}
              </p>
            </div>
            <div className="rv-surface rounded-2xl border p-5">
              <p className="text-[10px] font-bold uppercase text-neutral-400">Driver Rating</p>
              <p className="mt-1 flex items-center gap-1.5 font-display text-xl font-bold">
                <Star className="h-5 w-5 fill-current text-amber-500" /> {dash.kpis.rating_avg.toFixed(2)} / 5.0
              </p>
            </div>
          </div>

          <section className="rv-surface rounded-2xl border p-5 space-y-3">
            <h3 className="font-display text-sm font-bold">Customer Reviews ({dash.reviews.length})</h3>
            {dash.reviews.length === 0 ? (
              <p className="text-xs text-neutral-500">Reviews from customers who hired you will appear here.</p>
            ) : (
              dash.reviews.map((r, i) => (
                <div key={i} className="rounded-xl border border-neutral-200 p-3.5 text-xs dark:border-zinc-800">
                  <p className="flex items-center gap-1.5 font-bold">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    {r.customer_name} · ★ {r.rating}.0{" "}
                    <span className="font-mono text-[10px] text-neutral-400">({r.booking_ref})</span>
                  </p>
                  <p className="mt-1 text-neutral-600 dark:text-zinc-300">&ldquo;{r.review}&rdquo;</p>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
