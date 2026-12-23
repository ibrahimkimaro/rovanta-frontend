"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, FileSignature, Loader2, Sparkles, X } from "lucide-react";
import { apiFetch, Vehicle } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";

interface VehicleAgreementDialogProps {
  vehicle: Vehicle | null;
  onClose: () => void;
  onSaved: (updated: Vehicle) => void;
}

const CLAUSE_SNIPPETS = [
  {
    label: "No Off-Road / Beach",
    text: "- Vehicle must remain strictly on permitted paved or approved gravel roads; beach, river-crossing, or unauthorized off-road driving forfeits the security deposit.",
  },
  {
    label: "No Smoking / Cleaning Fee",
    text: "- Strictly non-smoking cabin. Any smoke odour, stains, or excessive dirt incurs a TZS 80,000 professional valeting fee.",
  },
  {
    label: "e-Fine & Traffic Liability",
    text: "- Renter bears 100% liability for all Tanzania Police e-Fines, parking penalties, and road tolls recorded during the active countdown window.",
  },
  {
    label: "Chauffeur Per-Diem",
    text: "- For upcountry chauffeur trips outside base city, renter covers driver accommodation/per-diem at TZS 50,000 per night.",
  },
  {
    label: "COMESA Cross-Border",
    text: "- Cross-border travel requires written Owner Authorization Letter, valid COMESA Yellow Card insurance, and TRA temporary export clearance.",
  },
];

