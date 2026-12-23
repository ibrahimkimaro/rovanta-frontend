"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeftRight,
  Building2,
  Check,
  ChevronDown,
  Clock,
  Compass,
  Loader2,
  Plus,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { apiFetch, UserPublic } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export type WorkspaceRole = "individual" | "business" | "driver";
export type PortalWorkspace = "renter" | "owner" | "driver";

const ROLE_META: Record<
  WorkspaceRole,
  {
    key: WorkspaceRole;
    label: string;
    shortLabel: string;
    route: string;
    desc: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  individual: {
    key: "individual",
    label: "Renter",
    shortLabel: "Renter",
    route: "/renter",
    desc: "Find & rent cars, trucks, bikes, boats, jets & hire drivers",
    icon: Compass,
  },
  business: {
    key: "business",
    label: "Vehicle Owner",
    shortLabel: "Owner",
    route: "/owner",
    desc: "List your vehicles (land, sea, air), manage bookings & direct payments",
    icon: Building2,
  },
  driver: {
    key: "driver",
    label: "Pro Driver",
    shortLabel: "Pro Driver",
    route: "/driver",
    desc: "Drive customer vehicles, manage trips & earn verified payouts",
    icon: UserCheck,
  },
};

export function hasRoleEnabled(user: UserPublic | null | undefined, role: WorkspaceRole): boolean {
  if (!user) return false;
  if (user.is_admin) return true;
  if (user.account_type === role) return true;
  return Array.isArray(user.enabled_roles) && user.enabled_roles.includes(role);
}

