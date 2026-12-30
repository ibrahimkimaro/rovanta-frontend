"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { getApiUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

export function LayoutShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { token } = useAuth();
  const lastTrackedRef = useRef<string>("");

  // Privacy-preserving visitor analytics beacon (feeds Admin Visited Users vs Signups graphs)
  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const key = `${pathname}:${Boolean(token)}`;
    if (lastTrackedRef.current === key) return;
    lastTrackedRef.current = key;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;
    fetch(`${getApiUrl()}/api/governance/visit`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        path: pathname,
        referrer: typeof document !== "undefined" ? document.referrer || undefined : undefined,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [pathname, token]);

  const isStandalone =
    pathname === "/auth" ||
    pathname.startsWith("/auth/") ||
    pathname === "/owner" ||
    pathname.startsWith("/owner/") ||
    pathname === "/business" ||
    pathname.startsWith("/business/") ||
    pathname === "/developers/auth" ||
    pathname.startsWith("/developers/auth/") ||
    pathname === "/developers/dashboard" ||
    pathname.startsWith("/developers/dashboard/") ||
    pathname === "/renter" ||
    pathname.startsWith("/renter/") ||
    pathname === "/driver" ||
    pathname.startsWith("/driver/") ||
    pathname === "/support" ||
    pathname.startsWith("/support/") ||
    pathname === "/messages" ||
    pathname.startsWith("/messages/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/b/");

  if (isStandalone) {
    return <div className="min-h-screen bg-white text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">{children}</div>;
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
