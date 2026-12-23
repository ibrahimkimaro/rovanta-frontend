"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Wand2,
  XCircle,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useCurrency } from "@/lib/currency";

interface AdminAiConfig {
  enabled: boolean;
  provider: "gemini" | "openai" | "anthropic";
  model: string;
  has_custom_api_key: boolean;
  has_env_gemini_key: boolean;
  price_tzs: number;
  duration_days: number;
  custom_knowledge: string;
}

interface BusinessAiRow {
  id: string;
  name: string;
  slug: string;
  city: string;
  unlocked: boolean;
  price_tzs: number;
  payment_method?: string | null;
  payer_phone?: string | null;
  payment_reference?: string | null;
  unlocked_at?: string | null;
  expires_at?: string | null;
  generations_count: number;
  last_prompt?: string | null;
}

const PROVIDER_DEFAULTS: Record<"gemini" | "openai" | "anthropic", { label: string; model: string }> = {
  gemini: { label: "Google Gemini AI", model: "gemini-2.5-flash" },
  openai: { label: "OpenAI (ChatGPT)", model: "gpt-4o-mini" },
  anthropic: { label: "Anthropic (Claude)", model: "claude-3-5-sonnet-latest" },
};

export function AdminAiBuilderPanel() {
  const { token } = useAuth();
  const { formatPrice } = useCurrency();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyBizId, setBusyBizId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [enabled, setEnabled] = useState(true);
  const [provider, setProvider] = useState<"gemini" | "openai" | "anthropic">("gemini");
  const [model, setModel] = useState("gemini-2.5-flash");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [hasCustomKey, setHasCustomKey] = useState(false);
  const [hasEnvGemini, setHasEnvGemini] = useState(false);
  const [priceTzs, setPriceTzs] = useState(70000);
  const [durationDays, setDurationDays] = useState(7);
  const [customKnowledge, setCustomKnowledge] = useState("");
  const [businesses, setBusinesses] = useState<BusinessAiRow[]>([]);

  const notify = (msg: string) => {
    setToast(msg);
    setError(null);
    setTimeout(() => setToast(null), 4000);
  };

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch<{ config: AdminAiConfig; businesses: BusinessAiRow[] }>(
        "/api/businesses/admin/ai-builder",
        {},
        token
      );
      setEnabled(Boolean(res.config.enabled));
      setProvider(res.config.provider || "gemini");
      setModel(res.config.model || "gemini-2.5-flash");
      setHasCustomKey(Boolean(res.config.has_custom_api_key));
      setHasEnvGemini(Boolean(res.config.has_env_gemini_key));
      setPriceTzs(Number(res.config.price_tzs ?? 70000));
      setDurationDays(Number(res.config.duration_days ?? 7));
      setCustomKnowledge(res.config.custom_knowledge || "");
      setBusinesses(res.businesses || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load AI Website Builder settings");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch<{ config: AdminAiConfig }>(
        "/api/businesses/admin/ai-builder/config",
        {
          method: "PATCH",
          body: JSON.stringify({
            enabled,
            provider,
            model: model.trim(),
            api_key: apiKeyInput.trim() || undefined,
            price_tzs: Number(priceTzs),
            duration_days: Number(durationDays),
            custom_knowledge: customKnowledge,
          }),
        },
        token
      );
      setApiKeyInput("");
      setHasCustomKey(Boolean(res.config.has_custom_api_key));
      notify(`Saved AI Website Builder config (${provider.toUpperCase()} · ${model})`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save configuration");
    } finally {
      setSaving(false);
    }
  };

  const handleBizAction = async (businessId: string, action: "grant" | "extend_7d" | "revoke") => {
    if (!token) return;
    setBusyBizId(businessId);
    setError(null);
    try {
      await apiFetch(
        `/api/businesses/admin/ai-builder/businesses/${businessId}/subscription`,
        {
          method: "POST",
          body: JSON.stringify({ action, duration_days: durationDays }),
        },
        token
      );
      await loadData();
      notify(`Updated business AI Website Builder license (${action}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusyBizId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-xs text-neutral-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading AI Website Builder Control…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {toast && (
        <div className="rounded-2xl bg-[#0A0A0A] px-4 py-3 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Global Provider, Pricing & Knowledge Form */}
      <form
        onSubmit={handleSaveConfig}
        className="rv-surface space-y-5 rounded-3xl border p-6 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
              <Wand2 className="h-3.5 w-3.5" /> Multi-Agent AI Website Engine
            </p>
            <h2 className="mt-1 font-display text-lg font-bold">
              Provider Control (Gemini · ChatGPT · Claude), Pricing &amp; Knowledge
            </h2>
          </div>
          <label className="inline-flex items-center gap-2 rounded-full border border-neutral-200 px-3.5 py-1.5 text-xs font-semibold cursor-pointer dark:border-zinc-700">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#0A0A0A]"
            />
            {enabled ? "AI Builder Active" : "Paused Globally"}
          </label>
        </div>

        {/* Provider Selector */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {(["gemini", "openai", "anthropic"] as const).map((p) => {
            const active = provider === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setProvider(p);
                  setModel(PROVIDER_DEFAULTS[p].model);
                }}
                className={`rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                  active
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900"
                }`}
              >
                <p className="text-xs font-bold">{PROVIDER_DEFAULTS[p].label}</p>
                <p className="mt-0.5 font-mono text-[10px] opacity-75">{PROVIDER_DEFAULTS[p].model}</p>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-xs font-medium text-neutral-500">
            Active Model ID
            <input
              value={model}
              onChange={(e) => setModel(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 font-mono text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>
          <label className="text-xs font-medium text-neutral-500">
            Provider API Key (Write-Only)
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                hasCustomKey
                  ? "Custom key saved (leave blank to keep)"
                  : hasEnvGemini && provider === "gemini"
                  ? "Using server GEMINI_API_KEY"
                  : "Paste provider API key..."
              }
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 font-mono text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>
          <label className="text-xs font-medium text-neutral-500">
            Subscription Price (TZS / 1 Website)
            <input
              type="number"
              min={0}
              value={priceTzs}
              onChange={(e) => setPriceTzs(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>
          <label className="text-xs font-medium text-neutral-500">
            Plan Duration (Days)
            <input
              type="number"
              min={1}
              max={365}
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>
        </div>

        <label className="block text-xs font-medium text-neutral-500">
          AI Website Builder Knowledge &amp; Design Rules (Injected into Gemini / ChatGPT / Claude System Prompt)
          <textarea
            rows={4}
            value={customKnowledge}
            onChange={(e) => setCustomKnowledge(e.target.value)}
            className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-neutral-500">
            <KeyRound className="h-3.5 w-3.5 text-emerald-500" />
            {hasCustomKey
              ? "Custom provider key active"
              : hasEnvGemini && provider === "gemini"
              ? "Connected to server GEMINI_API_KEY"
              : "Add an API key above for live LLM generation"}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Save AI Builder Control
          </button>
        </div>
      </form>

      {/* Per-Business AI Website Subscriptions Table */}
      <div className="rv-surface rounded-3xl border p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold">
              Business AI Website Subscriptions ({businesses.length})
            </h3>
            <p className="text-xs text-neutral-500">
              Grant, extend (+7 days), or revoke single-website AI Builder licenses per business.
            </p>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>

        <div className="divide-y divide-neutral-100 dark:divide-zinc-800">
          {businesses.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-sm font-bold">{b.name}</p>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      b.unlocked
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-neutral-100 text-neutral-500 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {b.unlocked ? "ACTIVE PLAN" : "LOCKED"}
                  </span>
                  <Link
                    href={`/b/${b.slug}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 font-mono text-[11px] text-blue-600 hover:underline dark:text-blue-400"
                  >
                    /b/{b.slug} <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
                <p className="mt-0.5 text-xs text-neutral-500">
                  {b.city} · {b.generations_count} AI draft(s)
                  {b.payment_method ? ` · ${b.payment_method} (${formatPrice(b.price_tzs)})` : ""}
                  {b.expires_at ? ` · Expires ${b.expires_at.slice(0, 10)}` : ""}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {!b.unlocked ? (
                  <button
                    type="button"
                    disabled={busyBizId === b.id}
                    onClick={() => handleBizAction(b.id, "grant")}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 cursor-pointer"
                  >
                    <Sparkles className="h-3 w-3" /> Grant {durationDays}d
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={busyBizId === b.id}
                      onClick={() => handleBizAction(b.id, "extend_7d")}
                      className="inline-flex items-center gap-1 rounded-full border border-neutral-300 px-3 py-1.5 text-[11px] font-semibold dark:border-zinc-700 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> +7 Days
                    </button>
                    <button
                      type="button"
                      disabled={busyBizId === b.id}
                      onClick={() => handleBizAction(b.id, "revoke")}
                      className="inline-flex items-center gap-1 rounded-full border border-red-200 px-3 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40 cursor-pointer"
                    >
                      <XCircle className="h-3 w-3" /> Revoke
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
          {businesses.length === 0 && (
            <p className="py-8 text-center text-xs text-neutral-500">No businesses registered yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