export function useRoleSwitcher(currentWorkspace: PortalWorkspace) {
  const router = useRouter();
  const { user, token, updateLocalUser } = useAuth();
  const [promptRole, setPromptRole] = useState<WorkspaceRole | null>(null);
  const [switchingTo, setSwitchingTo] = useState<WorkspaceRole | null>(null);
  const [bizName, setBizName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeKey: WorkspaceRole =
    currentWorkspace === "owner" ? "business" : currentWorkspace === "driver" ? "driver" : "individual";

  const selectRole = async (target: WorkspaceRole) => {
    if (!user || !token) return;
    setError(null);
    if (target === activeKey) return;

    if (!hasRoleEnabled(user, target)) {
      setBizName(user.business_name || `${user.full_name} Fleet`);
      setPromptRole(target);
      return;
    }

    setBusy(true);
    setSwitchingTo(target);
    try {
      const updated = await apiFetch<UserPublic>(
        "/api/auth/roles/switch",
        { method: "POST", body: JSON.stringify({ role: target }) },
        token
      );
      updateLocalUser(updated);
      router.push(ROLE_META[target].route);
    } catch (err) {
      setSwitchingTo(null);
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("ROLE_NOT_ACTIVATED")) {
        setBizName(user.business_name || `${user.full_name} Fleet`);
        setPromptRole(target);
      } else {
        setError(msg || "Could not switch workspace");
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmActivate = async () => {
    if (!promptRole || !token) return;
    setBusy(true);
    setError(null);
    const targetRole = promptRole;
    try {
      const updated = await apiFetch<UserPublic>(
        "/api/auth/roles/activate",
        {
          method: "POST",
          body: JSON.stringify({
            role: targetRole,
            business_name: targetRole === "business" ? bizName.trim() || undefined : undefined,
          }),
        },
        token
      );
      updateLocalUser(updated);
      const dest = ROLE_META[targetRole].route;
      setPromptRole(null);
      setSwitchingTo(targetRole);
      router.push(dest);
    } catch (err) {
      setSwitchingTo(null);
      setError(err instanceof Error ? err.message : "Could not activate workspace");
    } finally {
      setBusy(false);
    }
  };

  return {
    user,
    activeKey,
    busy,
    switchingTo,
    promptRole,
    setPromptRole,
    bizName,
    setBizName,
    error,
    selectRole,
    confirmActivate,
  };
}

export type RoleSwitcherController = ReturnType<typeof useRoleSwitcher>;

/** Collapsible role-switching accordion rendered cleanly INSIDE the Profile Dropdown Menu. */
export function RoleSwitchMenuItems({
  switcher,
  onAfterClick,
  defaultExpanded = false,
}: {
  switcher: RoleSwitcherController;
  onAfterClick?: () => void;
  defaultExpanded?: boolean;
}) {
  const { user, activeKey, busy, selectRole } = switcher;
  const [expanded, setExpanded] = useState(defaultExpanded);
  if (!user) return null;

  const currentMeta = ROLE_META[activeKey];

  return (
    <div className="border-b border-neutral-200/70 py-1 dark:border-zinc-800">
      <button
        type="button"
        disabled={busy}
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-medium transition-colors hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
      >
        <span className="flex items-center gap-2.5">
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-500" />
          ) : (
            <ArrowLeftRight className="h-3.5 w-3.5 text-neutral-500" />
          )}
          <span>Switch Account</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="rounded-full bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
            {currentMeta.shortLabel}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-neutral-400 transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.18, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="mt-1 space-y-0.5 rounded-xl bg-neutral-50 p-1 dark:bg-zinc-900/70">
              {(["individual", "business", "driver"] as WorkspaceRole[]).map((roleKey) => {
                const meta = ROLE_META[roleKey];
                const Icon = meta.icon;
                const isCurrent = roleKey === activeKey;
                const enabled = hasRoleEnabled(user, roleKey);
                return (
                  <button
                    key={roleKey}
                    type="button"
                    role="menuitem"
                    disabled={busy}
                    onClick={() => {
                      setExpanded(false);
                      onAfterClick?.();
                      selectRole(roleKey);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      isCurrent
                        ? "bg-[#0A0A0A] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                        : "hover:bg-neutral-200/70 dark:hover:bg-zinc-800"
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className={`h-3.5 w-3.5 ${isCurrent ? "" : "text-neutral-500"}`} />
                      <span>{meta.label}</span>
                    </span>
                    {isCurrent ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold opacity-90">
                        <Check className="h-3 w-3" /> Active
                      </span>
                    ) : enabled ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        Switch
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 rounded-full border border-neutral-300 px-2 py-0.5 text-[10px] font-semibold text-neutral-600 dark:border-zinc-700 dark:text-zinc-300">
                        <Plus className="h-2.5 w-2.5" /> Create
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Confirmation Alert Modal rendered outside dropdown so closing dropdown never unmounts it. */
export function RoleActivationModal({ switcher }: { switcher: RoleSwitcherController }) {
  const { user, promptRole, setPromptRole, switchingTo, bizName, setBizName, busy, error, confirmActivate } = switcher;
  if (!user) return null;

  return (
    <AnimatePresence>
      {switchingTo && (() => {
        const TargetIcon = ROLE_META[switchingTo].icon;
        return (
          <motion.div
            key="workspace-transition"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-white/95 px-6 text-center backdrop-blur-xl dark:bg-[#09090B]/95"
          >
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ duration: 0.25 }}
              className="flex flex-col items-center gap-4"
            >
              <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0A0A0A] text-white shadow-2xl dark:bg-white dark:text-[#0A0A0A]">
                <TargetIcon className="h-7 w-7" />
                <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-600 text-white dark:border-[#09090B]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                </span>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-neutral-400">
                  MyRydeLink Workspace
                </p>
                <h3 className="font-display text-lg font-bold tracking-tight">
                  Switching to {ROLE_META[switchingTo].label}…
                </h3>
                <p className="max-w-xs text-xs text-neutral-500 dark:text-zinc-400">
                  {ROLE_META[switchingTo].desc}
                </p>
              </div>
              <div className="mt-1 h-1.5 w-48 overflow-hidden rounded-full bg-neutral-200 dark:bg-zinc-800">
                <motion.div
                  initial={{ x: "-100%" }}
                  animate={{ x: "100%" }}
                  transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }}
                  className="h-full w-1/2 rounded-full bg-[#0A0A0A] dark:bg-white"
                />
              </div>
            </motion.div>
          </motion.div>
        );
      })()}

      {promptRole && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !busy && setPromptRole(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            className="rv-surface relative z-10 w-full max-w-md rounded-3xl border p-5 shadow-2xl sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-neutral-400">
                    Account Required
                  </p>
                  <h3 className="font-display text-base font-bold">
                    Activate {ROLE_META[promptRole].label} Account?
                  </h3>
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPromptRole(null)}
                className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs leading-relaxed text-neutral-600 dark:text-zinc-300">
              You don&apos;t have a <strong>{ROLE_META[promptRole].label}</strong> account activated on{" "}
              <strong>{user.email}</strong> yet. Proceed below to create and activate it while keeping your existing
              MyRydeLink workspaces intact.
            </p>

            {promptRole === "individual" ? (
              <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-900 dark:text-emerald-200">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-bold">Instant Renter Access</p>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    Renters are cleared immediately to search and book verified vehicles (cars, trucks, motorcycles,
                    bicycles, tractors, boats, jets &amp; more).
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="flex items-center gap-1.5 font-bold">
                      <Clock className="h-3.5 w-3.5" /> Security Policy · 24-Hour Verification Window
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed">
                      {promptRole === "business"
                        ? "For marketplace safety, new Vehicle Owner accounts start UNVERIFIED by default. You have 1 day (24 hours) to add your vehicle details, compliance documents, and submit your identity/TIN verification."
                        : "For rider and vehicle safety, new Professional Driver accounts start UNVERIFIED by default. You have 1 day (24 hours) to submit your driving licence and NIDA/Passport for Administrator verification."}
                    </p>
                  </div>
                </div>

                {promptRole === "business" && (
                  <label className="block text-xs font-semibold text-neutral-600 dark:text-zinc-300">
                    Fleet / Storefront Name
                    <input
                      value={bizName}
                      onChange={(e) => setBizName(e.target.value)}
                      placeholder="e.g., Kilimanjaro Mobility Fleet"
                      className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                    />
                  </label>
                )}
              </div>
            )}

            {error && (
              <p className="rounded-xl bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPromptRole(null)}
                className="rounded-full border border-neutral-200 px-4 py-2 text-xs font-semibold hover:bg-neutral-100 dark:border-zinc-800 dark:hover:bg-zinc-900 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={confirmActivate}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Proceed &amp; Activate {ROLE_META[promptRole].shortLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/** Standalone compact button variant (kept available if needed outside Profile dropdown). */
export function RoleSwitcher({
  currentWorkspace,
  compact = false,
}: {
  currentWorkspace: PortalWorkspace;
  compact?: boolean;
}) {
  const switcher = useRoleSwitcher(currentWorkspace);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!switcher.user) return null;
  const CurrentIcon = ROLE_META[switcher.activeKey].icon;

  return (
    <>
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          disabled={switcher.busy}
          onClick={() => setOpen((p) => !p)}
          className={`inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white font-semibold text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white dark:hover:border-white cursor-pointer ${
            compact ? "px-2.5 py-1 text-[11px]" : "px-3 py-1.5 text-xs"
          }`}
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-neutral-500" />
          <CurrentIcon className="hidden h-3.5 w-3.5 sm:inline" />
          <span>{ROLE_META[switcher.activeKey].shortLabel}</span>
          <ChevronDown className={`h-3.5 w-3.5 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
        {open && (
          <div className="rv-surface absolute right-0 z-50 mt-2 w-60 rounded-2xl border p-1.5 shadow-2xl">
            <RoleSwitchMenuItems switcher={switcher} defaultExpanded onAfterClick={() => setOpen(false)} />
          </div>
        )}
      </div>
      <RoleActivationModal switcher={switcher} />
    </>
  );
}
