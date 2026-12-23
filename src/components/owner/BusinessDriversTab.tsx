"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, Star, Trash2, UserCheck, UserPlus } from "lucide-react";
import { apiFetch, BusinessProfile, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";

interface BusinessDriverItem {
  id: string;
  user_id: string;
  display_name: string;
  profile_photo_url?: string | null;
  application_status: string;
  city: string;
  hourly_rate_tzs: number;
  daily_rate_tzs: number;
  is_available: boolean;
  rating_avg: number;
  completed_trips: number;
}

interface BusinessDriversTabProps {
  business: BusinessProfile;
  onNotify: (msg: string) => void;
}

export function BusinessDriversTab({ business, onNotify }: BusinessDriversTabProps) {
  const { token } = useAuth();
  const { formatPrice } = useCurrency();
  const [drivers, setDrivers] = useState<BusinessDriverItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [identifier, setIdentifier] = useState("");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDrivers = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ drivers: BusinessDriverItem[] }>(
        `/api/businesses/${business.id}/drivers`,
        {},
        token
      );
      setDrivers(res.drivers || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load business drivers");
    } finally {
      setLoading(false);
    }
  }, [token, business.id]);

  useEffect(() => {
    loadDrivers();
  }, [loadDrivers]);

  const handleAttach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !identifier.trim()) return;
    setAdding(true);
    setError(null);
    try {
      await apiFetch(
        `/api/businesses/${business.id}/drivers`,
        {
          method: "POST",
          body: JSON.stringify({ identifier: identifier.trim() }),
        },
        token
      );
      setIdentifier("");
      await loadDrivers();
      onNotify("Professional driver linked to your business storefront!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not link driver");
    } finally {
      setAdding(false);
    }
  };

  const handleDetach = async (driverId: string) => {
    if (!token) return;
    try {
      await apiFetch(`/api/businesses/${business.id}/drivers/${driverId}`, { method: "DELETE" }, token);
      setDrivers((prev) => prev.filter((d) => d.id !== driverId));
      onNotify("Driver removed from business roster");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove driver");
    }
  };

  return (
    <div className="space-y-4">
      <div className="rv-surface rounded-2xl border p-4 shadow-xs">
        <p className="flex items-center gap-1.5 text-xs font-bold">
          <UserCheck className="h-4 w-4 text-emerald-500" /> Business-Managed Professional Drivers
        </p>
        <p className="mt-0.5 text-[11px] text-neutral-500">
          Attach verified MyRydeLink Pro Drivers to <strong>{business.name}</strong> so customers can book your drivers right on <code className="font-mono">/b/{business.slug}</code>.
        </p>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <form
        onSubmit={handleAttach}
        className="rv-surface flex flex-col gap-2.5 rounded-2xl border p-4 sm:flex-row sm:items-center"
      >
        <input
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          required
          placeholder="Enter Pro Driver email or username..."
          className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={adding}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
        >
          {adding ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
          Attach Pro Driver
        </button>
      </form>

      <div className="rv-surface divide-y divide-neutral-100 rounded-2xl border shadow-xs dark:divide-zinc-800">
        {loading ? (
          <div className="p-6 text-center text-xs text-neutral-400">Loading business drivers…</div>
        ) : drivers.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            No Pro Drivers attached yet. Add a verified driver above to feature chauffeur services on your branded website.
          </div>
        ) : (
          drivers.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3">
                {resolveMediaUrl(d.profile_photo_url) ? (
                  <img
                    src={resolveMediaUrl(d.profile_photo_url)!}
                    alt={d.display_name}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                    {d.display_name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div>
                  <p className="text-sm font-bold">{d.display_name}</p>
                  <p className="text-xs text-neutral-500">
                    {d.city} · {d.application_status} ·{" "}
                    <span className="inline-flex items-center gap-0.5 font-semibold text-[#0A0A0A] dark:text-white">
                      <Star className="h-3 w-3 fill-current" /> {Number(d.rating_avg).toFixed(1)}
                    </span>{" "}
                    ({d.completed_trips} trips)
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-neutral-600 dark:text-zinc-300">
                    {formatPrice(d.hourly_rate_tzs)}/hr · {formatPrice(d.daily_rate_tzs)}/day
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleDetach(d.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Remove
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
