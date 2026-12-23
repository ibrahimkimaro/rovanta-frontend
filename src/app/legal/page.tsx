"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Scale, ShieldCheck, ShieldAlert } from "lucide-react";

type LegalSection = "terms" | "privacy" | "refunds" | "insurance";

const TABS: Array<{ id: LegalSection; label: string; icon: typeof FileText }> = [
  { id: "terms", label: "Terms of Service", icon: FileText },
  { id: "privacy", label: "Privacy (PDPA 2022)", icon: ShieldCheck },
  { id: "refunds", label: "Refunds & Disputes", icon: Scale },
  { id: "insurance", label: "Insurance & Safety", icon: ShieldAlert },
];

export default function LegalPage() {
  const [active, setActive] = useState<LegalSection>("terms");

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to MyRydeLink
        </Link>

        <header className="mt-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500 dark:text-zinc-400">
            Trust, Governance &amp; Compliance
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight">
            MyRydeLink Legal &amp; Protection Policies
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-zinc-400">
            Clear rules governing vehicle rentals, Professional Driver hiring, direct Mobile Money / Cash payments, and personal data protection in Tanzania.
          </p>
        </header>

        {/* Policy Tabs */}
        <div className="mt-6 flex flex-wrap gap-2">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActive(id)}
              className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                active
                  ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border border-neutral-200 bg-white text-neutral-600 hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Policy Body */}
        <article className="mt-6 space-y-5 rounded-3xl border border-neutral-200 bg-white p-6 text-sm leading-relaxed text-neutral-700 shadow-sm dark:border-zinc-800 dark:bg-[#111113] dark:text-zinc-300 sm:p-8">
          {active === "terms" && (
            <>
              <h2 className="font-display text-xl font-bold text-[#0A0A0A] dark:text-white">
                1. Terms of Service
              </h2>
              <p>
                MyRydeLink operates a vehicle rental and professional driver marketplace in the United Republic of Tanzania. MyRydeLink provides digital discovery, manual identity and licence verification, vehicle-specific digital agreements, handover PIN activation, and verifiable QR payment receipts.
              </p>
              <p>
                <strong>Direct Marketplace Payments:</strong> During the direct-payment phase, renters pay vehicle owners or professional drivers directly via Tanzanian Mobile Money (M-Pesa, Airtel Money, Mixx by Yas, HaloPesa) or Cash. MyRydeLink records, audits, and issues verifiable digital receipts once the receiving owner or driver confirms receipt of funds. MyRydeLink does not hold customer funds directly.
              </p>
              <p>
                <strong>Rental Activation:</strong> A rental countdown only starts after: (1) owner acceptance, (2) renter acceptance of vehicle-specific terms, (3) digital signing by both parties, (4) owner payment confirmation, and (5) physical handover confirmation via the 6-digit Handover PIN.
              </p>
              <p>
                <strong>Account Verification:</strong> Uploading a document does not auto-verify an account. Owners and Professional Drivers must complete manual compliance review before receiving unrestricted marketplace access.
              </p>
            </>
          )}

          {active === "privacy" && (
            <>
              <h2 className="font-display text-xl font-bold text-[#0A0A0A] dark:text-white">
                2. Privacy Policy — Tanzania Personal Data Protection Act (2022)
              </h2>
              <p>
                MyRydeLink processes personal data in strict alignment with the <strong>Personal Data Protection Act, 2022</strong> and guidance from the Tanzania Personal Data Protection Commission (PDPC:{" "}
                <a
                  href="https://pdpc.go.tz/data-subject-rights/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline"
                >
                  pdpc.go.tz/data-subject-rights
                </a>
                ).
              </p>
              <ul className="list-disc space-y-2 pl-5">
                <li>
                  <strong>Encrypted Private Vault:</strong> Uploaded NIDA cards, Driving Licences, Insurance certificates, and LATRA permits are encrypted at rest and stored in private storage — never in public buckets or public APIs.
                </li>
                <li>
                  <strong>Data Minimization &amp; Retention:</strong> Raw verification document images are temporary compliance evidence and are automatically scheduled for secure deletion after the configured retention period, preserving only the minimal verification outcome.
                </li>
                <li>
                  <strong>Your Rights:</strong> You may preview your submitted documents, export your account data, or submit a document deletion request anytime from <strong>Settings → Account → Verification &amp; KYC</strong>.
                </li>
                <li>
                  <strong>Consent-Based GPS:</strong> Live GPS location tracking for Professional Drivers is active strictly during authorized, active trips and is never recorded off-duty.
                </li>
              </ul>
            </>
          )}

          {active === "refunds" && (
            <>
              <h2 className="font-display text-xl font-bold text-[#0A0A0A] dark:text-white">
                3. Cancellation, Refund &amp; First-Booking Protection Policy
              </h2>
              <p>
                <strong>First-Booking Protection:</strong> If a verified owner cancels your confirmed booking unexpectedly before pickup, MyRydeLink&apos;s support team will actively assist in matching you with a comparable verified vehicle at no additional platform fee, or support your direct refund resolution using the signed digital agreement and QR receipt audit trail.
              </p>
              <p>
                <strong>Renter Cancellations:</strong> Each vehicle listing clearly displays its cancellation terms before booking (standard policy: free cancellation up to 24 hours before pickup).
              </p>
              <p>
                <strong>Disputes &amp; Evidence:</strong> In the event of a payment or vehicle-condition disagreement, both parties may open a dispute inside their trip page. MyRydeLink Compliance reviews the immutable SHA-256 signed agreement, timestamped handover/return inspection photos, and payment confirmation records to mediate a fair resolution.
              </p>
            </>
          )}

          {active === "insurance" && (
            <>
              <h2 className="font-display text-xl font-bold text-[#0A0A0A] dark:text-white">
                4. Vehicle Insurance, LATRA &amp; Safety Policy
              </h2>
              <p>
                <strong>Commercial Cover Requirement:</strong> All vehicles listed for hire on MyRydeLink are expected to hold valid Tanzania commercial hire-and-reward motor insurance and applicable LATRA operating permits. Listings with expired compliance documents are automatically paused until renewed documents are verified.
              </p>
              <p>
                <strong>Hire a Professional Driver:</strong> When hiring a Professional Driver to operate your own vehicle, you remain the owner of the insured vehicle while MyRydeLink verifies the driver&apos;s identity, licence categories, and driving record. Both parties must complete the before-and-after digital vehicle inspection checklist (fuel, odometer, keys, and photos) before trip start and at delivery.
              </p>
              <p>
                <strong>Contact Compliance &amp; Safety:</strong> Email{" "}
                <a href="mailto:support@myrydelink.com" className="font-semibold underline">
                  support@myrydelink.com
                </a>{" "}
                or WhatsApp{" "}
                <a
                  href="https://wa.me/255628726374"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline"
                >
                  +255 628 726 374
                </a>
                .
              </p>
            </>
          )}
        </article>
      </div>
    </div>
  );
}
