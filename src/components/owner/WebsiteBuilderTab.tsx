"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  Monitor,
  Palette,
  Plus,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  UploadCloud,
  Wand2,
} from "lucide-react";
import { apiFetch, BusinessProfile, getApiUrl, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  ALL_B2B_VEHICLE_TYPES,
  B2B_SERVICE_CATALOG,
  type B2BServiceId,
} from "@/lib/b2bServices";

export interface CustomStorefrontButton {
  label: string;
  target: "login" | "register" | "fleet" | "drivers" | "whatsapp" | "custom_url";
  url?: string;
}

export interface WebsiteConfig {
  template: "executive" | "safari" | "fleet";
  primaryColor: string;
  accentColor: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  logoUrl: string;
  aboutText: string;
  termsText: string;
  instagramUrl: string;
  facebookUrl: string;
  tiktokUrl: string;
  showPoweredBy: boolean;
  showMobileAppPromo?: boolean;
  showRouteFinder?: boolean;
  businessServices?: B2BServiceId[];
  featuredVehicleTypes?: string[];
  announcementText?: string;
  showLoginButton?: boolean;
  loginButtonLabel?: string;
  showRegisterButton?: boolean;
  registerButtonLabel?: string;
  showWhatsAppButton?: boolean;
  whatsappButtonLabel?: string;
  heroPrimaryCtaLabel?: string;
  bookButtonLabel?: string;
  customButtons?: CustomStorefrontButton[];
  stats?: Array<{ value: string; label: string }>;
  highlights?: Array<{ title: string; desc: string }>;
  steps?: Array<{ step: string; title: string; desc: string }>;
  faqs?: Array<{ q: string; a: string }>;
  draft?: Partial<WebsiteConfig> | null;
  aiBuilder?: {
    unlocked?: boolean;
    price_tzs?: number;
    plan_duration_days?: number;
    expires_at?: string;
    scope?: string;
    payment_method?: string;
    payment_reference?: string;
    generations_count?: number;
    last_prompt?: string;
    has_unpublished_draft?: boolean;
  };
}

const TEMPLATES = [
  {
    id: "executive" as const,
    name: "Executive Minimal",
    desc: "Clean high-contrast luxury layout ideal for corporate fleets & SUVs.",
  },
  {
    id: "safari" as const,
    name: "Safari Explorer",
    desc: "Warm adventure styling built for 4x4 tour operators & overland fleets.",
  },
  {
    id: "fleet" as const,
    name: "Fleet Pro Grid",
    desc: "High-conversion commercial catalog for multi-vehicle & moving companies.",
  },
];

const COLOR_SWATCHES = [
  { label: "RideFlare Signature", primary: "#141618", accent: "#E84D25" },
  { label: "Obsidian", primary: "#0A0A0A", accent: "#2563EB" },
  { label: "RideFlare Gold", primary: "#0A0A0A", accent: "#D97706" },
  { label: "Emerald", primary: "#064E3B", accent: "#10B981" },
  { label: "Safari Amber", primary: "#1C1917", accent: "#D97706" },
  { label: "Royal Indigo", primary: "#1E1B4B", accent: "#6366F1" },
];

interface WebsiteBuilderTabProps {
  business: BusinessProfile;
  onUpdated: (updated: BusinessProfile) => void;
  onNotify: (msg: string) => void;
}

