"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";

export default function BookingsRedirectPage() {
  const router = useRouter();
  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/auth");
    } else if (user.account_type === "business") {
      router.replace("/owner?tab=bookings");
    } else {
      router.replace("/renter?tab=bookings");
    }
  }, [user, loading, router]);

  return null;
}
