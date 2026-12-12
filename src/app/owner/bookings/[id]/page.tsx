"use client";

import React from "react";
import { useParams } from "next/navigation";
import { BookingDetailView } from "@/components/bookings/BookingDetailView";

export default function OwnerBookingDetailPage() {
  const params = useParams();
  const id = String(params?.id || "");
  return <BookingDetailView bookingId={id} portalRole="owner" />;
}
