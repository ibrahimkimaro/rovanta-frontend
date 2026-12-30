"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Code2, Copy, KeyRound, Loader2, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { apiFetch, BusinessProfile } from "@/lib/api";
import { useAuth } from "@/lib/auth";

interface ApiKeyItem {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  is_active: boolean;
  last_used_at?: string | null;
  created_at?: string | null;
}

interface BusinessApiKeysTabProps {
  business: BusinessProfile;
  onNotify: (msg: string) => void;
}

export function BusinessApiKeysTab({ business, onNotify }: BusinessApiKeysTabProps) {
  const { token } = useAuth();
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [keyName, setKeyName] = useState("");
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadKeys = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiFetch<{ keys: ApiKeyItem[] }>(`/api/businesses/${business.id}/api-keys`, {}, token);
      setKeys(res.keys || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load API keys");
    } finally {
      setLoading(false);
    }
  }, [token, business.id]);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || keyName.trim().length < 2) return;
    setCreating(true);
    setError(null);
    try {
      const res = await apiFetch<{
        id: string;
        name: string;
        key_prefix: string;
        secret_key: string;
        scopes: string[];
      }>(
        `/api/businesses/${business.id}/api-keys`,
        {
          method: "POST",
          body: JSON.stringify({
            name: keyName.trim(),
            scopes: ["vehicles:read", "availability:read", "bookings:write"],
          }),
        },
        token
      );
      setNewSecret(res.secret_key);
      setKeyName("");
      await loadKeys();
      onNotify(`API key "${res.name}" generated — copy it now!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate API key");
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (keyId: string) => {
    if (!token) return;
    try {
      await apiFetch(`/api/businesses/${business.id}/api-keys/${keyId}`, { method: "DELETE" }, token);
      setKeys((prev) => prev.filter((k) => k.id !== keyId));
      onNotify("API key revoked immediately");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke key");
    }
  };

  return (
    <div className="space-y-4">
      <div className="rv-surface flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 shadow-xs">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold">
            <KeyRound className="h-4 w-4 text-[#D97706]" /> Scoped Business Partner API Keys
          </p>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            Keys are SHA-256 hashed at rest and strictly isolated to <strong>{business.name}</strong>.
          </p>
        </div>
        <Link
          href="/developers"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold dark:border-zinc-700"
        >
          <Code2 className="h-3.5 w-3.5" /> Open API Docs →
        </Link>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {newSecret && (
        <div className="rounded-2xl border border-amber-400/70 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200 space-y-2">
          <p className="flex items-center gap-1.5 font-bold">
            <ShieldAlert className="h-4 w-4" /> Save This Secret Key Now — It Will Not Be Shown Again
          </p>
          <div className="flex items-center gap-2 rounded-xl bg-white p-2.5 font-mono text-xs text-[#0A0A0A] dark:bg-zinc-950 dark:text-emerald-300">
            <span className="flex-1 truncate">{newSecret}</span>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(newSecret).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="inline-flex items-center gap-1 rounded-lg bg-[#0A0A0A] px-2.5 py-1 text-[10px] font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rv-surface flex flex-col gap-2.5 rounded-2xl border p-4 sm:flex-row sm:items-center"
      >
        <input
          value={keyName}
          onChange={(e) => setKeyName(e.target.value)}
          required
          placeholder="Key label (e.g., Hotel Website Production Key)"
          className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
        />
        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
        >
          {creating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          Generate API Key
        </button>
      </form>

      <div className="rv-surface divide-y divide-neutral-100 rounded-2xl border shadow-xs dark:divide-zinc-800">
        {loading ? (
          <div className="p-6 text-center text-xs text-neutral-400">Loading API keys…</div>
        ) : keys.length === 0 ? (
          <div className="p-8 text-center text-xs text-neutral-500">
            No API keys created yet. Generate one above to integrate your website, hotel portal, or ERP.
          </div>
        ) : (
          keys.map((k) => (
            <div key={k.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <p className="text-sm font-bold">{k.name}</p>
                <p className="font-mono text-xs text-neutral-500">{k.key_prefix}••••••••••••</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {k.scopes.map((sc) => (
                    <span
                      key={sc}
                      className="rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-[10px] text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300"
                    >
                      {sc}
                    </span>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleRevoke(k.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" /> Revoke
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
