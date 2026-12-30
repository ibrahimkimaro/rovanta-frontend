"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  AppWindow,
  BookOpen,
  Check,
  Code2,
  Copy,
  CreditCard,
  KeyRound,
  LayoutGrid,
  Loader2,
  Play,
  Plus,
  Trash2,
  Webhook,
} from "lucide-react";
import { apiFetch, getApiUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";
import { WorkspaceServiceSwitcher } from "@/components/services/WorkspaceServiceSwitcher";

type DevTab = "overview" | "apps" | "keys" | "webhooks" | "logs" | "billing";

interface DevDash {
  organization: {
    id: string;
    name: string;
    slug: string;
    account_status: string;
    verification_status: string;
    rate_limit_per_min: number;
  };
  subscription: {
    status: string;
    plan_name: string;
    expires_at: string | null;
    capabilities: { can_use_production_api: boolean };
  };
  applications: Array<{ id: string; name: string; environment: string; description?: string }>;
  api_keys: Array<{
    id: string;
    application_id: string;
    name: string;
    environment: string;
    key_prefix: string;
    scopes: string[];
    is_active: boolean;
    last_used_at: string | null;
  }>;
  webhooks: Array<{ id: string; url: string; events: string[]; secret_prefix: string; is_active: boolean }>;
  usage: {
    total_requests: number;
    rate_limit_per_min: number;
    logs: Array<{ id: string; environment: string; method: string; path: string; status_code: number; latency_ms: number; created_at: string | null }>;
  };
  invoices: Array<{ id: string; invoice_number: string; plan_name: string; amount_tzs: number; status: string }>;
  available_scopes: string[];
}

function DeveloperDashboardInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, token, loading: authLoading } = useAuth();

  const [tab, setTab] = useState<DevTab>("overview");
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedOrgId, setSelectedOrgId] = useState(searchParams.get("org_id") || "");
  const [dash, setDash] = useState<DevDash | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  // Forms
  const [appName, setAppName] = useState("");
  const [appEnv, setAppEnv] = useState<"sandbox" | "production">("sandbox");
  const [keyName, setKeyName] = useState("");
  const [keyAppId, setKeyAppId] = useState("");
  const [keyScopes, setKeyScopes] = useState<string[]>(["vehicles:read", "availability:read"]);
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [whUrl, setWhUrl] = useState("");
  const [newWhSecret, setNewWhSecret] = useState<string | null>(null);

  // Sandbox tester
  const [testKey, setTestKey] = useState("");
  const [pingResult, setPingResult] = useState<string | null>(null);

  const loadDash = useCallback(async (orgId: string) => {
    if (!token || !orgId) return;
    try {
      const data = await apiFetch<DevDash>(
        `/api/developers/organizations/${encodeURIComponent(orgId)}/dashboard`,
        {},
        token
      );
      setDash(data);
      if (data.applications[0] && !keyAppId) {
        setKeyAppId(data.applications[0].id);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load developer dashboard");
    }
  }, [token, keyAppId]);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !token) {
      router.replace("/developers/auth?next=/developers/dashboard");
      return;
    }
    apiFetch<{ organizations: Array<{ id: string; name: string }> }>("/api/developers/organizations/me", {}, token)
      .then(async (res) => {
        const list = res.organizations || [];
        setOrgs(list);
        const target =
          (selectedOrgId && list.find((o) => o.id === selectedOrgId)?.id) || list[0]?.id || "";
        setSelectedOrgId(target);
        if (target) await loadDash(target);
      })
      .finally(() => setLoading(false));
  }, [authLoading, user, token, router, selectedOrgId, loadDash]);

  const handleCreateApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedOrgId || !appName.trim()) return;
    setErr(null);
    try {
      await apiFetch(
        `/api/developers/organizations/${encodeURIComponent(selectedOrgId)}/applications`,
        { method: "POST", body: JSON.stringify({ name: appName.trim(), environment: appEnv }) },
        token
      );
      setAppName("");
      await loadDash(selectedOrgId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not create app");
    }
  };

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedOrgId || !keyName.trim() || !keyAppId) return;
    setErr(null);
    try {
      const res = await apiFetch<{ raw_key: string }>(
        `/api/developers/organizations/${encodeURIComponent(selectedOrgId)}/keys`,
        {
          method: "POST",
          body: JSON.stringify({ application_id: keyAppId, name: keyName.trim(), scopes: keyScopes }),
        },
        token
      );
      setNewRawKey(res.raw_key);
      setTestKey(res.raw_key);
      setKeyName("");
      await loadDash(selectedOrgId);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not generate API key");
    }
  };

  const handlePing = async () => {
    if (!testKey.trim()) return;
    setPingResult("Sending request...");
    try {
      const res = await fetch(`${getApiUrl()}/api/developers/sandbox/ping`, {
        headers: { "X-API-Key": testKey.trim() },
      });
      const txt = await res.text();
      setPingResult(`HTTP ${res.status}\n${txt}`);
      if (selectedOrgId) loadDash(selectedOrgId);
    } catch (e) {
      setPingResult(e instanceof Error ? e.message : "Request failed");
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Developer Portal…
      </div>
    );
  }

  if (!dash) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAFAFA] p-6 text-center dark:bg-[#09090B]">
        <BrandLogo size="md" badge="Developers" />
        <h1 className="mt-6 font-display text-2xl font-bold">Welcome to RideFlare Developer Portal</h1>
        <p className="mt-2 max-w-md text-xs text-neutral-500">
          Create a Developer Organization to get instant Sandbox API keys, test endpoints, and manage webhooks independently of B2B plans.
        </p>
        <Link
          href="/developers/register"
          className="mt-6 rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-6 py-2.5 text-xs font-bold text-white"
        >
          Create Developer Organization →
        </Link>
      </div>
    );
  }

  const nav: Array<{ id: DevTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "overview", label: "Developer Overview", icon: LayoutGrid },
    { id: "apps", label: `API Applications (${dash.applications.length})`, icon: AppWindow },
    { id: "keys", label: `API Keys (${dash.api_keys.filter((k) => k.is_active).length})`, icon: KeyRound },
    { id: "webhooks", label: `Webhooks (${dash.webhooks.length})`, icon: Webhook },
    { id: "logs", label: "Usage & API Logs", icon: Activity },
    { id: "billing", label: "Subscription & Billing", icon: CreditCard },
  ];

  return (
    <div className="flex min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-neutral-200 bg-white p-3 dark:border-zinc-800 dark:bg-[#0B0B0E] lg:flex">
        <div className="flex h-12 items-center px-2">
          <BrandLogo size="sm" badge="API Portal" />
        </div>
        {orgs.length > 1 && (
          <select
            value={selectedOrgId}
            onChange={(e) => setSelectedOrgId(e.target.value)}
            className="my-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-bold dark:border-zinc-800 dark:bg-zinc-900"
          >
            {orgs.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
        )}
        <nav className="mt-3 flex-1 space-y-1">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer ${
                  active
                    ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-sm"
                    : "text-neutral-600 hover:bg-neutral-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
          <Link
            href="/developers"
            className="mt-2 flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-neutral-500 hover:bg-neutral-100 dark:hover:bg-zinc-900"
          >
            <BookOpen className="h-4 w-4" /> API Documentation
          </Link>
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-neutral-200 bg-white/95 px-6 backdrop-blur dark:border-zinc-800 dark:bg-[#0B0B0E]/95">
          <div>
            <p className="font-display text-sm font-bold">{dash.organization.name}</p>
            <p className="text-[11px] text-neutral-500">
              Plan: <strong className="text-[#D97706]">{dash.subscription.plan_name}</strong> ·{" "}
              {dash.subscription.capabilities.can_use_production_api ? "Production Enabled" : "Sandbox Only"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <WorkspaceServiceSwitcher current="developers" />
            <Link
              href={`/developers/plans?org_id=${encodeURIComponent(dash.organization.id)}`}
              className="rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-1.5 text-xs font-bold text-white"
            >
              API Plans
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 p-6">
          {err && (
            <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
              {err}
            </div>
          )}

          {tab === "overview" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                {[
                  { label: "Total API Calls", value: String(dash.usage.total_requests) },
                  { label: "Rate Limit", value: `${dash.usage.rate_limit_per_min}/min` },
                  { label: "Active Keys", value: String(dash.api_keys.filter((k) => k.is_active).length) },
                  { label: "Webhooks", value: String(dash.webhooks.length) },
                ].map((k) => (
                  <div key={k.label} className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">{k.label}</p>
                    <p className="mt-1.5 font-display text-2xl font-bold">{k.value}</p>
                  </div>
                ))}
              </div>

              {/* Interactive Sandbox Tester */}
              <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113] space-y-3">
                <div className="flex items-center gap-2">
                  <Code2 className="h-4 w-4 text-[#D97706]" />
                  <h2 className="font-display text-sm font-bold">Live API Key Tester (GET /api/developers/sandbox/ping)</h2>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    value={testKey}
                    onChange={(e) => setTestKey(e.target.value)}
                    placeholder="Paste your rf_test_... or rf_live_... API key"
                    className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <button
                    type="button"
                    onClick={handlePing}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" /> Test Key
                  </button>
                </div>
                {pingResult && (
                  <pre className="overflow-x-auto rounded-xl bg-[#0A0A0A] p-3 font-mono text-[11px] text-amber-200">
                    {pingResult}
                  </pre>
                )}
              </div>
            </div>
          )}

          {tab === "apps" && (
            <div className="space-y-4">
              <form onSubmit={handleCreateApp} className="flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113] sm:flex-row">
                <input
                  required
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  placeholder="Application name (e.g. Hotel Booking Widget)"
                  className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
                <select
                  value={appEnv}
                  onChange={(e) => setAppEnv(e.target.value as "sandbox" | "production")}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <option value="sandbox">Sandbox (Free)</option>
                  <option value="production">Production (Paid Plan)</option>
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Create App
                </button>
              </form>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {dash.applications.map((a) => (
                  <div key={a.id} className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
                    <div className="flex items-center justify-between">
                      <p className="font-display text-sm font-bold">{a.name}</p>
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-amber-800 dark:text-amber-300">
                        {a.environment}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-neutral-400">App ID: {a.id}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "keys" && (
            <div className="space-y-4">
              <form onSubmit={handleCreateKey} className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113] space-y-3">
                <h2 className="font-display text-sm font-bold">Generate Scoped API Key</h2>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <input
                    required
                    value={keyName}
                    onChange={(e) => setKeyName(e.target.value)}
                    placeholder="Key label (e.g. Backend Prod)"
                    className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                  <select
                    value={keyAppId}
                    onChange={(e) => setKeyAppId(e.target.value)}
                    className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    {dash.applications.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.environment})
                      </option>
                    ))}
                  </select>
                  <button
                    type="submit"
                    className="rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                  >
                    Generate Key
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {dash.available_scopes.map((sc) => {
                    const on = keyScopes.includes(sc);
                    return (
                      <button
                        key={sc}
                        type="button"
                        onClick={() =>
                          setKeyScopes((prev) => (prev.includes(sc) ? prev.filter((x) => x !== sc) : [...prev, sc]))
                        }
                        className={`rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold cursor-pointer ${
                          on
                            ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-300"
                            : "border-neutral-200 text-neutral-500 dark:border-zinc-800"
                        }`}
                      >
                        {sc}
                      </button>
                    );
                  })}
                </div>
                {newRawKey && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-50 p-3 text-xs dark:bg-amber-950/30">
                    <span className="truncate font-mono font-bold">{newRawKey}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(newRawKey);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-3 py-1 text-[10px] font-bold text-white cursor-pointer"
                    >
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copied ? "Copied" : "Copy Once"}
                    </button>
                  </div>
                )}
              </form>

              <div className="space-y-2">
                {dash.api_keys.map((k) => (
                  <div key={k.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-xs dark:border-zinc-800 dark:bg-[#111113]">
                    <div>
                      <p className="font-bold">
                        {k.name} <span className="font-mono text-neutral-400">({k.key_prefix}…)</span>
                      </p>
                      <p className="text-[11px] text-neutral-500">
                        {k.environment.toUpperCase()} · Scopes: {k.scopes.join(", ")} · {k.is_active ? "Active" : "Revoked"}
                      </p>
                    </div>
                    {k.is_active && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!token) return;
                          await apiFetch(`/api/developers/organizations/${selectedOrgId}/keys/${k.id}`, { method: "DELETE" }, token);
                          loadDash(selectedOrgId);
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-red-300 px-3 py-1 text-[11px] font-bold text-red-600 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" /> Revoke
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === "webhooks" && (
            <div className="space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!token || !whUrl.trim()) return;
                  const res = await apiFetch<{ signing_secret: string }>(
                    `/api/developers/organizations/${selectedOrgId}/webhooks`,
                    { method: "POST", body: JSON.stringify({ url: whUrl.trim() }) },
                    token
                  );
                  setNewWhSecret(res.signing_secret);
                  setWhUrl("");
                  loadDash(selectedOrgId);
                }}
                className="flex flex-col gap-2 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113] sm:flex-row"
              >
                <input
                  required
                  type="url"
                  value={whUrl}
                  onChange={(e) => setWhUrl(e.target.value)}
                  placeholder="https://yourapp.com/webhooks/rideflare"
                  className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Add Webhook
                </button>
              </form>
              {newWhSecret && (
                <p className="rounded-xl bg-amber-50 p-3 font-mono text-xs text-amber-900">
                  HMAC Signing Secret (copy once): <strong>{newWhSecret}</strong>
                </p>
              )}
              {dash.webhooks.map((w) => (
                <div key={w.id} className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-xs dark:border-zinc-800 dark:bg-[#111113]">
                  <div>
                    <p className="font-mono font-bold">{w.url}</p>
                    <p className="text-[11px] text-neutral-500">Events: {w.events.join(", ")}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!token) return;
                      await apiFetch(`/api/developers/organizations/${selectedOrgId}/webhooks/${w.id}`, { method: "DELETE" }, token);
                      loadDash(selectedOrgId);
                    }}
                    className="text-red-500 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === "logs" && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113] space-y-2">
              <h2 className="font-display text-sm font-bold">Recent API Request Logs</h2>
              {dash.usage.logs.length === 0 ? (
                <p className="text-xs text-neutral-500">No requests logged yet. Test your Sandbox key from Overview!</p>
              ) : (
                dash.usage.logs.map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded-xl bg-neutral-50 px-3 py-2 font-mono text-[11px] dark:bg-zinc-900">
                    <span>
                      <strong>{l.method}</strong> {l.path} ({l.environment})
                    </span>
                    <span className="text-[#D97706] font-bold">
                      {l.status_code} · {l.latency_ms}ms
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === "billing" && (
            <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113] space-y-4">
              <h2 className="font-display text-base font-bold">API Subscription &amp; Billing</h2>
              <p className="text-xs text-neutral-500">
                Current Plan: <strong>{dash.subscription.plan_name}</strong> ({dash.subscription.status})
              </p>
              <Link
                href={`/developers/plans?org_id=${encodeURIComponent(dash.organization.id)}`}
                className="inline-flex rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-2.5 text-xs font-bold text-white"
              >
                Upgrade / Manage API Plan →
              </Link>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function DeveloperDashboardPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-500">Loading Developer Portal…</div>}>
      <DeveloperDashboardInner />
    </Suspense>
  );
}
