"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Code2, Loader2, Plus } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";

export default function DeveloperRegisterPage() {
  const router = useRouter();
  const { user, token, loading: authLoading } = useAuth();
  const [name, setName] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [useCase, setUseCase] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && (!user || !token)) {
      router.replace("/developers/auth?next=/developers/register");
    }
  }, [authLoading, user, token, router]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || name.trim().length < 2) return;
    setSubmitting(true);
    setError(null);
    try {
      const org = await apiFetch<{ id: string }>(
        "/api/developers/organizations",
        {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            website_url: websiteUrl.trim() || undefined,
            contact_email: user?.email,
            use_case: useCase.trim() || undefined,
          }),
        },
        token
      );
      router.replace(`/developers/dashboard?org_id=${encodeURIComponent(org.id)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create developer organization");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] py-12 text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-xl px-4 space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/services">
            <BrandLogo size="sm" badge="Developers" />
          </Link>
          <Link href="/developers" className="text-xs font-semibold text-neutral-500">
            ← API Docs
          </Link>
        </div>

        <form
          onSubmit={handleCreate}
          className="relative overflow-hidden rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111113] sm:p-8 space-y-4"
        >
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#E84D25] via-[#D97706] to-[#F59E0B]" />
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#E84D25] via-[#F26419] to-[#F59E0B] text-white">
              <Code2 className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-xl font-bold">Create Developer Organization</h1>
              <p className="text-xs text-neutral-500">
                Includes an instant free Sandbox environment. Production keys require an API plan.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <label className="block text-xs font-medium text-neutral-500">
            Organization / App Team Name *
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Serengeti Travel Tech"
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>

          <label className="block text-xs font-medium text-neutral-500">
            Website / App URL (Optional)
            <input
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              placeholder="https://yourapp.co.tz"
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>

          <label className="block text-xs font-medium text-neutral-500">
            Integration Use Case
            <textarea
              rows={3}
              value={useCase}
              onChange={(e) => setUseCase(e.target.value)}
              placeholder="e.g. Hotel concierge booking widget + live vehicle availability API"
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] py-3 text-xs font-bold text-white shadow-md hover:brightness-110 disabled:opacity-50 cursor-pointer"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            <span>Create Organization &amp; Open Sandbox</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
