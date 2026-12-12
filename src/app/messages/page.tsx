"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "@/lib/auth";

function MessagesRouterInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const topic = searchParams.get("c");
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/auth");
      return;
    }
    const base = user.account_type === "business" ? "/owner" : "/renter";
    const query = topic ? `?tab=messages&c=${encodeURIComponent(topic)}` : "?tab=messages";
    router.replace(`${base}${query}`);
  }, [user, loading, topic, router]);

  return (
    <div className="flex min-h-screen items-center justify-center text-xs text-neutral-400">
      Opening workspace messages…
    </div>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-xs text-neutral-400">Loading…</div>}>
      <MessagesRouterInner />
    </Suspense>
  );
}