export function VehicleAgreementDialog({
  vehicle,
  onClose,
  onSaved,
}: VehicleAgreementDialogProps) {
  const { token, user } = useAuth();
  const { formatPrice } = useCurrency();

  const [fuelPolicy, setFuelPolicy] = useState("Return same fuel level");
  const [lateFee, setLateFee] = useState(50000);
  const [mileageLimit, setMileageLimit] = useState(250);
  const [cancellationPolicy, setCancellationPolicy] = useState(
    "Free cancellation up to 24 hours before pickup"
  );
  const [terms, setTerms] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!vehicle) return;
    setFuelPolicy(vehicle.default_fuel_policy || "Return same fuel level");
    setLateFee(vehicle.default_late_fee_tzs ?? 50000);
    setMileageLimit(vehicle.mileage_limit_km_per_day ?? 250);
    setCancellationPolicy(
      vehicle.cancellation_policy || "Free cancellation up to 24 hours before pickup"
    );
    setTerms(vehicle.default_agreement_terms || "");
    setError(null);
  }, [vehicle]);

  if (!vehicle) return null;

  const generateTemplate = () => {
    const ownerName = user?.business_name || user?.full_name || "MyRydeLink Fleet Owner";
    const generated =
      `SPECIFIC VEHICLE RENTAL TERMS & CONDITIONS\n` +
      `Vehicle: ${vehicle.title} (${vehicle.year} ${vehicle.make} ${vehicle.model})\n` +
      `Plate Number: ${vehicle.plate_number} | Base City: ${vehicle.city}\n` +
      `Fleet Owner: ${ownerName}\n\n` +
      `1. PERMITTED OPERATING ZONE & USE\n` +
      `   - This vehicle (${vehicle.plate_number}) is strictly approved for: ${vehicle.operating_zone}.\n` +
      `   - Cross-Border Eligibility: ${vehicle.cross_border_allowed ? "Permitted with COMESA Yellow Card & Owner Authorization Letter" : "Not permitted outside Tanzania"}.\n` +
      `   - Service Mode: ${vehicle.rental_mode === "chauffeur" ? "Chauffeur-driven only (no unauthorized self-driving)" : vehicle.rental_mode === "self_drive" ? "Self-drive by verified primary renter or registered co-driver only" : "Self-drive or authorized MyRydeLink chauffeur"}.\n\n` +
      `2. MILEAGE, FUEL & LATE RETURNS\n` +
      `   - Daily Mileage Allowance: ${mileageLimit > 0 ? `${mileageLimit} km/day` : "Unlimited mileage"}.\n` +
      `   - Fuel Policy: ${fuelPolicy}.\n` +
      `   - Late Return Penalty: ${formatPrice(lateFee)} per overdue day beyond the server countdown deadline.\n\n` +
      `3. SECURITY DEPOSIT & COMPLIANCE\n` +
      `   - Refundable Security Deposit: ${formatPrice(vehicle.deposit_tzs)} held in custody.\n` +
      `   - Insurance Cover: ${vehicle.insurance_type}. Renter must report any incident within 2 hours.\n` +
      `   - Cancellation Policy: ${cancellationPolicy}.\n\n` +
      `4. VEHICLE CARE & TRAFFIC FINES\n` +
      `   - All Tanzania Police e-Fines or citations incurred during the active rental window will be reconciled against the security deposit.`;
    setTerms(generated);
  };

  const appendSnippet = (snippet: string) => {
    setTerms((prev) => (prev.trim() ? `${prev.trim()}\n${snippet}` : snippet));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await apiFetch<Vehicle>(
        `/api/vehicles/${vehicle.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            default_agreement_terms: terms.trim() || null,
            default_fuel_policy: fuelPolicy.trim(),
            default_late_fee_tzs: Number(lateFee) || 0,
            mileage_limit_km_per_day: Number(mileageLimit) || 0,
            cancellation_policy: cancellationPolicy.trim(),
          }),
        },
        token
      );
      onSaved(updated);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save vehicle terms");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-2.5 backdrop-blur-md sm:p-6">
        <motion.form
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          onSubmit={handleSave}
          className="rv-surface flex max-h-[80dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border shadow-2xl sm:max-h-[88vh] sm:rounded-3xl"
        >
          {/* Header */}
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-neutral-200 px-4 py-3 dark:border-zinc-800 sm:px-6 sm:py-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
                <FileSignature className="h-3.5 w-3.5" /> Specific Car Agreement &amp; Terms
              </p>
              <h2 className="mt-0.5 truncate font-display text-base font-bold sm:text-lg">
                {vehicle.title} · <span className="font-mono text-xs opacity-75 sm:text-sm">{vehicle.plate_number}</span>
              </h2>
              <p className="hidden text-xs text-neutral-500 sm:block">
                Automatically attached whenever a renter requests this specific vehicle.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="shrink-0 rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Body */}
          <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3.5 sm:space-y-4 sm:px-6 sm:py-5">
            {error && (
              <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-neutral-500">
                Fuel Policy
                <select
                  value={fuelPolicy}
                  onChange={(e) => setFuelPolicy(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                >
                  <option value="Return same fuel level">Return same fuel level</option>
                  <option value="Full-to-Full (Full tank pickup & return)">Full-to-Full (Full tank)</option>
                  <option value="Prepaid fuel option available">Prepaid fuel option</option>
                </select>
              </label>
              <label className="text-xs font-semibold text-neutral-500">
                Daily Mileage Limit (km/day, 0 = Unlimited)
                <input
                  type="number"
                  min={0}
                  value={mileageLimit}
                  onChange={(e) => setMileageLimit(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-500">
                Late Return Penalty (TZS / day)
                <input
                  type="number"
                  min={0}
                  value={lateFee}
                  onChange={(e) => setLateFee(Number(e.target.value))}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </label>
              <label className="text-xs font-semibold text-neutral-500">
                Cancellation Policy
                <input
                  value={cancellationPolicy}
                  onChange={(e) => setCancellationPolicy(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                Car-Specific Legal Terms &amp; Agreement Clauses
              </span>
              <button
                type="button"
                onClick={generateTemplate}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-3.5 py-1.5 text-[11px] font-semibold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate Agreement for {vehicle.plate_number}
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CLAUSE_SNIPPETS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => appendSnippet(s.text)}
                  className="rounded-full border border-neutral-200 px-2.5 py-1 text-[11px] font-medium hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white cursor-pointer"
                >
                  + {s.label}
                </button>
              ))}
            </div>

            <textarea
              rows={7}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              placeholder="Click 'Generate Agreement' above or write custom rental terms specific to this vehicle..."
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 p-3 font-mono text-xs leading-relaxed outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white sm:p-3.5"
            />
          </div>

          {/* Footer */}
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
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              Save Car-Specific Terms
            </button>
          </div>
        </motion.form>
      </div>
    </AnimatePresence>
  );
}
