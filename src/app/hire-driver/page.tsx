"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Car, ClipboardCheck, KeyRound, MapPin, ShieldCheck, UserCheck } from "lucide-react";
import { HireDriverWizard } from "@/components/drivers/HireDriverWizard";

export default function HireDriverLandingPage() {
  return (
    <div className="bg-white text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Hero Section */}
      <section className="border-b border-neutral-200 bg-[#09090B] text-white dark:border-zinc-800">
        <div className="mx-auto max-w-full px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em]">
              <UserCheck className="h-3.5 w-3.5 text-emerald-400" />
              MyRydeLink Professional Driver Hiring
            </span>
            <h1 className="font-display text-3xl font-bold leading-tight tracking-[-0.03em] sm:text-5xl">
              Hire a Verified Professional Driver to Drive Your Own Car.
            </h1>
            <p className="text-sm leading-relaxed text-zinc-300 sm:text-base">
              Attending a business meeting, evening event, long highway journey, or simply tired after a long day?
              Book an admin-vetted, licence-verified driver to operate <strong>your own vehicle</strong> with digital
              before/after handover inspection, 6-digit Trip Start OTP, and live GPS tracking.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#book-driver"
                className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#0A0A0A] hover:opacity-90"
              >
                Request a Driver Now <ArrowRight className="h-3.5 w-3.5" />
              </a>
              <Link
                href="/auth?mode=register&role=driver"
                className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-2.5 text-xs font-semibold text-white hover:bg-white/10"
              >
                Register as a Professional Driver
              </Link>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { icon: ShieldCheck, title: "Admin KYC Verified", desc: "NIDA/Passport & valid TZ driving licence checked" },
              { icon: MapPin, title: "Interactive Map & Live GPS", desc: "Pin pickup, stops & destination; track live en route" },
              { icon: ClipboardCheck, title: "Before & After Handover", desc: "Digital scratch, fuel, odometer & keys checklist" },
              { icon: KeyRound, title: "6-Digit OTP Start & Delivery", desc: "Server-verified start & safe recipient handover" },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
                <Icon className="h-5 w-5 text-emerald-400" />
                <p className="mt-2 font-display text-xs font-bold">{title}</p>
                <p className="mt-1 text-[11px] text-zinc-400">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Live Booking Wizard & Map */}
      <section id="book-driver" className="mx-auto max-w-full px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-neutral-400">
              <Car className="h-3.5 w-3.5" /> Your Vehicle · Verified Chauffeur
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">
              Plan Your Route &amp; Choose a Verified Driver
            </h2>
          </div>
        </div>
        <HireDriverWizard />
      </section>
    </div>
  );
}
