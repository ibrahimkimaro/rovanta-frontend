"use client";

import React, { useEffect, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Lock,
  KeyRound,
  FileText,
  CheckCircle2,
  UserCog,
  Save,
  Loader2,
  AlertTriangle,
  Fingerprint,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { AdminUserPatchPayload, AdminUserRow } from "@/components/admin/UserVerificationDrawer";

export interface SecurityOverviewData {
  posture_score: number;
  summary: {
    blocked_24h: number;
    blocked_7d: number;
    high_critical_7d: number;
    total_events: number;
    scrypt_users: number;
    legacy_pbkdf2_users: number;
    encrypted_kyc_files: number;
    total_kyc_files: number;
    total_verification_docs: number;
    redis_rate_limiter_active: boolean;
  };
  events_by_type: Array<{ type: string; count: number }>;
  owasp_controls: Array<{ id: string; name: string; status: string; control: string }>;
  rbac_matrix: Array<{ role: string; users_count: number; permissions: string[] }>;
  recent_events: Array<{
    id: string;
    event_type: string;
    severity: string;
    ip_address?: string | null;
    method?: string | null;
    path?: string | null;
    summary: string;
    blocked: boolean;
    created_at?: string | null;
  }>;
}

export interface LegalAdminData {
  total_users: number;
  documents: Array<{
    id: string;
    slug: string;
    title: string;
    version: string;
    summary: string;
    content: string;
    requires_consent: boolean;
    is_active: boolean;
    updated_by_name?: string | null;
    effective_at?: string | null;
    accepted_count: number;
    acceptance_pct: number;
  }>;
  recent_consents: Array<{
    id: string;
    user_name: string;
    user_email: string;
    document_slug: string;
    document_version: string;
    ip_address?: string | null;
    accepted_at?: string | null;
  }>;
}

const ROLE_DESCRIPTIONS: Record<string, string> = {
  super_admin: "Full system governance, security center, RBAC assignment, commissions, verifications & reports.",
  compliance_officer: "Reviews & verifies NIDA, Driving Licence, Insurance, LATRA, vehicle audits & legal terms (PII cleared).",
  support_agent: "Accesses Independent Customer Support Portal (/support), replies to assigned users/tickets with masked PII (ABAC).",
  finance_auditor: "Audits bookings, disputes, GMV revenue reports & immutable audit logs.",
  user: "Standard platform member (renter, fleet owner, or driver) with strict DAC access to own data only.",
};

export function AdminSecurityGovernanceView({
  mode,
  security,
  legal,
  users,
  currentAdminId,
  token,
  onReload,
  onUpdateUser,
  onNotify,
}: {
  mode: "security" | "rbac" | "legal";
  security: SecurityOverviewData | null;
  legal: LegalAdminData | null;
  users: AdminUserRow[];
  currentAdminId: string;
  token: string;
  onReload: () => Promise<void>;
  onUpdateUser: (u: AdminUserRow, patch: AdminUserPatchPayload) => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [encryptingFiles, setEncryptingFiles] = useState(false);

  // Legal editor state
  const [selectedSlug, setSelectedSlug] = useState<string>("terms_of_service");
  const [docTitle, setDocTitle] = useState("");
  const [docVersion, setDocVersion] = useState("v1.1");
  const [docSummary, setDocSummary] = useState("");
  const [docContent, setDocContent] = useState("");
  const [docRequiresConsent, setDocRequiresConsent] = useState(true);
  const [savingLegal, setSavingLegal] = useState(false);

  useEffect(() => {
    const found = legal?.documents.find((d) => d.slug === selectedSlug) || legal?.documents[0];
    if (found) {
      if (found.slug !== selectedSlug) setSelectedSlug(found.slug);
      setDocTitle(found.title);
      setDocVersion(found.version);
      setDocSummary(found.summary);
      setDocContent(found.content);
      setDocRequiresConsent(found.requires_consent);
    }
  }, [legal, selectedSlug]);

  const handleEncryptLegacy = async () => {
    setEncryptingFiles(true);
    try {
      const res = await apiFetch<{ encrypted_count: number }>(
        "/api/governance/admin/security/encrypt-legacy-files",
        { method: "POST" },
        token
      );
      onNotify(`Encrypted ${res.encrypted_count} legacy KYC file(s) at rest with RVENC1.`);
      await onReload();
    } finally {
      setEncryptingFiles(false);
    }
  };

  const handleSaveLegal = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingLegal(true);
    try {
      await apiFetch(
        `/api/governance/admin/legal/${selectedSlug}`,
        {
          method: "PUT",
          body: JSON.stringify({
            title: docTitle,
            version: docVersion,
            summary: docSummary,
            content: docContent,
            requires_consent: docRequiresConsent,
            is_active: true,
          }),
        },
        token
      );
      onNotify(`Published ${docTitle} (${docVersion})`);
      await onReload();
    } finally {
      setSavingLegal(false);
    }
  };

  // ================= 1. OWASP SECURITY CENTER =================
  if (mode === "security") {
    const s = security?.summary;
    const score = security?.posture_score ?? 92;
    return (
      <div className="space-y-6">
        {/* Posture Header + Top Threat KPIs */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-50/50 p-5 dark:bg-emerald-950/20">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
              <ShieldCheck className="h-4 w-4" /> OWASP Posture Score
            </p>
            <p className="mt-2 font-display text-3xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
              {score}
              <span className="text-sm font-normal opacity-70">/100</span>
            </p>
            <p className="mt-1 text-[11px] text-emerald-800/75 dark:text-emerald-300/75">
              Defense-in-Depth Active
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
            <p className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
              <ShieldAlert className="h-4 w-4 text-rose-500" /> Blocked Attacks (24h / 7d)
            </p>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">
              {s?.blocked_24h ?? 0} <span className="text-sm text-neutral-400">/ {s?.blocked_7d ?? 0}</span>
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              {s?.high_critical_7d ?? 0} high/critical alerts in 7 days
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
            <p className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
              <KeyRound className="h-4 w-4 text-blue-500" /> Password Hashing (scrypt)
            </p>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">
              {s?.scrypt_users ?? 0} <span className="text-xs font-normal text-neutral-400">scrypt</span>
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              {s?.legacy_pbkdf2_users ?? 0} legacy PBKDF2 (auto-upgraded on login)
            </p>
          </div>

          <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-xs font-medium text-neutral-500">
                <Lock className="h-4 w-4 text-violet-500" /> KYC Files Encrypted
              </p>
              {(s?.total_kyc_files ?? 0) > (s?.encrypted_kyc_files ?? 0) && (
                <button
                  type="button"
                  disabled={encryptingFiles}
                  onClick={handleEncryptLegacy}
                  className="rounded-full bg-violet-600 px-2.5 py-0.5 text-[10px] font-bold text-white cursor-pointer"
                >
                  {encryptingFiles ? "..." : "Encrypt All"}
                </button>
              )}
            </div>
            <p className="mt-2 font-display text-2xl font-bold tabular-nums">
              {s?.encrypted_kyc_files ?? 0} / {s?.total_kyc_files ?? 0}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500">
              RVENC1 Encrypt-then-MAC private storage
            </p>
          </div>
        </div>

        {/* OWASP Top 10 Defense-in-Depth Checklist */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
          <h2 className="font-display text-base font-bold">
            OWASP Top 10 & Real-Time Privacy Defenses
          </h2>
          <p className="mt-0.5 text-xs text-neutral-500">
            Active defense layers protecting MyRydeLink against Injection, XSS, CSRF, SSRF, MITM, DDoS, and Broken Access Control
          </p>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(security?.owasp_controls || []).map((ctrl) => (
              <div
                key={ctrl.id}
                className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-[#0A0A0A] px-2 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                    OWASP {ctrl.id}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" /> {ctrl.status}
                  </span>
                </div>
                <p className="mt-2 font-display text-xs font-bold">{ctrl.name}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-neutral-500 dark:text-zinc-400">
                  {ctrl.control}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Live Blocked Threats & Security Events Log */}
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 dark:border-zinc-800">
            <div>
              <h3 className="font-display text-sm font-bold">Live Security Events & Blocked Threats</h3>
              <p className="text-[11px] text-neutral-500">
                WAF probes, DDoS rate limits, CSRF blocks, and ABAC access denials recorded in real time
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Threat Type</th>
                  <th className="px-4 py-2.5">Severity</th>
                  <th className="px-4 py-2.5">IP & Route</th>
                  <th className="px-4 py-2.5">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                {!security?.recent_events?.length ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
                      No threats or attack probes detected yet — perimeter defenses are actively monitoring all requests.
                    </td>
                  </tr>
                ) : (
                  security.recent_events.map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-4 py-3 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                        {ev.created_at ? new Date(ev.created_at).toLocaleString() : "—"}
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] font-bold">{ev.event_type}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            ev.severity === "CRITICAL" || ev.severity === "HIGH"
                              ? "bg-rose-500/15 text-rose-700 dark:text-rose-400"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                          }`}
                        >
                          {ev.severity}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-neutral-500">
                        {ev.ip_address || "—"} · {ev.method} {ev.path}
                      </td>
                      <td className="px-4 py-3">{ev.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ================= 2. RBAC / ABAC / DAC ROLES & PERMISSIONS =================
  if (mode === "rbac") {
    return (
      <div className="space-y-6">
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex items-center gap-2.5">
            <Fingerprint className="h-5 w-5 text-emerald-500" />
            <div>
              <h2 className="font-display text-base font-bold">
                Access Control Architecture (RBAC + ABAC + DAC)
              </h2>
              <p className="text-xs text-neutral-500">
                Assign staff roles cleanly. ABAC enforces account health & PII masking; DAC isolates private KYC & support tickets to owners and assigned agents.
              </p>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
            {(security?.rbac_matrix || []).map((r) => (
              <div
                key={r.role}
                className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-900/60"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold uppercase">{r.role.replace(/_/g, " ")}</span>
                  <span className="rounded-full bg-[#0A0A0A] px-2 py-0.5 font-mono text-[10px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                    {r.users_count} user(s)
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] text-neutral-500">
                  {ROLE_DESCRIPTIONS[r.role] || "Custom staff role"}
                </p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {r.permissions.length === 0 ? (
                    <span className="text-[10px] italic text-neutral-400">DAC self-owned resources only</span>
                  ) : (
                    r.permissions.slice(0, 8).map((p) => (
                      <span
                        key={p}
                        className="rounded bg-white px-1.5 py-0.5 font-mono text-[9.5px] text-neutral-600 border border-neutral-200 dark:bg-zinc-950 dark:border-zinc-800 dark:text-zinc-300"
                      >
                        {p}
                      </span>
                    ))
                  )}
                  {r.permissions.length > 8 && (
                    <span className="text-[10px] font-semibold text-neutral-400">
                      +{r.permissions.length - 8} more
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Assign Roles Table */}
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
          <div className="border-b border-neutral-200 px-5 py-4 dark:border-zinc-800">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold">
              <UserCog className="h-4 w-4" /> Assign Platform Staff Roles
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Account Type</th>
                  <th className="px-4 py-3">Current Staff Role</th>
                  <th className="px-4 py-3 text-right">Change RBAC Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                {users.map((u) => {
                  const roleVal = (u as AdminUserRow & { staff_role?: string }).staff_role || (u.is_admin ? "super_admin" : "user");
                  return (
                    <tr key={u.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{u.full_name}</p>
                        <p className="text-[11px] text-neutral-500">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 capitalize">{u.account_type}</td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase dark:bg-zinc-800">
                          {roleVal.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <select
                          disabled={u.id === currentAdminId}
                          value={roleVal}
                          onChange={(e) =>
                            onUpdateUser(u, {
                              staff_role: e.target.value,
                              is_admin: e.target.value === "super_admin",
                            } as AdminUserPatchPayload)
                          }
                          className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-xs font-semibold disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900"
                        >
                          <option value="user">Standard User</option>
                          <option value="support_agent">Customer Support Agent</option>
                          <option value="compliance_officer">Compliance Officer</option>
                          <option value="finance_auditor">Finance Auditor</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // ================= 3. TERMS & CONDITIONS, PRIVACY & CONSENTS =================
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {(legal?.documents || []).map((d) => {
          const active = selectedSlug === d.slug;
          return (
            <button
              key={d.slug}
              type="button"
              onClick={() => setSelectedSlug(d.slug)}
              className={`rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                active
                  ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border-neutral-200 bg-white hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-[#111113] dark:hover:border-white"
              }`}
            >
              <div className="flex items-center justify-between">
                <FileText className="h-4 w-4" />
                <span className="font-mono text-[10px] font-bold">{d.version}</span>
              </div>
              <p className="mt-2 font-display text-xs font-bold line-clamp-2">{d.title}</p>
              <div className="mt-3">
                <div className="flex items-center justify-between text-[10px] opacity-80">
                  <span>User Consent</span>
                  <span className="font-mono font-bold">
                    {d.accepted_count}/{legal?.total_users || 0} ({d.acceptance_pct}%)
                  </span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/15 dark:bg-white/15">
                  <div
                    style={{ width: `${Math.min(100, d.acceptance_pct)}%` }}
                    className="h-full rounded-full bg-emerald-500"
                  />
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Document Editor */}
      <form
        onSubmit={handleSaveLegal}
        className="space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold">
              Edit & Publish Policy · <span className="font-mono text-xs">{selectedSlug}</span>
            </h3>
            <p className="text-xs text-neutral-500">
              Increment the version number (e.g., v1.2) to record fresh user consent acceptances.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <label className="text-xs font-semibold text-neutral-500 sm:col-span-2">
            Policy Title
            <input
              required
              value={docTitle}
              onChange={(e) => setDocTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
          </label>
          <label className="text-xs font-semibold text-neutral-500">
            Version Tag
            <input
              required
              value={docVersion}
              onChange={(e) => setDocVersion(e.target.value)}
              placeholder="v1.2"
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
          </label>
        </div>

        <label className="block text-xs font-semibold text-neutral-500">
          Short Summary
          <input
            required
            value={docSummary}
            onChange={(e) => setDocSummary(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
          />
        </label>

        <label className="block text-xs font-semibold text-neutral-500">
          Full Legal Terms & Consent Text
          <textarea
            required
            rows={7}
            value={docContent}
            onChange={(e) => setDocContent(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2.5 text-xs leading-relaxed dark:border-zinc-800 dark:bg-zinc-900"
          />
        </label>

        <label className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs cursor-pointer dark:border-zinc-800 dark:bg-zinc-900">
          <span>
            <strong className="block">Require Explicit User Consent</strong>
            <span className="text-[11px] text-neutral-500">
              Record timestamped user acceptance & IP proof in immutable consent audit table.
            </span>
          </span>
          <input
            type="checkbox"
            checked={docRequiresConsent}
            onChange={(e) => setDocRequiresConsent(e.target.checked)}
            className="h-4 w-4 accent-[#0A0A0A]"
          />
        </label>

        <button
          type="submit"
          disabled={savingLegal}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
        >
          {savingLegal ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
          Publish Legal Version
        </button>
      </form>

      {/* Recent User Consent Audit Table */}
      <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
        <div className="border-b border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
          <h3 className="font-display text-sm font-bold">Recent User Consent Proofs</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2.5">User</th>
                <th className="px-4 py-2.5">Policy</th>
                <th className="px-4 py-2.5">Version</th>
                <th className="px-4 py-2.5">IP Address</th>
                <th className="px-4 py-2.5">Accepted At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
              {!legal?.recent_consents?.length ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-neutral-500">
                    No user consent records logged yet.
                  </td>
                </tr>
              ) : (
                legal.recent_consents.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-2.5">
                      <span className="font-semibold">{c.user_name}</span>{" "}
                      <span className="text-neutral-400">({c.user_email})</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px]">{c.document_slug}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] font-bold">{c.document_version}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-neutral-500">{c.ip_address || "—"}</td>
                    <td className="px-4 py-2.5 text-[11px] text-neutral-500">
                      {c.accepted_at ? new Date(c.accepted_at).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
