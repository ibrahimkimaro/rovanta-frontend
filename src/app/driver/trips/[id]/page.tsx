"use client";

import React from "react";
import { useParams } from "next/navigation";
import { DriverTripDetailView } from "@/components/drivers/DriverTripDetailView";

export default function DriverActiveTripDetailPage() {
  const params = useParams<{ id: string }>();
  return <DriverTripDetailView bookingId={params?.id || ""} portalRole="driver" />;
}
