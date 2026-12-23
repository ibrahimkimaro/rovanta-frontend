"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarX2,
  FileWarning,
  Phone,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function ProtectionPage() {
  const { lang } = useI18n();
  const sw = lang === "sw";

  const scenarios = [
    {
      icon: Wrench,
      title: sw ? "1. Gari Likiharibika Safarini (Breakdown)" : "1. Vehicle Breakdown During a Trip",
      timeline: sw ? "Muda: Dakika 0–15 taarifa · Saa 1–4 msaada au mbadala" : "Timeline: 0–15 min report · 1–4 hrs roadside aid or replacement",
      whoDoesWhat: sw
        ? [
            "Mteja: Simamisha gari sehemu salama, tuma eneo lako kwenye mazungumzo ya MyRydeLink na mpigie mmiliki.",
            "Mmiliki: Anatuma fundi/msaidizi wa barabarani au gari mbadala haraka iwezekanavyo.",
            "MyRydeLink: Hurekodi muda uliopotea ili kurekebisha hesabu ya siku za kukodisha kwa haki.",
          ]
        : [
            "Renter: Pull over safely, share your location in MyRydeLink in-app chat, and call the owner immediately.",
            "Owner: Dispatches roadside assistance or arranges a comparable replacement vehicle.",
            "MyRydeLink Support: Logs downtime and helps mediate a fair pro-rata day adjustment if the trip is interrupted.",
          ],
    },
    {
      icon: AlertTriangle,
      title: sw ? "2. Ajali au Uharibifu Barabarani" : "2. Road Accident or Vehicle Damage",
      timeline: sw ? "Muda: Mara moja usalama · Saa 24 ripoti ya Polisi (PF3) & Bima" : "Timeline: Immediate safety · Within 24 hrs Police report & insurer notice",
      whoDoesWhat: sw
        ? [
            "Mteja / Dereva: Hakikisha usalama wa abiria kwanza, piga simu Polisi wa Usalama Barabarani, piga picha za tukio na mjulishe mmiliki ndani ya saa 1.",
            "Mmiliki: Anawasilisha madai ya bima ya biashara akitumia mkataba uliosainiwa na picha za ukaguzi wa kabla na baada.",
            "MyRydeLink: Hutoa nakala rasmi ya mkataba wa kidijitali (SHA-256) na picha za ukaguzi wenye tarehe na saa kusaidia utatuzi wa haki.",
          ]
        : [
            "Renter / Pro Driver: Prioritize passenger safety, notify Tanzania Traffic Police for an official report, capture photos, and alert the owner within 1 hour.",
            "Owner: Initiates the commercial insurance claim using the signed digital agreement and before/after inspection photos.",
            "MyRydeLink Compliance: Provides timestamped SHA-256 agreement records and handover inspection evidence to prevent unfair blame.",
          ],
    },
    {
      icon: CalendarX2,
      title: sw ? "3. Mmiliki Akighairi Oda Iliyothibitishwa" : "3. Owner Cancels a Confirmed Booking",
      timeline: sw ? "Muda: Ndani ya saa 2 mbadala · Saa 24–48 utatuzi wa marejesho" : "Timeline: Within 2 hrs replacement search · 24–48 hrs refund mediation",
      whoDoesWhat: sw
        ? [
            "Mteja: Bofya 'Ripoti Tatizo' kwenye ukurasa wa safari au tuma ujumbe WhatsApp +255 628 726 374.",
            "MyRydeLink (Ulinzi wa Oda ya Kwanza): Tunakutafutia gari lingine lililothibitishwa bila ada ya ziada ya jukwaa, au tunasimamia uthibitisho wa marejesho yako ya moja kwa moja.",
            "Mmiliki: Kughairi bila sababu ya msingi hurekodiwa kwenye historia ya uaminifu ya mmiliki.",
          ]
        : [
            "Renter: Report the cancellation from your trip page or contact MyRydeLink Support on WhatsApp (+255 628 726 374).",
            "MyRydeLink (First-Booking Protection): We actively help match you with a comparable verified vehicle at no extra platform fee, or mediate your direct refund using the confirmed QR receipt.",
            "Owner: Unjustified cancellations affect owner reliability metrics and may trigger account review.",
          ],
    },
    {
      icon: FileWarning,
      title: sw ? "4. Faini ya Trafiki (Police e-Fine) Baada ya Kurudisha Gari" : "4. Late Police e-Fine Arriving After Return",
      timeline: sw ? "Muda: Dirisha la siku 14 baada ya kurudisha gari" : "Timeline: 14-day post-return reconciliation window",
      whoDoesWhat: sw
        ? [
            "Mmiliki: Anawasilisha uthibitisho rasmi wa faini ya Polisi (TMS) yenye tarehe na saa ya kosa ndani ya siku 14.",
            "MyRydeLink: Inalinganisha tarehe/saa ya faini na muda halisi wa safari uliofungwa na PIN ya tarakimu 6 kwenye seva.",
            "Mteja: Hulipa tu faini iliyothibitishwa kutokea ndani ya muda wake halisi wa kuendesha gari.",
          ]
        : [
            "Owner: Uploads the official Tanzania Police e-Fine ticket showing the exact violation date and timestamp within 14 days of return.",
            "MyRydeLink: Cross-checks the ticket timestamp against the server-locked 6-digit PIN rental window.",
            "Renter: Only responsible for verified tickets proven to have occurred during their active rental window.",
          ],
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {sw ? "Rudi MyRydeLink" : "Back to MyRydeLink"}
        </Link>

        <header className="mt-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
            <ShieldCheck className="h-3.5 w-3.5" />
            {sw ? "Ulinzi wa Safari na Utatuzi wa Matatizo" : "Trip Safety & Incident Playbook"}
          </span>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight">
            {sw ? "Je, Jambo Likienda Kombo?" : "What if something goes wrong?"}
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-zinc-400">
            {sw
              ? "Haya ndiyo majukumu wazi na muda wa utatuzi kwa kila hali — ili mteja, mmiliki na dereva wajue nini kinafanyika kabla ya kuanza safari."
              : "Clear responsibilities and timelines for every real-world scenario — so renters, owners, and professional drivers know exactly what happens before booking."}
          </p>
        </header>

        <div className="mt-8 space-y-5">
          {scenarios.map((sc) => {
            const Icon = sc.icon;
            return (
              <section
                key={sc.title}
                className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111113]"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <h2 className="font-display text-lg font-bold">{sc.title}</h2>
                  </div>
                  <span className="rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-semibold text-neutral-700 dark:bg-zinc-900 dark:text-zinc-300">
                    {sc.timeline}
                  </span>
                </div>
                <ul className="mt-4 space-y-2.5 text-sm leading-relaxed text-neutral-700 dark:text-zinc-300">
                  {sc.whoDoesWhat.map((line, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A0A0A] dark:bg-white" />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>

        {/* Direct Support Footer Box */}
        <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#0A0A0A] bg-[#0A0A0A] p-6 text-white dark:border-zinc-700 dark:bg-[#111113]">
          <div>
            <p className="font-display text-base font-bold">
              {sw ? "Unahitaji msaada wa haraka?" : "Need immediate trip support?"}
            </p>
            <p className="mt-0.5 text-xs text-zinc-300">
              {sw
                ? "Timu ya MyRydeLink inapatikana 07:00 – 21:00 EAT (Dar es Salaam & Arusha)."
                : "MyRydeLink Support Hours: 07:00 – 21:00 EAT (Dar es Salaam & Arusha offices)."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://wa.me/255628726374"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#0A0A0A] hover:opacity-90"
            >
              <Phone className="h-3.5 w-3.5" /> WhatsApp +255 628 726 374
            </a>
            <Link
              href="/legal"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
            >
              {sw ? "Sheria na Sera" : "Full Legal Policies"}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
