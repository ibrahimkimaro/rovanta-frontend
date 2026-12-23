"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Mail, MapPin, Phone, Send } from "lucide-react";
import { useI18n } from "@/lib/i18n";

export default function ContactPage() {
  const { lang } = useI18n();
  const sw = lang === "sw";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [topic, setTopic] = useState("booking");
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSent(true);
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> {sw ? "Rudi MyRydeLink" : "Back to MyRydeLink"}
        </Link>

        <header className="mt-6 max-w-2xl">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-neutral-500 dark:text-zinc-400">
            {sw ? "Wasiliana Nasi" : "Contact MyRydeLink Tanzania"}
          </p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
            {sw ? "Zungumza na timu ya MyRydeLink moja kwa moja" : "Talk directly with the MyRydeLink team"}
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-zinc-400">
            {sw
              ? "Tuko tayari kukusaidia kuhusu ukodishaji wa magari, kusajili meli yako, kuajiri dereva mtaalamu, au huduma za mashirika (LPO)."
              : "Reach our Dar es Salaam or Arusha offices for vehicle bookings, owner onboarding, Professional Driver hiring, or corporate LPO accounts."}
          </p>
        </header>

        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Office & Support Info */}
          <div className="space-y-4 lg:col-span-5">
            {[
              {
                icon: MapPin,
                title: "Dar es Salaam HQ",
                sub: "Masaki / Haile Selassie Rd, Dar es Salaam, Tanzania",
                href: undefined,
              },
              {
                icon: MapPin,
                title: "Arusha Safari Hub",
                sub: "Clock Tower / Sokoine Rd, Arusha, Tanzania",
                href: undefined,
              },
              {
                icon: Phone,
                title: "+255 628 726 374 · WhatsApp & Voice",
                sub: sw ? "Bofya kuwasiliana nasi WhatsApp" : "Tap to chat on WhatsApp or call directly",
                href: "https://wa.me/255628726374",
              },
              {
                icon: Mail,
                title: "support@myrydelink.com",
                sub: sw ? "Barua pepe rasmi ya huduma na uthibitisho" : "Official support, compliance & corporate inquiries",
                href: "mailto:support@myrydelink.com",
              },
              {
                icon: Clock,
                title: "07:00 – 21:00 EAT",
                sub: sw ? "Jumatatu hadi Jumapili (Saa za Afrika Mashariki)" : "Monday to Sunday (East Africa Time)",
                href: undefined,
              },
            ].map((item, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3.5 rounded-2xl border border-neutral-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-[#111113]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                  <item.icon className="h-4 w-4" />
                </span>
                <div>
                  {item.href ? (
                    <a
                      href={item.href}
                      target={item.href.startsWith("http") ? "_blank" : undefined}
                      rel={item.href.startsWith("http") ? "noopener noreferrer" : undefined}
                      className="text-sm font-bold hover:underline"
                    >
                      {item.title}
                    </a>
                  ) : (
                    <p className="text-sm font-bold">{item.title}</p>
                  )}
                  <p className="mt-0.5 text-xs text-neutral-500 dark:text-zinc-400">{item.sub}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Direct Inquiry Form */}
          <div className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#111113] lg:col-span-7 sm:p-8">
            {sent ? (
              <div className="py-12 text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <CheckCircle2 className="h-6 w-6" />
                </span>
                <h2 className="mt-4 font-display text-xl font-bold">
                  {sw ? "Ujumbe Wako Umepokelewa!" : "Inquiry Received!"}
                </h2>
                <p className="mx-auto mt-2 max-w-sm text-xs text-neutral-600 dark:text-zinc-400">
                  {sw
                    ? "Timu yetu ya Dar es Salaam au Arusha itakujibu ndani ya saa za kazi (07:00–21:00 EAT)."
                    : "Our Dar es Salaam / Arusha support team will reply during support hours (07:00–21:00 EAT)."}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSent(false);
                    setName("");
                    setEmail("");
                    setMessage("");
                  }}
                  className="mt-5 rounded-full border border-neutral-300 px-5 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 cursor-pointer"
                >
                  {sw ? "Tuma Ujumbe Mwingine" : "Send Another Message"}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <h2 className="font-display text-lg font-bold">
                  {sw ? "Tuma Ujumbe Moja kwa Moja" : "Send a Direct Message"}
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold">
                    {sw ? "Jina Kamili *" : "Full Name *"}
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Amina Juma"
                      className="mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                    />
                  </label>
                  <label className="block text-xs font-semibold">
                    {sw ? "Barua Pepe *" : "Email Address *"}
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.co.tz"
                      className="mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                    />
                  </label>
                </div>

                <label className="block text-xs font-semibold">
                  {sw ? "Mada" : "Topic"}
                  <select
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 text-sm outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                  >
                    <option value="booking">Vehicle Booking Support</option>
                    <option value="owner">Onboard My Vehicle / Fleet</option>
                    <option value="driver">Hire a Professional Driver</option>
                    <option value="corporate">Corporate / NGO LPO Account</option>
                    <option value="compliance">Verification &amp; PDPA Compliance</option>
                  </select>
                </label>

                <label className="block text-xs font-semibold">
                  {sw ? "Ujumbe Wako *" : "Message *"}
                  <textarea
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder={sw ? "Tuambie jinsi tunavyoweza kukusaidia..." : "Tell us how our team can help you..."}
                    className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-sm outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                  />
                </label>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0A0A0A] py-3 text-xs font-bold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sw ? "Tuma Ujumbe" : "Send Message"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