export function WebsiteBuilderTab({ business, onUpdated, onNotify }: WebsiteBuilderTabProps) {
  const { token } = useAuth();
  const raw = (business.website_config || {}) as Partial<WebsiteConfig>;

  const [template, setTemplate] = useState<WebsiteConfig["template"]>(raw.template || "executive");
  const [primaryColor, setPrimaryColor] = useState(raw.primaryColor || "#0A0A0A");
  const [accentColor, setAccentColor] = useState(raw.accentColor || "#D97706");
  const [heroTitle, setHeroTitle] = useState(
    raw.heroTitle || `Book Directly with ${business.name}`
  );
  const [heroSubtitle, setHeroSubtitle] = useState(
    raw.heroSubtitle ||
      `Verified vehicles, transparent pricing, and instant digital agreements in ${business.city}.`
  );
  const [heroImageUrl, setHeroImageUrl] = useState(raw.heroImageUrl || "");
  const [logoUrl, setLogoUrl] = useState(raw.logoUrl || business.logo_url || "");
  const [aboutText, setAboutText] = useState(raw.aboutText || business.description || "");
  const [termsText, setTermsText] = useState(
    raw.termsText || "Valid driving licence and NIDA/Passport required at pickup. Fuel returned at same level."
  );
  const [instagramUrl, setInstagramUrl] = useState(raw.instagramUrl || "");
  const [facebookUrl, setFacebookUrl] = useState(raw.facebookUrl || "");
  const [tiktokUrl, setTiktokUrl] = useState(raw.tiktokUrl || "");
  const [showPoweredBy, setShowPoweredBy] = useState(raw.showPoweredBy !== false);
  const [showMobileAppPromo, setShowMobileAppPromo] = useState(raw.showMobileAppPromo !== false);
  const [showRouteFinder, setShowRouteFinder] = useState(raw.showRouteFinder !== false);
  const [businessServices, setBusinessServices] = useState<B2BServiceId[]>(
    raw.businessServices?.length ? raw.businessServices : ["cars"]
  );
  const [featuredVehicleTypes, setFeaturedVehicleTypes] = useState<string[]>(
    raw.featuredVehicleTypes?.length ? raw.featuredVehicleTypes : ["SUV", "Sedan"]
  );
  const [announcementText, setAnnouncementText] = useState(raw.announcementText || "");
  const [showLoginButton, setShowLoginButton] = useState(raw.showLoginButton !== false);
  const [loginButtonLabel, setLoginButtonLabel] = useState(raw.loginButtonLabel || "Sign In");
  const [showRegisterButton, setShowRegisterButton] = useState(raw.showRegisterButton !== false);
  const [registerButtonLabel, setRegisterButtonLabel] = useState(raw.registerButtonLabel || "Create Account");
  const [showWhatsAppButton, setShowWhatsAppButton] = useState(raw.showWhatsAppButton !== false);
  const [whatsappButtonLabel, setWhatsappButtonLabel] = useState(raw.whatsappButtonLabel || "WhatsApp");
  const [heroPrimaryCtaLabel, setHeroPrimaryCtaLabel] = useState(raw.heroPrimaryCtaLabel || "Browse Available Fleet");
  const [bookButtonLabel, setBookButtonLabel] = useState(raw.bookButtonLabel || "Book Now");
  const [customButtons, setCustomButtons] = useState<CustomStorefrontButton[]>(raw.customButtons || []);
  const [newBtnLabel, setNewBtnLabel] = useState("");
  const [newBtnTarget, setNewBtnTarget] = useState<CustomStorefrontButton["target"]>("login");
  const [newBtnUrl, setNewBtnUrl] = useState("");

  // AI Website Generator (70,000 TZS · 1-Week Single Website Subscription)
  const aiMeta = raw.aiBuilder || {};
  const draftCfg = (raw.draft || null) as Partial<WebsiteConfig> | null;
  const aiUnlocked = Boolean(aiMeta.unlocked);
  const [aiPayProvider, setAiPayProvider] = useState("M-Pesa");
  const [aiPayerPhone, setAiPayerPhone] = useState(business.contact_phone || "");
  const [unlockingAi, setUnlockingAi] = useState(false);
  const [aiPrompt, setAiPrompt] = useState(aiMeta.last_prompt || "");
  const [generatingAi, setGeneratingAi] = useState(false);
  const [generatedSections, setGeneratedSections] = useState<{
    stats?: Array<{ value: string; label: string }>;
    highlights?: Array<{ title: string; desc: string }>;
    steps?: Array<{ step: string; title: string; desc: string }>;
    faqs?: Array<{ q: string; a: string }>;
  }>({
    stats: (draftCfg?.stats || raw.stats) || [],
    highlights: (draftCfg?.highlights || raw.highlights) || [],
    steps: (draftCfg?.steps || raw.steps) || [],
    faqs: (draftCfg?.faqs || raw.faqs) || [],
  });
  const [hasUnpublishedDraft, setHasUnpublishedDraft] = useState(Boolean(aiMeta.has_unpublished_draft && draftCfg));

  const [saving, setSaving] = useState(false);
  const [companyNameInput, setCompanyNameInput] = useState(business.name || "");
  const [companySlugInput, setCompanySlugInput] = useState(
    (business.slug || "").replace(/-[23456789abcdefghjkmnpqrstuvwxyz]{6,8}$/, "")
  );
  const [updatingSlug, setUpdatingSlug] = useState(false);
  const [uploadingField, setUploadingField] = useState<"logo" | "hero" | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewViewport, setPreviewViewport] = useState<"desktop" | "mobile">("desktop");

  useEffect(() => {
    const cfg = (business.website_config || {}) as Partial<WebsiteConfig>;
    setTemplate(cfg.template || "executive");
    setPrimaryColor(cfg.primaryColor || "#0A0A0A");
    setAccentColor(cfg.accentColor || "#D97706");
    setHeroTitle(cfg.heroTitle || `Book Directly with ${business.name}`);
    setHeroSubtitle(
      cfg.heroSubtitle ||
        `Verified vehicles, transparent pricing, and instant digital agreements in ${business.city}.`
    );
    setHeroImageUrl(cfg.heroImageUrl || "");
    setLogoUrl(cfg.logoUrl || business.logo_url || "");
    setAboutText(cfg.aboutText || business.description || "");
    setTermsText(
      cfg.termsText || "Valid driving licence and NIDA/Passport required at pickup. Fuel returned at same level."
    );
    setInstagramUrl(cfg.instagramUrl || "");
    setFacebookUrl(cfg.facebookUrl || "");
    setTiktokUrl(cfg.tiktokUrl || "");
    setShowPoweredBy(cfg.showPoweredBy !== false);
    setShowMobileAppPromo(cfg.showMobileAppPromo !== false);
    setShowRouteFinder(cfg.showRouteFinder !== false);
    setBusinessServices(cfg.businessServices?.length ? cfg.businessServices : ["cars"]);
    setFeaturedVehicleTypes(cfg.featuredVehicleTypes?.length ? cfg.featuredVehicleTypes : ["SUV", "Sedan"]);
    setAnnouncementText(cfg.announcementText || "");
    setShowLoginButton(cfg.showLoginButton !== false);
    setLoginButtonLabel(cfg.loginButtonLabel || "Sign In");
    setShowRegisterButton(cfg.showRegisterButton !== false);
    setRegisterButtonLabel(cfg.registerButtonLabel || "Create Account");
    setShowWhatsAppButton(cfg.showWhatsAppButton !== false);
    setWhatsappButtonLabel(cfg.whatsappButtonLabel || "WhatsApp");
    setHeroPrimaryCtaLabel(cfg.heroPrimaryCtaLabel || "Browse Available Fleet");
    setBookButtonLabel(cfg.bookButtonLabel || "Book Now");
    setCustomButtons(cfg.customButtons || []);
    setCompanyNameInput(business.name || "");
    setCompanySlugInput((business.slug || "").replace(/-[23456789abcdefghjkmnpqrstuvwxyz]{6,8}$/, ""));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business.id, business.slug, business.name]);

  const origin = typeof window !== "undefined" ? window.location.origin : "https://rideflare.com";
  const liveUrl = `${origin}/b/${business.slug}`;
  const embedHtml = `<iframe src="${liveUrl}?embed=true" width="100%" height="760" style="border:0;border-radius:16px;" loading="lazy" title="${business.name} Booking"></iframe>`;

  const copyVal = (key: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(key);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleUploadImage = async (file: File, target: "logo" | "hero") => {
    if (!token) return;
    setUploadingField(target);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file, file.name);
      const res = await fetch(`${getApiUrl()}/api/uploads/vehicle-photo`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      });
      if (!res.ok) throw new Error("Could not upload image");
      const data = await res.json();
      if (target === "logo") setLogoUrl(data.url);
      else setHeroImageUrl(data.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploadingField(null);
    }
  };

  const handleUnlockAi = async () => {
    if (!token) return;
    if (aiPayerPhone.replace(/\D/g, "").length < 9) {
      setError("Enter a valid mobile money phone number (min 9 digits) to unlock the 70,000 TZS AI Builder.");
      return;
    }
    setUnlockingAi(true);
    setError(null);
    try {
      const updated = await apiFetch<BusinessProfile>(
        `/api/businesses/${business.id}/ai-website/unlock`,
        {
          method: "POST",
          body: JSON.stringify({
            payment_method: aiPayProvider,
            payer_phone: aiPayerPhone.trim(),
          }),
        },
        token
      );
      onUpdated(updated);
      onNotify("AI Website Builder unlocked (TZS 70,000 — 1 Website License)! Enter your prompt below.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not unlock AI Builder");
    } finally {
      setUnlockingAi(false);
    }
  };

  const handleGenerateAi = async () => {
    if (!token || aiPrompt.trim().length < 8) {
      setError("Describe the website you want (at least 8 characters).");
      return;
    }
    setGeneratingAi(true);
    setError(null);
    try {
      const updated = await apiFetch<BusinessProfile>(
        `/api/businesses/${business.id}/ai-website/generate`,
        {
          method: "POST",
          body: JSON.stringify({ prompt: aiPrompt.trim() }),
        },
        token
      );
      const nextRaw = (updated.website_config || {}) as Partial<WebsiteConfig>;
      const d = (nextRaw.draft || {}) as Partial<WebsiteConfig>;
      if (d.template) setTemplate(d.template);
      if (d.primaryColor) setPrimaryColor(d.primaryColor);
      if (d.accentColor) setAccentColor(d.accentColor);
      if (d.announcementText !== undefined) setAnnouncementText(d.announcementText);
      if (d.heroTitle) setHeroTitle(d.heroTitle);
      if (d.heroSubtitle) setHeroSubtitle(d.heroSubtitle);
      if (d.aboutText) setAboutText(d.aboutText);
      if (d.termsText) setTermsText(d.termsText);
      if (d.loginButtonLabel) setLoginButtonLabel(d.loginButtonLabel);
      if (d.registerButtonLabel) setRegisterButtonLabel(d.registerButtonLabel);
      if (d.heroPrimaryCtaLabel) setHeroPrimaryCtaLabel(d.heroPrimaryCtaLabel);
      if (d.bookButtonLabel) setBookButtonLabel(d.bookButtonLabel);
      if (Array.isArray(d.customButtons)) setCustomButtons(d.customButtons);
      setGeneratedSections({
        stats: d.stats || [],
        highlights: d.highlights || [],
        steps: d.steps || [],
        faqs: d.faqs || [],
      });
      setHasUnpublishedDraft(true);
      onUpdated(updated);
      onNotify("AI generated your full website draft! Review the preview and click Publish Website Live when ready.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI generation failed");
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    setError(null);
    try {
      const website_config: WebsiteConfig = {
        template,
        primaryColor,
        accentColor,
        heroTitle: heroTitle.trim(),
        heroSubtitle: heroSubtitle.trim(),
        heroImageUrl: heroImageUrl.trim(),
        logoUrl: logoUrl.trim(),
        aboutText: aboutText.trim(),
        termsText: termsText.trim(),
        instagramUrl: instagramUrl.trim(),
        facebookUrl: facebookUrl.trim(),
        tiktokUrl: tiktokUrl.trim(),
        showPoweredBy,
        showMobileAppPromo,
        showRouteFinder,
        businessServices,
        featuredVehicleTypes,
        announcementText: announcementText.trim(),
        showLoginButton,
        loginButtonLabel: loginButtonLabel.trim() || "Sign In",
        showRegisterButton,
        registerButtonLabel: registerButtonLabel.trim() || "Create Account",
        showWhatsAppButton,
        whatsappButtonLabel: whatsappButtonLabel.trim() || "WhatsApp",
        heroPrimaryCtaLabel: heroPrimaryCtaLabel.trim() || "Browse Available Fleet",
        bookButtonLabel: bookButtonLabel.trim() || "Book Now",
        customButtons,
        stats: generatedSections.stats,
        highlights: generatedSections.highlights,
        steps: generatedSections.steps,
        faqs: generatedSections.faqs,
        draft: null,
      };
      const updated = await apiFetch<BusinessProfile>(
        `/api/businesses/${business.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            logo_url: logoUrl.trim() || null,
            website_config: {
              ...(business.website_config || {}),
              ...website_config,
              aiBuilder: {
                ...(aiMeta || {}),
                has_unpublished_draft: false,
              },
            },
          }),
        },
        token
      );
      setHasUnpublishedDraft(false);
      onUpdated(updated);
      onNotify("White-label website saved and published live!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save website config");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateCompanyUrl = async (rotateToken = false) => {
    if (!token) return;
    if (companyNameInput.trim().length < 2) {
      setError("Enter your Company / Brand Name (at least 2 characters).");
      return;
    }
    setUpdatingSlug(true);
    setError(null);
    try {
      const updated = await apiFetch<BusinessProfile>(
        `/api/businesses/${business.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({
            name: companyNameInput.trim(),
            slug: companySlugInput.trim() || companyNameInput.trim(),
            regenerate_secure_slug: rotateToken || true,
          }),
        },
        token
      );
      onUpdated(updated);
      onNotify(`Secure Company B2B URL updated to /b/${updated.slug}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update company URL");
    } finally {
      setUpdatingSlug(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Link + Secure Company URL Identity Header */}
      <div className="rv-surface space-y-4 rounded-2xl border p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" />
              Protected Company Storefront URL (Personal User Name Hidden)
            </p>
            <p className="mt-1 truncate font-mono text-xs font-bold sm:text-sm">{liveUrl}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyVal("url", liveUrl)}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
            >
              {copied === "url" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              {copied === "url" ? "Copied Link" : "Copy Link"}
            </button>
            <button
              type="button"
              onClick={() => copyVal("embed", embedHtml)}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
            >
              {copied === "embed" ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Code2 className="h-3.5 w-3.5" />}
              {copied === "embed" ? "Copied Embed HTML" : "Copy Embed Widget"}
            </button>
            <Link
              href={`/b/${business.slug}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
            >
              Open Live Website <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* Inline Company Brand Name & Secure URL Customizer */}
        <div className="grid grid-cols-1 gap-2.5 border-t border-neutral-200/80 pt-3.5 dark:border-zinc-800 sm:grid-cols-12 sm:items-end">
          <label className="block text-[11px] font-semibold text-neutral-500 sm:col-span-4">
            Company / Brand Name (Public)
            <input
              value={companyNameInput}
              onChange={(e) => {
                setCompanyNameInput(e.target.value);
                setCompanySlugInput(
                  e.target.value
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, "-")
                    .replace(/^-+|-+$/g, "")
                );
              }}
              placeholder="e.g. Safari Wheels Tanzania"
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-semibold text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>
          <label className="block text-[11px] font-semibold text-neutral-500 sm:col-span-5">
            Company URL Handle (Auto-appends secure token)
            <div className="mt-1 flex items-center rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900">
              <span className="font-mono text-neutral-400">/b/</span>
              <input
                value={companySlugInput}
                onChange={(e) =>
                  setCompanySlugInput(
                    e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]+/g, "-")
                      .replace(/^-+/g, "")
                  )
                }
                placeholder="safari-wheels-tz"
                className="min-w-0 flex-1 bg-transparent font-mono text-xs font-bold text-[#0A0A0A] outline-none dark:text-white"
              />
              <span className="ml-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                -secureID
              </span>
            </div>
          </label>
          <div className="flex gap-2 sm:col-span-3">
            <button
              type="button"
              onClick={() => handleUpdateCompanyUrl(true)}
              disabled={updatingSlug}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-3.5 py-2 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {updatingSlug ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Apply Secure URL</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {/* AI Website Generator Card — 70,000 TZS One-Time Per Website */}
      <div className="rv-surface rounded-2xl border border-amber-500/30 bg-gradient-to-br from-amber-50/70 via-white to-orange-50/40 p-5 shadow-sm dark:border-amber-500/30 dark:from-amber-950/25 dark:via-[#111113] dark:to-orange-950/20">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#C83D19] dark:text-amber-400">
              <Wand2 className="h-3.5 w-3.5" /> AI Full-Website Generator · 1-Week Single Website Plan
            </p>
            <h3 className="mt-1 font-display text-base font-bold">
              Generate Your Complete Multi-Section Website by Prompting AI
            </h3>
            <p className="mt-0.5 text-xs text-neutral-600 dark:text-zinc-400">
              {aiUnlocked
                ? `Active 7-Day AI Subscription for "${business.name}" (${aiMeta.generations_count || 0} draft(s) generated${aiMeta.expires_at ? ` · valid until ${aiMeta.expires_at.slice(0, 10)}` : ""}). Refine with AI until everything is clear, then click Publish!`
                : "TZS 70,000 for a 1-week AI Builder subscription on THIS website only — prompt AI as many times as needed to build Hero, Stats, Highlights, Steps, FAQs & Buttons, then publish live!"}
            </p>
          </div>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold ${
              aiUnlocked
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                : "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
            }`}
          >
            {aiUnlocked ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            {aiUnlocked ? "Active · 7-Day Plan" : "TZS 70,000 / Week (1 Site)"}
          </span>
        </div>

        {!aiUnlocked ? (
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <select
              value={aiPayProvider}
              onChange={(e) => setAiPayProvider(e.target.value)}
              className="rounded-xl border border-neutral-200 bg-white px-3 py-2.5 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-950"
            >
              {["M-Pesa", "Airtel Money", "Mixx by Yas", "HaloPesa"].map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <input
              value={aiPayerPhone}
              onChange={(e) => setAiPayerPhone(e.target.value)}
              placeholder="Mobile Money number (+255 7XX XXX XXX)"
              className="flex-1 rounded-xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
            />
            <button
              type="button"
              onClick={handleUnlockAi}
              disabled={unlockingAi}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-50 cursor-pointer"
            >
              {unlockingAi ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              Pay TZS 70,000 &amp; Unlock AI
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {[
                "Luxury dark-gold Arusha safari 4x4 rental with airport pickup promo and WhatsApp booking",
                "Modern blue Dar es Salaam executive car hire with Corporate Login and Pro Driver buttons",
                "Fast Swahili moving & cargo truck rental in Dar es Salaam with hourly and per-km rates",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAiPrompt(preset)}
                  className="rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[10px] font-medium text-neutral-600 hover:border-amber-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 cursor-pointer"
                >
                  + {preset.slice(0, 48)}…
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <textarea
                rows={2}
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Describe your ideal website style, brand colors, target customers, promotions, and buttons..."
                className="flex-1 rounded-xl border border-neutral-200 bg-white p-3 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
              />
              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={generatingAi}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-50 cursor-pointer sm:self-stretch"
              >
                {generatingAi ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
                {generatingAi ? "Generating..." : "Generate Website"}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Visual Customizer Form */}
        <form onSubmit={handleSave} className="rv-surface space-y-5 rounded-2xl border p-5 shadow-sm lg:col-span-7">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5 text-[#D97706]" /> 1. Choose Website Template
            </p>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setTemplate(tpl.id)}
                  className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    template === tpl.id
                      ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                      : "border-neutral-200 bg-neutral-50 dark:border-zinc-800 dark:bg-zinc-900"
                  }`}
                >
                  <p className="text-xs font-bold">{tpl.name}</p>
                  <p className="mt-0.5 text-[10px] opacity-75">{tpl.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold">
              <Palette className="h-3.5 w-3.5 text-[#D97706]" /> 2. Brand Colors
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.label}
                  type="button"
                  onClick={() => {
                    setPrimaryColor(sw.primary);
                    setAccentColor(sw.accent);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-medium dark:border-zinc-700 dark:bg-zinc-900 cursor-pointer"
                >
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: sw.primary }} />
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: sw.accent }} />
                  {sw.label}
                </button>
              ))}
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-xs font-medium text-neutral-500">
                Primary Brand Color
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-9 w-10 cursor-pointer rounded-lg border border-neutral-200"
                  />
                  <input
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>
              </label>
              <label className="text-xs font-medium text-neutral-500">
                Accent / Button Color
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="h-9 w-10 cursor-pointer rounded-lg border border-neutral-200"
                  />
                  <input
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 font-mono text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-neutral-500">
              Business Logo (Upload or URL)
              <div className="mt-1 flex gap-1.5">
                <input
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://... or upload"
                  className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
                <label className="inline-flex items-center justify-center rounded-xl border border-neutral-200 px-3 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 cursor-pointer">
                  {uploadingField === "logo" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleUploadImage(e.target.files[0], "logo")}
                  />
                </label>
              </div>
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Hero Banner Photo (Optional)
              <div className="mt-1 flex gap-1.5">
                <input
                  value={heroImageUrl}
                  onChange={(e) => setHeroImageUrl(e.target.value)}
                  placeholder="https://... or upload"
                  className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
                <label className="inline-flex items-center justify-center rounded-xl border border-neutral-200 px-3 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 cursor-pointer">
                  {uploadingField === "hero" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UploadCloud className="h-3.5 w-3.5" />}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => e.target.files?.[0] && handleUploadImage(e.target.files[0], "hero")}
                  />
                </label>
              </div>
            </label>
          </div>

          <label className="block text-xs font-medium text-neutral-500">
            Hero Headline
            <input
              value={heroTitle}
              onChange={(e) => setHeroTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>

          <label className="block text-xs font-medium text-neutral-500">
            Hero Subtitle
            <textarea
              rows={2}
              value={heroSubtitle}
              onChange={(e) => setHeroSubtitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:text-white"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-neutral-500">
              About Your Business
              <textarea
                rows={3}
                value={aboutText}
                onChange={(e) => setAboutText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
            <label className="text-xs font-medium text-neutral-500">
              Booking Terms &amp; Policies
              <textarea
                rows={3}
                value={termsText}
                onChange={(e) => setTermsText(e.target.value)}
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              value={instagramUrl}
              onChange={(e) => setInstagramUrl(e.target.value)}
              placeholder="Instagram URL"
              className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
            <input
              value={facebookUrl}
              onChange={(e) => setFacebookUrl(e.target.value)}
              placeholder="Facebook URL"
              className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
            <input
              value={tiktokUrl}
              onChange={(e) => setTiktokUrl(e.target.value)}
              placeholder="TikTok URL"
              className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            />
          </div>

          {/* 3. Buttons, Labels & Auth Redirects */}
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 space-y-3.5">
            <div>
              <p className="text-xs font-bold">3. Buttons, Labels &amp; Auth Redirects</p>
              <p className="text-[11px] text-neutral-500">
                Customize header Login/Register buttons (pointing straight to /b/{business.slug}/auth), CTA labels, and add extra buttons.
              </p>
            </div>

            <label className="block text-xs font-medium text-neutral-500">
              Top Announcement / Promo Ribbon (Optional)
              <input
                value={announcementText}
                onChange={(e) => setAnnouncementText(e.target.value)}
                placeholder="e.g. Free Airport Pickup in Dar es Salaam for 3+ Day Rentals!"
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
              />
            </label>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-neutral-200 bg-white p-2.5 dark:border-zinc-700 dark:bg-zinc-950 space-y-1.5">
                <label className="flex items-center justify-between text-[11px] font-bold cursor-pointer">
                  <span>Login Button</span>
                  <input
                    type="checkbox"
                    checked={showLoginButton}
                    onChange={(e) => setShowLoginButton(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0A0A0A]"
                  />
                </label>
                <input
                  value={loginButtonLabel}
                  onChange={(e) => setLoginButtonLabel(e.target.value)}
                  placeholder="Sign In"
                  className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </div>

              <div className="rounded-xl border border-neutral-200 bg-white p-2.5 dark:border-zinc-700 dark:bg-zinc-950 space-y-1.5">
                <label className="flex items-center justify-between text-[11px] font-bold cursor-pointer">
                  <span>Register Button</span>
                  <input
                    type="checkbox"
                    checked={showRegisterButton}
                    onChange={(e) => setShowRegisterButton(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0A0A0A]"
                  />
                </label>
                <input
                  value={registerButtonLabel}
                  onChange={(e) => setRegisterButtonLabel(e.target.value)}
                  placeholder="Create Account"
                  className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </div>

              <div className="rounded-xl border border-neutral-200 bg-white p-2.5 dark:border-zinc-700 dark:bg-zinc-950 space-y-1.5">
                <label className="flex items-center justify-between text-[11px] font-bold cursor-pointer">
                  <span>WhatsApp Button</span>
                  <input
                    type="checkbox"
                    checked={showWhatsAppButton}
                    onChange={(e) => setShowWhatsAppButton(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#0A0A0A]"
                  />
                </label>
                <input
                  value={whatsappButtonLabel}
                  onChange={(e) => setWhatsappButtonLabel(e.target.value)}
                  placeholder="WhatsApp"
                  className="w-full rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="text-xs font-medium text-neutral-500">
                Hero Primary Button Label
                <input
                  value={heroPrimaryCtaLabel}
                  onChange={(e) => setHeroPrimaryCtaLabel(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </label>
              <label className="text-xs font-medium text-neutral-500">
                Vehicle Card Button Label
                <input
                  value={bookButtonLabel}
                  onChange={(e) => setBookButtonLabel(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
                />
              </label>
            </div>

            {/* Extra Custom Buttons Builder */}
            <div className="border-t border-neutral-200 pt-3 dark:border-zinc-800 space-y-2">
              <p className="text-[11px] font-bold">Extra Custom Buttons (Navbar / Hero)</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  value={newBtnLabel}
                  onChange={(e) => setNewBtnLabel(e.target.value)}
                  placeholder="Button label (e.g., Customer Portal)"
                  className="flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                />
                <select
                  value={newBtnTarget}
                  onChange={(e) => setNewBtnTarget(e.target.value as CustomStorefrontButton["target"])}
                  className="rounded-xl border border-neutral-200 bg-white px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                >
                  <option value="login">Redirect → Login (/auth)</option>
                  <option value="register">Redirect → Sign Up (/auth?mode=register)</option>
                  <option value="fleet">Jump → Fleet Section</option>
                  <option value="drivers">Jump → Pro Drivers</option>
                  <option value="whatsapp">Open → WhatsApp</option>
                  <option value="custom_url">Open → Custom URL</option>
                </select>
                {newBtnTarget === "custom_url" && (
                  <input
                    value={newBtnUrl}
                    onChange={(e) => setNewBtnUrl(e.target.value)}
                    placeholder="https://..."
                    className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!newBtnLabel.trim()) return;
                    setCustomButtons((prev) => [
                      ...prev,
                      {
                        label: newBtnLabel.trim(),
                        target: newBtnTarget,
                        url: newBtnTarget === "custom_url" ? newBtnUrl.trim() : undefined,
                      },
                    ]);
                    setNewBtnLabel("");
                    setNewBtnUrl("");
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0A0A0A] px-3.5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
              </div>

              {customButtons.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {customButtons.map((btn, idx) => (
                    <span
                      key={`${btn.label}-${idx}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-white px-3 py-1 text-[11px] font-semibold dark:border-zinc-700 dark:bg-zinc-950"
                    >
                      {btn.label}
                      <span className="text-[10px] text-neutral-400">({btn.target})</span>
                      <button
                        type="button"
                        onClick={() => setCustomButtons((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-neutral-400 hover:text-red-500 cursor-pointer"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 4. Business Services & Vehicle Types (Auto-Added to Route Finder & Promotions) */}
          <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4 dark:border-zinc-800 dark:bg-zinc-900 space-y-3.5">
            <div>
              <p className="text-xs font-bold">
                4. What Does Your Business Deal With? (Auto-Added to Route Finder &amp; Promotions)
              </p>
              <p className="text-[11px] text-neutral-500">
                Choose your mobility lines (Cars, Cargo/Moving Mizigo, Boats, Pro Drivers, Shuttles) and vehicle types. They automatically appear in your B2B Route Finder and service promotion cards.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {B2B_SERVICE_CATALOG.map((svc) => {
                const selected = businessServices.includes(svc.id);
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => {
                      setBusinessServices((prev) => {
                        if (prev.includes(svc.id)) {
                          return prev.length > 1 ? prev.filter((x) => x !== svc.id) : prev;
                        }
                        return [...prev, svc.id];
                      });
                    }}
                    className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      selected
                        ? "border-amber-500 bg-gradient-to-r from-[#92400E]/10 to-[#F59E0B]/15 dark:from-[#92400E]/35 dark:to-[#F59E0B]/20"
                        : "border-neutral-200 bg-white hover:border-neutral-400 dark:border-zinc-700 dark:bg-zinc-950"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-xs font-bold">{svc.label}</span>
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                          selected ? "bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white" : "border border-neutral-300 dark:border-zinc-600"
                        }`}
                      >
                        {selected ? "✓" : ""}
                      </span>
                    </div>
                    <span className="mt-1 text-[10px] leading-relaxed text-neutral-500">
                      {svc.promoDesc}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 border-t border-neutral-200 pt-3 dark:border-zinc-800">
              <p className="text-[11px] font-bold">Vehicle &amp; Transport Types You Provide</p>
              <div className="flex flex-wrap gap-1.5">
                {ALL_B2B_VEHICLE_TYPES.map((vt) => {
                  const active = featuredVehicleTypes.includes(vt);
                  return (
                    <button
                      key={vt}
                      type="button"
                      onClick={() =>
                        setFeaturedVehicleTypes((prev) =>
                          prev.includes(vt) ? prev.filter((x) => x !== vt) : [...prev, vt]
                        )
                      }
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? "border-transparent bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] text-white shadow-xs"
                          : "border-neutral-200 bg-white text-neutral-600 hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300"
                      }`}
                    >
                      {vt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={showRouteFinder}
                onChange={(e) => setShowRouteFinder(e.target.checked)}
                className="h-4 w-4 accent-[#0A0A0A]"
              />
              Show Interactive Route &amp; Destination Finder on website
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={showPoweredBy}
                onChange={(e) => setShowPoweredBy(e.target.checked)}
                className="h-4 w-4 accent-[#0A0A0A]"
              />
              Show &ldquo;Powered by RideFlare&rdquo; trust badge
            </label>
            <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={showMobileAppPromo}
                onChange={(e) => setShowMobileAppPromo(e.target.checked)}
                className="h-4 w-4 accent-[#0A0A0A]"
              />
              Promote RideFlare Mobile App download banner
            </label>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
            Publish Website Changes
          </button>
        </form>

        {/* Right: Live Branded Responsive Mini-Preview (Desktop & Mobile Switcher) */}
        <div className="lg:col-span-5">
          <div className="sticky top-24 space-y-3">
            {/* Device Viewport Switcher */}
            <div className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white px-3.5 py-2 shadow-2xs dark:border-zinc-800 dark:bg-[#111113]">
              <span className="text-[11px] font-bold text-neutral-500">
                Responsive Preview · <span className="capitalize text-[#0A0A0A] dark:text-white">{template}</span>
              </span>
              <div className="inline-flex rounded-xl bg-neutral-100 p-0.5 dark:bg-zinc-900">
                <button
                  type="button"
                  onClick={() => setPreviewViewport("desktop")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                    previewViewport === "desktop"
                      ? "bg-white text-[#0A0A0A] shadow-2xs dark:bg-zinc-800 dark:text-white"
                      : "text-neutral-500"
                  }`}
                >
                  <Monitor className="h-3 w-3" /> Desktop
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewViewport("mobile")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold transition-colors cursor-pointer ${
                    previewViewport === "mobile"
                      ? "bg-white text-[#0A0A0A] shadow-2xs dark:bg-zinc-800 dark:text-white"
                      : "text-neutral-500"
                  }`}
                >
                  <Smartphone className="h-3 w-3" /> Mobile
                </button>
              </div>
            </div>

            <div
              className={`mx-auto overflow-hidden border border-neutral-200 bg-white shadow-md transition-all duration-300 dark:border-zinc-800 dark:bg-[#111113] ${
                previewViewport === "mobile"
                  ? "max-w-[330px] rounded-[32px] ring-4 ring-neutral-900/10 dark:ring-white/10"
                  : "w-full rounded-3xl"
              }`}
            >
              <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-4 py-2.5 text-[11px] text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                <span className="font-mono truncate">/b/{business.slug}</span>
                <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                  {previewViewport === "mobile" ? "375px Mobile" : "Responsive Live"}
                </span>
              </div>

              {announcementText.trim() && (
                <div
                  className="px-3 py-1.5 text-center text-[10px] font-semibold text-white"
                  style={{ background: `linear-gradient(90deg, ${primaryColor} 0%, ${accentColor} 100%)` }}
                >
                  {announcementText}
                </div>
              )}

              <div
                className="relative p-5 text-white"
                style={{
                  backgroundColor: primaryColor,
                  backgroundImage: heroImageUrl
                    ? `linear-gradient(115deg, rgba(4,9,20,0.85), rgba(4,9,20,0.65)), url(${resolveMediaUrl(heroImageUrl) || heroImageUrl})`
                    : `radial-gradient(circle at 85% 20%, ${accentColor}55 0%, transparent 50%), linear-gradient(135deg, ${primaryColor} 0%, #050914 100%)`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {logoUrl ? (
                      <img
                        src={resolveMediaUrl(logoUrl) || logoUrl}
                        alt={business.name}
                        className="h-9 w-9 shrink-0 rounded-xl bg-white object-contain p-1"
                      />
                    ) : (
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-display text-sm font-bold text-white"
                        style={{ background: `linear-gradient(135deg, ${primaryColor} 0%, ${accentColor} 100%)` }}
                      >
                        {business.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-display text-xs font-bold sm:text-sm">{business.name}</p>
                      <p className="truncate text-[10px] opacity-75">{business.city}, Tanzania</p>
                    </div>
                  </div>
                  <span className="rounded-full border border-white/20 bg-white/10 px-2 py-0.5 text-[9px] font-bold">
                    {previewViewport === "mobile" ? "☰" : "Verified"}
                  </span>
                </div>

                <h3
                  className={`mt-4 font-display font-bold leading-snug ${
                    previewViewport === "mobile" ? "text-base" : "text-xl"
                  }`}
                >
                  {heroTitle}
                </h3>
                <p className="mt-1.5 text-[11px] leading-relaxed opacity-85 line-clamp-3">{heroSubtitle}</p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  <span
                    className={`inline-block rounded-full px-3.5 py-1.5 text-[11px] font-bold text-white ${
                      previewViewport === "mobile" ? "w-full text-center" : ""
                    }`}
                    style={{ backgroundColor: accentColor }}
                  >
                    {heroPrimaryCtaLabel || "Browse Available Fleet"} →
                  </span>
                  {previewViewport === "desktop" && showLoginButton && (
                    <span className="inline-block rounded-full border border-white/40 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white">
                      {loginButtonLabel || "Sign In"}
                    </span>
                  )}
                  {previewViewport === "desktop" && showRegisterButton && (
                    <span className="inline-block rounded-full bg-white px-3 py-1.5 text-[11px] font-bold text-[#0A0A0A]">
                      {registerButtonLabel || "Create Account"}
                    </span>
                  )}
                </div>

                {showRouteFinder && (
                  <div className="mt-4 rounded-2xl border border-white/15 bg-white/95 p-3 text-[#0B1220] shadow-md">
                    <div className="flex gap-1 overflow-x-auto pb-1.5">
                      {businessServices.map((sid, idx) => {
                        const def = B2B_SERVICE_CATALOG.find((s) => s.id === sid);
                        return (
                          <span
                            key={sid}
                            className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${
                              idx === 0 ? "text-white" : "bg-neutral-100 text-neutral-600"
                            }`}
                            style={idx === 0 ? { backgroundColor: accentColor } : undefined}
                          >
                            {def?.shortLabel || sid}
                          </span>
                        );
                      })}
                    </div>
                    <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                      <div className="rounded-lg bg-neutral-100 px-2 py-1 text-[9px] text-neutral-500">
                        Origin: {business.city}
                      </div>
                      <div className="rounded-lg bg-neutral-100 px-2 py-1 text-[9px] text-neutral-500">
                        All 27 Regions
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 text-xs text-neutral-500 dark:text-zinc-400 space-y-3">
                {hasUnpublishedDraft && (
                  <div className="rounded-xl border border-amber-400/70 bg-amber-50 p-2.5 text-[11px] font-semibold text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    AI Draft Ready — Click &ldquo;Publish Website Changes&rdquo; to push this full site live to /b/{business.slug}.
                  </div>
                )}
                {(generatedSections.stats?.length || 0) > 0 && (
                  <div className={`grid gap-1.5 text-center ${previewViewport === "mobile" ? "grid-cols-2" : "grid-cols-4"}`}>
                    {generatedSections.stats!.map((s, i) => (
                      <div key={i} className="rounded-lg bg-neutral-50 p-2 dark:bg-zinc-900">
                        <p className="font-display text-xs font-bold text-[#0A0A0A] dark:text-white">{s.value}</p>
                        <p className="text-[9px]">{s.label}</p>
                      </div>
                    ))}
                  </div>
                )}
                {(generatedSections.highlights?.length || 0) > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                      Generated Sections ({generatedSections.highlights!.length} Highlights · {generatedSections.steps?.length || 0} Steps · {generatedSections.faqs?.length || 0} FAQs)
                    </p>
                    {generatedSections.highlights!.slice(0, 2).map((h, i) => (
                      <div key={i} className="rounded-lg bg-neutral-50 p-2 dark:bg-zinc-900">
                        <p className="text-[11px] font-bold text-[#0A0A0A] dark:text-white">{h.title}</p>
                        <p className="text-[10px] line-clamp-1">{h.desc}</p>
                      </div>
                    ))}
                  </div>
                )}
                <p className="font-semibold text-[#0A0A0A] dark:text-white">About {business.name}</p>
                <p className="line-clamp-3">{aboutText || "Add a short business story on the left."}</p>
                {showPoweredBy && (
                  <p className="border-t border-neutral-100 pt-2 text-[10px] text-neutral-400 dark:border-zinc-800">
                    Powered by RideFlare B2B Mobility Engine
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
