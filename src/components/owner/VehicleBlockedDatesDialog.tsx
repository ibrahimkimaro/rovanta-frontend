"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Calendar, Loader2, Plus, Trash2, X } from "lucide-react";
import { apiFetch, Vehicle, VehicleAvailabilityResponse, VehicleBlockedDate } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface VehicleBlockedDatesDialogProps {
  vehicle: Vehicle | null;
  onClose: () => void;
}

function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}

export function VehicleBlockedDatesDialog({ vehicle, onClose }: VehicleBlockedDatesDialogProps) {
  const { token } = useAuth();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [availability, setAvailability] = useState<VehicleAvailabilityResponse | null>(null);
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(todayISO());
  const [reason, setReason] = useState("Maintenance / Personal use");
  const [error, setError] = useState<string | null>(null);

  const loadAvailability = useCallback(async () => {
    if (!vehicle) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<VehicleAvailabilityResponse>(
        `/api/vehicles/${vehicle.id}/availability`,
        {},
        token || undefined
      );
      setAvailability(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load vehicle availability");
    } finally {
      setLoading(false);
    }
  }, [vehicle, token]);

  useEffect(() => {
    if (vehicle) {
      loadAvailability();
    }
  }, [vehicle, loadAvailability]);

  if (!vehicle) return null;

  const handleAddBlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !vehicle) return;
    setSaving(true);
    setError(null);
    try {
      const qs = new URLSearchParams({
        start_date: startDate,
        end_date: endDate,
        reason: reason.trim() || "Owner blocked",
      });
      await apiFetch<VehicleBlockedDate>(
        `/api/vehicles/${vehicle.id}/blocked-dates?${qs.toString()}`,
        { method: "POST" },
        token
      );
      await loadAvailability();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not block dates");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBlock = async (blockId: string) => {
    if (!token || !vehicle) return;
    setError(null);
    try {
      await apiFetch(
        `/api/vehicles/${vehicle.id}/blocked-dates/${blockId}`,
        { method: "DELETE" },
        token
      );
      await loadAvailability();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove blocked date");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="rv-surface flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border shadow-2xl">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-zinc-800">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
              Availability Calendar
            </p>
            <h3 className="truncate font-display text-base font-bold">{vehicle.title}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:border-[#0A0A0A] hover:text-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          <form
            onSubmit={handleAddBlock}
            className="space-y-3 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <p className="flex items-center gap-1.5 text-xs font-bold">
              <Calendar className="h-3.5 w-3.5" /> Block Dates From New Bookings
            </p>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-[11px] font-medium text-neutral-500">
                Start Date
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    if (e.target.value > endDate) setEndDate(e.target.value);
                  }}
                  required
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </label>
              <label className="text-[11px] font-medium text-neutral-500">
                End Date
                <input
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </label>
            </div>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Reason (e.g., Service, Private trip, Walk-in client)"
              className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
            />
            {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
              Block Selected Dates
            </button>
          </form>

          {loading ? (
            <div className="flex items-center justify-center py-8 text-xs text-neutral-400">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading availability…
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  Owner Blocked Windows ({availability?.blocked_dates.length || 0})
                </p>
                {availability?.blocked_dates.length ? (
                  <div className="mt-2 space-y-2">
                    {availability.blocked_dates.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
                      >
                        <div>
                          <p className="font-mono font-semibold">
                            {b.start_date} → {b.end_date}
                          </p>
                          {b.reason && <p className="text-[11px] text-neutral-500">{b.reason}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteBlock(b.id)}
                          aria-label="Remove blocked dates"
                          className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-neutral-500">No owner-blocked dates set.</p>
                )}
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
                  Confirmed Bookings ({availability?.booked_ranges.length || 0})
                </p>
                {availability?.booked_ranges.length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {availability.booked_ranges.map((r, i) => (
                      <span
                        key={i}
                        className="rounded-lg border border-amber-300/60 bg-amber-50 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
                      >
                        {r.start_date} → {r.end_date} ({r.status})
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-neutral-500">No active bookings blocking this calendar.</p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
