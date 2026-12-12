"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ClipboardCheck, Loader2, WifiOff, X } from "lucide-react";
import { apiFetch, Booking } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface InspectionDialogProps {
  booking: Booking | null;
  phase: "handover" | "return";
  onClose: () => void;
  onUpdated: (b: Booking) => void;
}

export function InspectionDialog({ booking, phase, onClose, onUpdated }: InspectionDialogProps) {
  const { token } = useAuth();
  const [odometer, setOdometer] = useState(42000);
  const [fuelLevel, setFuelLevel] = useState("Full (100%)");
  const [spareTyre, setSpareTyre] = useState(true);
  const [keysHanded, setKeysHanded] = useState(true);
  const [exteriorOk, setExteriorOk] = useState(true);
  const [interiorOk, setInteriorOk] = useState(true);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [cachedOffline, setCachedOffline] = useState(false);

  const cacheKey = booking ? `rovanta_inspection_${booking.id}_${phase}` : "";

  useEffect(() => {
    if (!booking) return;
    const existing = phase === "handover" ? booking.handover_inspection : booking.return_inspection;
    if (existing) {
      setOdometer(existing.odometer_km);
      setFuelLevel(existing.fuel_level);
      setSpareTyre(existing.spare_tyre_ok);
      setKeysHanded(existing.keys_handed);
      setExteriorOk(existing.exterior_ok);
      setInteriorOk(existing.interior_ok);
      setNotes(existing.notes || "");
      return;
    }
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached);
        setOdometer(parsed.odometer_km ?? 42000);
        setFuelLevel(parsed.fuel_level ?? "Full (100%)");
        setSpareTyre(parsed.spare_tyre_ok ?? true);
        setKeysHanded(parsed.keys_handed ?? true);
        setExteriorOk(parsed.exterior_ok ?? true);
        setInteriorOk(parsed.interior_ok ?? true);
        setNotes(parsed.notes ?? "");
      }
    } catch {
      // ignore
    }
  }, [booking, phase, cacheKey]);

  if (!booking) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      phase,
      odometer_km: Number(odometer) || 0,
      fuel_level: fuelLevel,
      spare_tyre_ok: spareTyre,
      keys_handed: keysHanded,
      exterior_ok: exteriorOk,
      interior_ok: interiorOk,
      notes,
      photos: [],
    };
    // Always cache locally first for offline resilience (PRD §11.2)
    try {
      window.localStorage.setItem(cacheKey, JSON.stringify(payload));
    } catch {
      // ignore
    }

    if (!token) return;
    setSaving(true);
    setCachedOffline(false);
    try {
      const updated = await apiFetch<Booking>(
        `/api/bookings/${booking.id}/inspection`,
        { method: "POST", body: JSON.stringify(payload) },
        token
      );
      window.localStorage.removeItem(cacheKey);
      onUpdated(updated);
      onClose();
    } catch {
      setCachedOffline(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-md sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="rv-surface flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl sm:max-h-[88vh] sm:rounded-3xl"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-neutral-400">
              {phase === "handover" ? "Initial Handover Inspection" : "Return Reconciliation Inspection"}
            </p>
            <h3 className="truncate font-display text-sm font-bold sm:text-base">
              {booking.vehicle_title} · {booking.booking_ref}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3.5 sm:space-y-4 sm:px-6 sm:py-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-semibold text-neutral-500">
              Odometer Reading (km)
              <input
                type="number"
                required
                value={odometer}
                onChange={(e) => setOdometer(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
            <label className="text-xs font-semibold text-neutral-500">
              Fuel Level
              <select
                value={fuelLevel}
                onChange={(e) => setFuelLevel(e.target.value)}
                className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                {["Full (100%)", "3/4 Tank (75%)", "Half Tank (50%)", "1/4 Tank (25%)", "Reserve"].map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
            {[
              { label: "Exterior Condition Verified", checked: exteriorOk, set: setExteriorOk },
              { label: "Interior Clean & Verified", checked: interiorOk, set: setInteriorOk },
              { label: "Spare Tyre & Jack Present", checked: spareTyre, set: setSpareTyre },
              { label: "Keys & Vehicle Docs Checked", checked: keysHanded, set: setKeysHanded },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 cursor-pointer dark:border-zinc-800 dark:bg-zinc-900 sm:p-3"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.set(e.target.checked)}
                  className="h-4 w-4 accent-[#0A0A0A]"
                />
                <span className="font-medium">{item.label}</span>
              </label>
            ))}
          </div>

          <label className="block text-xs font-semibold text-neutral-500">
            Condition Notes / Scratches / Add-On Return Status
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Note any existing scratches, tyre tread, rooftop tent, or fuel discrepancies..."
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
          </label>

          {cachedOffline && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/60 dark:text-amber-300">
              <WifiOff className="h-4 w-4 shrink-0" />
              Saved offline to this device. It will sync once connectivity returns.
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6 sm:py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold dark:border-zinc-800 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ClipboardCheck className="h-3.5 w-3.5" />}
            Lock &amp; Record Inspection
          </button>
        </div>
      </form>
    </div>
  );
}
