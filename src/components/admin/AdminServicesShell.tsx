"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Building2,
  Code2,
  CreditCard,
  ShieldAlert,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";
import { WorkspaceServiceSwitcher } from "@/components/services/WorkspaceServiceSwitcher";

export type AdminServiceTab = "b2b" | "api" | "subscriptions";

export function AdminServicesShell({
  activeTab,
  title,
  subtitle,
  actions,
  children,
}: {
  activeTab: AdminServiceTab;
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace(`/auth?next=/admin/services/${activeTab}`);
    }
  }, [loading, user, router, activeTab]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-sm text-neutral-500 dark:bg-[#09090B]">
        Loading RideFlare Service Management...
      </div>
    );
  }

  if (!user.is_admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] px-4 dark:bg-[#09090B]">
        <div className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#111113]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-[#0A0A0A] dark:bg-zinc-900 dark:text-white">
            <ShieldAlert className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-display text-xl font-semibold">
            Super Admin Access Required
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500 dark:text-zinc-400">
            Your account ({user.email}) does not have Super Admin privileges to manage B2B &amp; API services.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link
              href="/services"
              className="rounded-full bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-2.5 text-xs font-semibold text-white"
            >
              Back to Services
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tabs: Array<{
    id: AdminServiceTab;
    label: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "b2b", label: "B2B Customers", href: "/admin/services/b2b", icon: Building2 },
    { id: "api", label: "API Customers", href: "/admin/services/api", icon: Code2 },
    {
      id: "subscriptions",
      label: "Subscriptions & Invoices",
      href: "/admin/services/subscriptions",
      icon: CreditCard,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-md dark:border-zinc-800 dark:bg-[#09090B]/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link href="/admin" className="flex items-center">
              <BrandLogo size="sm" badge="Service Mgmt" />
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-[11px] font-semibold text-neutral-600 transition hover:border-neutral-400 hover:text-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-white"
            >
              <ArrowLeft className="h-3 w-3" />
              Main Admin
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <WorkspaceServiceSwitcher current="admin" />
          </div>
        </div>

        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 pb-2.5 sm:px-6 lg:px-8">
          {tabs.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeTab;
            return (
              <Link
                key={item.id}
                href={item.href}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-sm shadow-amber-700/20"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Super Admin · Service Management
            </p>
            <h1 className="mt-1 font-display text-2xl font-bold tracking-tight sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">{subtitle}</p>
          </div>
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
        {children}
      </main>
    </div>
  );
}
