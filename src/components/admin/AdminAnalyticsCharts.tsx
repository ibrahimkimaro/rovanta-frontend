"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  TrendingUp,
  ShieldCheck,
  MapPin,
  Layers,
  CreditCard,
  Users,
  FileCheck2,
  Clock,
  Activity,
} from "lucide-react";

export interface AnalyticsTimeseriesPoint {
  date: string;
  end_date?: string;
  label: string;
  gmv_tzs: number;
  commission_tzs: number;
  bookings_count: number;
  new_users: number;
  kyc_submitted: number;
  kyc_verified: number;
}

export interface AnalyticsKycItem {
  status: string;
  count: number;
  pct: number;
}

export interface AnalyticsCityMetric {
  city: string;
  users: number;
  vehicles: number;
  verified_vehicles: number;
  bookings: number;
  gmv_tzs: number;
}

export interface AnalyticsBookingStatus {
  status: string;
  count: number;
  gmv_tzs: number;
  pct: number;
}

export interface AnalyticsAccountType {
  type: string;
  label: string;
  count: number;
  pct: number;
}

export interface AnalyticsPaymentMethod {
  method: string;
  count: number;
  amount_tzs: number;
  pct: number;
}

export interface AdminAnalyticsData {
  range_days: number;
  generated_at: string;
  timeseries: AnalyticsTimeseriesPoint[];
  kyc_breakdown: AnalyticsKycItem[];
  credential_coverage: {
    total_users: number;
    with_nida: number;
    with_licence: number;
    with_tin: number;
    with_any_doc: number;
    with_both_nida_and_licence: number;
    verified_count: number;
    pending_count: number;
    verification_rate_pct: number;
  };
  account_types: AnalyticsAccountType[];
  booking_statuses: AnalyticsBookingStatus[];
  city_metrics: AnalyticsCityMetric[];
  payment_methods: AnalyticsPaymentMethod[];
  performance: {
    verification_rate_pct: number;
    fleet_verified_pct: number;
    fleet_live_pct: number;
    dispute_rate_pct: number;
    completion_rate_pct: number;
    avg_booking_tzs: number;
    total_driver_bookings: number;
  };
}

const KYC_COLORS: Record<string, { stroke: string; bg: string; text: string; label: string }> = {
  VERIFIED: {
    stroke: "#10b981",
    bg: "bg-emerald-500",
    text: "text-emerald-600 dark:text-emerald-400",
    label: "Verified",
  },
  PENDING_REVIEW: {
    stroke: "#f59e0b",
    bg: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-400",
    label: "Pending Review",
  },
  UNVERIFIED: {
    stroke: "#94a3b8",
    bg: "bg-slate-400",
    text: "text-slate-600 dark:text-slate-400",
    label: "Unverified",
  },
  REJECTED: {
    stroke: "#f43f5e",
    bg: "bg-rose-500",
    text: "text-rose-600 dark:text-rose-400",
    label: "Rejected",
  },
  SUSPENDED: {
    stroke: "#dc2626",
    bg: "bg-red-600",
    text: "text-red-600 dark:text-red-400",
    label: "Suspended",
  },
  EXPIRED: {
    stroke: "#ea580c",
    bg: "bg-orange-500",
    text: "text-orange-600 dark:text-orange-400",
    label: "Expired",
  },
};

const BOOKING_COLORS: Record<string, string> = {
  ACTIVE: "bg-emerald-500",
  COMPLETED: "bg-blue-500",
  READY_FOR_HANDOVER: "bg-cyan-500",
  OWNER_APPROVED: "bg-indigo-500",
  REQUESTED: "bg-amber-500",
  DISPUTED: "bg-rose-500",
  CANCELLED: "bg-neutral-400 dark:bg-zinc-600",
};

const ROLE_COLORS: Record<string, string> = {
  individual: "bg-blue-500",
  business: "bg-emerald-500",
  driver: "bg-violet-500",
  admin: "bg-[#0A0A0A] dark:bg-white",
};

function compactNumber(val: number): string {
  if (!Number.isFinite(val)) return "0";
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${(val / 1_000).toFixed(0)}K`;
  return String(Math.round(val));
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export function AdminAnalyticsCharts({
  analytics,
  rangeDays,
  onRangeChange,
  formatPrice,
  liveConnected,
  onSelectUserStatus,
  onSelectBookingStatus,
}: {
  analytics: AdminAnalyticsData | null;
  rangeDays: number;
  onRangeChange: (days: number) => void;
  formatPrice: (tzs: number) => string;
  liveConnected: boolean;
  onSelectUserStatus?: (status: string) => void;
  onSelectBookingStatus?: (status: string) => void;
}) {
  const [trendMode, setTrendMode] = useState<"revenue" | "kyc">("revenue");
  const [cityMetric, setCityMetric] = useState<"gmv_tzs" | "vehicles" | "bookings" | "users">("gmv_tzs");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [hoverKyc, setHoverKyc] = useState<string | null>(null);

  const series = analytics?.timeseries || [];

  // SVG Geometry for Primary Trend Chart
  const chartW = 760;
  const chartH = 235;
  const padL = 56;
  const padR = 20;
  const padT = 18;
  const padB = 30;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const trendStats = useMemo(() => {
    if (!series.length) {
      return {
        primaryPts: [] as Array<{ x: number; y: number }>,
        secondaryPts: [] as Array<{ x: number; y: number }>,
        bars: [] as Array<{ x: number; y: number; h: number; w: number }>,
        maxVal: 1,
        maxBars: 1,
        periodGmv: 0,
        periodCommission: 0,
        periodBookings: 0,
        periodNewUsers: 0,
        periodKycSubmitted: 0,
        periodKycVerified: 0,
      };
    }

    const periodGmv = series.reduce((a, p) => a + p.gmv_tzs, 0);
    const periodCommission = series.reduce((a, p) => a + p.commission_tzs, 0);
    const periodBookings = series.reduce((a, p) => a + p.bookings_count, 0);
    const periodNewUsers = series.reduce((a, p) => a + p.new_users, 0);
    const periodKycSubmitted = series.reduce((a, p) => a + p.kyc_submitted, 0);
    const periodKycVerified = series.reduce((a, p) => a + p.kyc_verified, 0);

    const primaryVals =
      trendMode === "revenue" ? series.map((s) => s.gmv_tzs) : series.map((s) => s.new_users);
    const secondaryVals =
      trendMode === "revenue"
        ? series.map((s) => s.commission_tzs)
        : series.map((s) => s.kyc_verified);
    const barVals =
      trendMode === "revenue"
        ? series.map((s) => s.bookings_count)
        : series.map((s) => s.kyc_submitted);

    const maxPrimary = Math.max(...primaryVals, ...secondaryVals, 1);
    const maxVal = maxPrimary * 1.15;
    const maxBars = Math.max(...barVals, 1);

    const stepX = series.length > 1 ? innerW / (series.length - 1) : innerW / 2;
    const barW = Math.max(4, Math.min(18, (innerW / Math.max(series.length, 1)) * 0.45));

    const primaryPts = primaryVals.map((v, i) => ({
      x: padL + (series.length === 1 ? innerW / 2 : i * stepX),
      y: padT + innerH - (v / maxVal) * innerH,
    }));

    const secondaryPts = secondaryVals.map((v, i) => ({
      x: padL + (series.length === 1 ? innerW / 2 : i * stepX),
      y: padT + innerH - (v / maxVal) * innerH,
    }));

    const bars = barVals.map((v, i) => {
      const h = (v / maxBars) * (innerH * 0.42);
      const cx = padL + (series.length === 1 ? innerW / 2 : i * stepX);
      return { x: cx - barW / 2, y: padT + innerH - h, h, w: barW };
    });

    return {
      primaryPts,
      secondaryPts,
      bars,
      maxVal,
      maxBars,
      periodGmv,
      periodCommission,
      periodBookings,
      periodNewUsers,
      periodKycSubmitted,
      periodKycVerified,
    };
  }, [series, trendMode, innerW, innerH]);

  const primaryLinePath = buildSmoothPath(trendStats.primaryPts);
  const secondaryLinePath = buildSmoothPath(trendStats.secondaryPts);
  const primaryAreaPath =
    trendStats.primaryPts.length > 0
      ? `${primaryLinePath} L ${trendStats.primaryPts[trendStats.primaryPts.length - 1].x.toFixed(2)} ${(padT + innerH).toFixed(2)} L ${trendStats.primaryPts[0].x.toFixed(2)} ${(padT + innerH).toFixed(2)} Z`
      : "";

  const activePoint = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : null;
  const activeCoord = hoverIdx !== null && trendStats.primaryPts[hoverIdx] ? trendStats.primaryPts[hoverIdx] : null;

  // Donut Chart Calculations for KYC Breakdown
  const kycItems = (analytics?.kyc_breakdown || []).filter((k) => k.count > 0);
  const kycTotal = kycItems.reduce((a, b) => a + b.count, 0);
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let runningOffset = 0;
  const donutSlices = kycItems.map((item) => {
    const frac = kycTotal > 0 ? item.count / kycTotal : 0;
    const dash = frac * donutCircumference;
    const offset = runningOffset;
    runningOffset += dash;
    return { ...item, dash, offset };
  });

  const hoveredKycItem = hoverKyc
    ? (analytics?.kyc_breakdown || []).find((k) => k.status === hoverKyc)
    : null;

  const cities = analytics?.city_metrics || [];
  const maxCityVal = Math.max(...cities.map((c) => Number(c[cityMetric]) || 0), 1);

  const cov = analytics?.credential_coverage;
  const perf = analytics?.performance;

  if (!analytics) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <Activity className="h-4 w-4 animate-pulse" />
          Loading executive analytics charts...
        </div>
      </div>
    );
  }

  const labelStep = Math.max(1, Math.ceil(series.length / 7));

  return (
    <div className="space-y-6">
      {/* ================= HERO TREND GRAPH ================= */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#111113]"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                <TrendingUp className="h-3.5 w-3.5" />
              </span>
              <h2 className="font-display text-base font-semibold tracking-tight">
                Platform Growth, Revenue & KYC Analytics
              </h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  liveConnected
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : "bg-neutral-100 text-neutral-500 dark:bg-zinc-800 dark:text-zinc-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    liveConnected ? "bg-emerald-500 animate-pulse" : "bg-neutral-400"
                  }`}
                />
                {liveConnected ? "Live Sync" : "Snapshot"}
              </span>
            </div>
            <p className="mt-1 text-xs text-neutral-500 dark:text-zinc-400">
              Interactive time-series telemetry across bookings, platform commission, registrations & real-time KYC approvals
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Metric Mode Switcher */}
            <div className="flex rounded-full border border-neutral-200 bg-neutral-50 p-0.5 text-[11px] font-semibold dark:border-zinc-800 dark:bg-zinc-900">
              <button
                type="button"
                onClick={() => {
                  setTrendMode("revenue");
                  setHoverIdx(null);
                }}
                className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                  trendMode === "revenue"
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white"
                }`}
              >
                GMV & Bookings
              </button>
              <button
                type="button"
                onClick={() => {
                  setTrendMode("kyc");
                  setHoverIdx(null);
                }}
                className={`rounded-full px-3 py-1 transition-colors cursor-pointer ${
                  trendMode === "kyc"
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white"
                }`}
              >
                Users & KYC Velocity
              </button>
            </div>

            {/* Range Selector */}
            <div className="flex rounded-full border border-neutral-200 bg-neutral-50 p-0.5 text-[11px] font-semibold dark:border-zinc-800 dark:bg-zinc-900">
              {[7, 14, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onRangeChange(d)}
                  className={`rounded-full px-2.5 py-1 transition-colors cursor-pointer ${
                    rangeDays === d
                      ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                      : "text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white"
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {trendMode === "revenue" ? (
            <>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60">
                <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  {rangeDays}D GMV Volume
                </p>
                <p className="mt-1 font-display text-sm font-bold tabular-nums">
                  {formatPrice(trendStats.periodGmv)}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60">
                <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <span className="h-2 w-2 rounded-full bg-blue-500" />
                  {rangeDays}D Est. Commission
                </p>
                <p className="mt-1 font-display text-sm font-bold tabular-nums">
                  {formatPrice(trendStats.periodCommission)}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60">
                <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <span className="h-2 w-2 rounded-sm bg-neutral-400" />
                  {rangeDays}D Bookings
                </p>
                <p className="mt-1 font-display text-sm font-bold tabular-nums">
                  {trendStats.periodBookings} trips
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60">
                <p className="text-[11px] text-neutral-500">Avg. Booking Value</p>
                <p className="mt-1 font-display text-sm font-bold tabular-nums">
                  {formatPrice(perf?.avg_booking_tzs || 0)}
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60">
                <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" />
                  New Users ({rangeDays}D)
                </p>
                <p className="mt-1 font-display text-sm font-bold tabular-nums">
                  {trendStats.periodNewUsers}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60">
                <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <span className="h-2 w-2 rounded-sm bg-amber-500" />
                  KYC Submitted ({rangeDays}D)
                </p>
                <p className="mt-1 font-display text-sm font-bold tabular-nums">
                  {trendStats.periodKycSubmitted}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60">
                <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  KYC Verified ({rangeDays}D)
                </p>
                <p className="mt-1 font-display text-sm font-bold tabular-nums">
                  {trendStats.periodKycVerified}
                </p>
              </div>
              <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800/80 dark:bg-zinc-900/60">
                <p className="text-[11px] text-neutral-500">Overall KYC Rate</p>
                <p className="mt-1 font-display text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {perf?.verification_rate_pct ?? 0}%
                </p>
              </div>
            </>
          )}
        </div>

        {/* Interactive SVG Multi-Series Area & Bar Chart */}
        <div
          className="relative mt-4 w-full select-none"
          onMouseLeave={() => setHoverIdx(null)}
        >
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-56 w-full sm:h-64 overflow-visible"
            role="img"
            aria-label="Platform analytics trend chart"
          >
            <defs>
              <linearGradient id="rovantaPrimaryFill" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={trendMode === "revenue" ? "#10b981" : "#6366f1"}
                  stopOpacity="0.28"
                />
                <stop
                  offset="100%"
                  stopColor={trendMode === "revenue" ? "#10b981" : "#6366f1"}
                  stopOpacity="0.01"
                />
              </linearGradient>
            </defs>

            {/* Horizontal dashed gridlines + Y-axis labels */}
            {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
              const y = padT + innerH - t * innerH;
              const tickVal = trendStats.maxVal * t;
              return (
                <g key={idx}>
                  <line
                    x1={padL}
                    x2={chartW - padR}
                    y1={y}
                    y2={y}
                    className="stroke-neutral-200/80 dark:stroke-zinc-800"
                    strokeDasharray={t === 0 ? undefined : "3 4"}
                    strokeWidth={1}
                  />
                  <text
                    x={padL - 8}
                    y={y + 3.5}
                    textAnchor="end"
                    className="fill-neutral-400 dark:fill-zinc-500 text-[9.5px] font-mono"
                  >
                    {compactNumber(tickVal)}
                  </text>
                </g>
              );
            })}

            {/* Background volume bars (Bookings count or KYC Submitted) */}
            {trendStats.bars.map((b, i) => (
              <rect
                key={`bar-${i}`}
                x={b.x}
                y={b.y}
                width={b.w}
                height={Math.max(0, b.h)}
                rx={2.5}
                className={
                  trendMode === "revenue"
                    ? hoverIdx === i
                      ? "fill-neutral-400/50 dark:fill-zinc-500/60"
                      : "fill-neutral-200/80 dark:fill-zinc-800/80"
                    : hoverIdx === i
                    ? "fill-amber-500/60"
                    : "fill-amber-500/25"
                }
              />
            ))}

            {/* Primary Area Fill */}
            {primaryAreaPath && (
              <path d={primaryAreaPath} fill="url(#rovantaPrimaryFill)" />
            )}

            {/* Primary Smooth Line */}
            {primaryLinePath && (
              <path
                d={primaryLinePath}
                fill="none"
                stroke={trendMode === "revenue" ? "#10b981" : "#6366f1"}
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            )}

            {/* Secondary Smooth Line (Commission or KYC Verified) */}
            {secondaryLinePath && (
              <path
                d={secondaryLinePath}
                fill="none"
                stroke={trendMode === "revenue" ? "#3b82f6" : "#10b981"}
                strokeWidth={2}
                strokeDasharray="5 4"
                strokeLinecap="round"
              />
            )}

            {/* X-axis date labels */}
            {series.map((pt, i) => {
              if (i % labelStep !== 0 && i !== series.length - 1) return null;
              const x = trendStats.primaryPts[i]?.x ?? padL;
              return (
                <text
                  key={`xl-${i}`}
                  x={x}
                  y={chartH - 8}
                  textAnchor="middle"
                  className="fill-neutral-400 dark:fill-zinc-500 text-[9.5px] font-mono"
                >
                  {pt.label}
                </text>
              );
            })}

            {/* Active Crosshair & Glowing Points */}
            {hoverIdx !== null && activeCoord && (
              <g>
                <line
                  x1={activeCoord.x}
                  x2={activeCoord.x}
                  y1={padT}
                  y2={padT + innerH}
                  className="stroke-neutral-400 dark:stroke-zinc-500"
                  strokeDasharray="3 3"
                  strokeWidth={1}
                />
                <circle
                  cx={activeCoord.x}
                  cy={activeCoord.y}
                  r={5}
                  fill={trendMode === "revenue" ? "#10b981" : "#6366f1"}
                  stroke="white"
                  strokeWidth={2}
                />
                {trendStats.secondaryPts[hoverIdx] && (
                  <circle
                    cx={trendStats.secondaryPts[hoverIdx].x}
                    cy={trendStats.secondaryPts[hoverIdx].y}
                    r={4}
                    fill={trendMode === "revenue" ? "#3b82f6" : "#10b981"}
                    stroke="white"
                    strokeWidth={1.8}
                  />
                )}
              </g>
            )}

            {/* Interactive Invisible Hit Columns */}
            {series.map((_, i) => {
              const colW = innerW / Math.max(series.length, 1);
              const cx = trendStats.primaryPts[i]?.x ?? padL;
              return (
                <rect
                  key={`hit-${i}`}
                  x={Math.max(padL, cx - colW / 2)}
                  y={padT}
                  width={colW}
                  height={innerH}
                  fill="transparent"
                  className="cursor-crosshair"
                  onMouseEnter={() => setHoverIdx(i)}
                  onClick={() => setHoverIdx(i)}
                />
              );
            })}
          </svg>

          {/* Floating Interactive Tooltip */}
          {activePoint && activeCoord && (
            <div
              className="pointer-events-none absolute top-2 z-20 w-56 rounded-xl border border-neutral-200 bg-white/95 p-3 text-[11px] shadow-xl backdrop-blur-md dark:border-zinc-700 dark:bg-zinc-900/95"
              style={{
                left:
                  activeCoord.x > chartW * 0.62
                    ? "auto"
                    : `${Math.min(72, Math.max(6, (activeCoord.x / chartW) * 100))}%`,
                right: activeCoord.x > chartW * 0.62 ? "16px" : "auto",
              }}
            >
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                {activePoint.date}
                {activePoint.end_date && activePoint.end_date !== activePoint.date
                  ? ` → ${activePoint.end_date}`
                  : ""}
              </p>
              <div className="mt-2 space-y-1 tabular-nums">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">GMV Volume</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {formatPrice(activePoint.gmv_tzs)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Commission</span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    {formatPrice(activePoint.commission_tzs)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">Bookings</span>
                  <span className="font-semibold">{activePoint.bookings_count}</span>
                </div>
                <div className="my-1 border-t border-neutral-100 dark:border-zinc-800" />
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">New Users</span>
                  <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                    {activePoint.new_users}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">KYC Submitted</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {activePoint.kyc_submitted}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500">KYC Verified</span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {activePoint.kyc_verified}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* ================= ROW 2: KYC DONUT + REGIONAL PERFORMANCE ================= */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* KYC Verification Pipeline Donut + Credential Coverage */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                User KYC Verification Pipeline
              </h3>
              <p className="mt-0.5 text-[11px] text-neutral-500">
                Click any status to inspect & verify users directly
              </p>
            </div>
            <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 font-mono text-[10px] font-bold dark:bg-zinc-900">
              {cov?.total_users ?? 0} users
            </span>
          </div>

          <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row">
            {/* Interactive SVG Donut */}
            <div className="relative h-36 w-36 shrink-0">
              <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r={donutRadius}
                  fill="none"
                  className="stroke-neutral-100 dark:stroke-zinc-800"
                  strokeWidth={16}
                />
                {donutSlices.map((s) => {
                  const cfg = KYC_COLORS[s.status] || KYC_COLORS.UNVERIFIED;
                  const active = hoverKyc === s.status;
                  return (
                    <circle
                      key={s.status}
                      cx="72"
                      cy="72"
                      r={donutRadius}
                      fill="none"
                      stroke={cfg.stroke}
                      strokeWidth={active ? 19 : 16}
                      strokeDasharray={`${Math.max(0, s.dash - 2)} ${donutCircumference}`}
                      strokeDashoffset={-s.offset}
                      strokeLinecap="butt"
                      className="cursor-pointer transition-all duration-200"
                      onMouseEnter={() => setHoverKyc(s.status)}
                      onMouseLeave={() => setHoverKyc(null)}
                      onClick={() => onSelectUserStatus?.(s.status)}
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display text-xl font-bold tabular-nums">
                  {hoveredKycItem
                    ? `${hoveredKycItem.pct}%`
                    : `${cov?.verification_rate_pct ?? 0}%`}
                </span>
                <span className="text-[10px] font-medium text-neutral-500">
                  {hoveredKycItem
                    ? (KYC_COLORS[hoveredKycItem.status]?.label || hoveredKycItem.status)
                    : "Verified"}
                </span>
              </div>
            </div>

            {/* Interactive Status Legend */}
            <div className="flex-1 w-full space-y-1.5">
              {(analytics.kyc_breakdown || [])
                .filter((k) => k.count > 0 || k.status === "PENDING_REVIEW" || k.status === "VERIFIED")
                .map((k) => {
                  const cfg = KYC_COLORS[k.status] || KYC_COLORS.UNVERIFIED;
                  return (
                    <button
                      key={k.status}
                      type="button"
                      onMouseEnter={() => setHoverKyc(k.status)}
                      onMouseLeave={() => setHoverKyc(null)}
                      onClick={() => onSelectUserStatus?.(k.status)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors cursor-pointer ${
                        hoverKyc === k.status
                          ? "bg-neutral-100 dark:bg-zinc-800/80"
                          : "hover:bg-neutral-50 dark:hover:bg-zinc-900"
                      }`}
                    >
                      <span className="flex items-center gap-2 font-medium">
                        <span className={`h-2.5 w-2.5 rounded-full ${cfg.bg}`} />
                        {cfg.label}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-neutral-600 dark:text-zinc-300">
                        <strong>{k.count}</strong>{" "}
                        <span className="text-neutral-400">({k.pct}%)</span>
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>

          {/* Identity Document Coverage Progress Bars */}
          {cov && (
            <div className="mt-5 space-y-2.5 border-t border-neutral-100 pt-4 dark:border-zinc-800">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                Submitted Identity Credentials
              </p>
              {[
                { label: "NIDA / Passport Provided", count: cov.with_nida, color: "bg-emerald-500" },
                { label: "Driving Licence Provided", count: cov.with_licence, color: "bg-blue-500" },
                { label: "TRA Business TIN Provided", count: cov.with_tin, color: "bg-violet-500" },
              ].map((bar) => {
                const pct = cov.total_users > 0 ? Math.round((bar.count / cov.total_users) * 100) : 0;
                return (
                  <div key={bar.label} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-neutral-600 dark:text-zinc-300">{bar.label}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {bar.count}/{cov.total_users} ({pct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-zinc-800">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.55 }}
                        className={`h-full rounded-full ${bar.color}`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Regional City Performance Horizontal Bar Graph */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
                <MapPin className="h-4 w-4 text-blue-500" />
                Regional Market Performance (Tanzania)
              </h3>
              <p className="mt-0.5 text-[11px] text-neutral-500">
                City-by-city GMV, verified fleet coverage, booking demand & member footprint
              </p>
            </div>
            <div className="flex rounded-full border border-neutral-200 bg-neutral-50 p-0.5 text-[10px] font-semibold dark:border-zinc-800 dark:bg-zinc-900">
              {(
                [
                  { id: "gmv_tzs", label: "GMV" },
                  { id: "vehicles", label: "Fleet" },
                  { id: "bookings", label: "Trips" },
                  { id: "users", label: "Users" },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCityMetric(m.id)}
                  className={`rounded-full px-2.5 py-1 cursor-pointer ${
                    cityMetric === m.id
                      ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                      : "text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 space-y-3.5">
            {cities.length === 0 ? (
              <p className="py-12 text-center text-xs text-neutral-500">No city data recorded yet.</p>
            ) : (
              cities.map((c, idx) => {
                const rawVal = Number(c[cityMetric]) || 0;
                const widthPct = Math.max(4, Math.round((rawVal / maxCityVal) * 100));
                const formatted =
                  cityMetric === "gmv_tzs"
                    ? formatPrice(rawVal)
                    : `${rawVal} ${cityMetric}`;
                return (
                  <div key={c.city} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="flex h-5 w-5 items-center justify-center rounded-md bg-neutral-100 font-mono text-[10px] font-bold text-neutral-500 dark:bg-zinc-900">
                          {idx + 1}
                        </span>
                        <span className="font-semibold">{c.city}</span>
                        <span className="hidden text-[11px] text-neutral-400 sm:inline">
                          · {c.verified_vehicles}/{c.vehicles} cars verified · {c.users} users
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold tabular-nums">
                        {formatted}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-zinc-800/80">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${widthPct}%` }}
                        transition={{ duration: 0.5, delay: idx * 0.04 }}
                        className={`h-full rounded-full ${
                          idx === 0
                            ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                            : idx === 1
                            ? "bg-gradient-to-r from-blue-500 to-cyan-400"
                            : "bg-[#0A0A0A]/80 dark:bg-white/80"
                        }`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Operational Health Footer Strip */}
          {perf && (
            <div className="mt-5 grid grid-cols-3 gap-2.5 border-t border-neutral-100 pt-4 dark:border-zinc-800">
              <div className="rounded-xl bg-neutral-50 px-3 py-2 dark:bg-zinc-900">
                <p className="text-[10px] text-neutral-500">Fleet Verified</p>
                <p className="font-display text-sm font-bold tabular-nums">{perf.fleet_verified_pct}%</p>
              </div>
              <div className="rounded-xl bg-neutral-50 px-3 py-2 dark:bg-zinc-900">
                <p className="text-[10px] text-neutral-500">Completion Rate</p>
                <p className="font-display text-sm font-bold tabular-nums">{perf.completion_rate_pct}%</p>
              </div>
              <div className="rounded-xl bg-neutral-50 px-3 py-2 dark:bg-zinc-900">
                <p className="text-[10px] text-neutral-500">Dispute Rate</p>
                <p
                  className={`font-display text-sm font-bold tabular-nums ${
                    perf.dispute_rate_pct > 5 ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {perf.dispute_rate_pct}%
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ================= ROW 3: BOOKING LIFECYCLE + ACCOUNT & PAYMENT MIX ================= */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Booking Status Distribution */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
                <Layers className="h-4 w-4 text-indigo-500" />
                Booking Lifecycle Distribution
              </h3>
              <p className="mt-0.5 text-[11px] text-neutral-500">
                Click any status to jump to Bookings & Disputes
              </p>
            </div>
          </div>

          {/* Stacked proportional bar */}
          <div className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-zinc-800">
            {(analytics.booking_statuses || []).map((b) =>
              b.pct > 0 ? (
                <div
                  key={b.status}
                  style={{ width: `${b.pct}%` }}
                  title={`${b.status}: ${b.count} (${b.pct}%)`}
                  className={`${BOOKING_COLORS[b.status] || "bg-neutral-400"} h-full transition-all`}
                />
              ) : null
            )}
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {(analytics.booking_statuses || []).map((b) => (
              <button
                key={b.status}
                type="button"
                onClick={() => onSelectBookingStatus?.(b.status)}
                className="rounded-xl border border-neutral-100 bg-neutral-50/70 p-3 text-left transition-colors hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-white cursor-pointer"
              >
                <div className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${BOOKING_COLORS[b.status] || "bg-neutral-400"}`} />
                  <span className="truncate font-mono text-[10px] font-bold uppercase text-neutral-500">
                    {b.status.replace(/_/g, " ")}
                  </span>
                </div>
                <p className="mt-1.5 font-display text-lg font-bold tabular-nums">
                  {b.count}
                  <span className="ml-1.5 text-[10px] font-medium text-neutral-400">{b.pct}%</span>
                </p>
                <p className="mt-0.5 truncate text-[10px] tabular-nums text-neutral-500">
                  {formatPrice(b.gmv_tzs)}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Account Composition & Payment Rails */}
        <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-6">
          <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
            <CreditCard className="h-4 w-4 text-emerald-500" />
            Account Roles & Payment Rail Volume
          </h3>
          <p className="mt-0.5 text-[11px] text-neutral-500">
            User ecosystem mix and Tanzania payment channel distribution
          </p>

          {/* Role Composition Ribbon */}
          <div className="mt-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-500">
              <span>Account Composition</span>
              <span>{cov?.total_users ?? 0} total</span>
            </div>
            <div className="mt-1.5 flex h-3 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-zinc-800">
              {(analytics.account_types || []).map((a) =>
                a.pct > 0 ? (
                  <div
                    key={a.type}
                    style={{ width: `${a.pct}%` }}
                    title={`${a.label}: ${a.count} (${a.pct}%)`}
                    className={`${ROLE_COLORS[a.type] || "bg-neutral-400"} h-full`}
                  />
                ) : null
              )}
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(analytics.account_types || []).map((a) => (
                <div
                  key={a.type}
                  className="rounded-lg bg-neutral-50 px-2.5 py-2 dark:bg-zinc-900"
                >
                  <div className="flex items-center gap-1.5 text-[10px] text-neutral-500">
                    <span className={`h-2 w-2 rounded-full ${ROLE_COLORS[a.type] || "bg-neutral-400"}`} />
                    <span className="truncate">{a.label.split(" ")[0]}</span>
                  </div>
                  <p className="mt-0.5 font-display text-sm font-bold tabular-nums">
                    {a.count} <span className="text-[10px] font-normal text-neutral-400">({a.pct}%)</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Payment Rails Breakdown */}
          <div className="mt-5 border-t border-neutral-100 pt-4 dark:border-zinc-800">
            <p className="text-[11px] font-semibold text-neutral-500">Payment Channel Share</p>
            {analytics.payment_methods.length === 0 ? (
              <p className="mt-2 text-xs text-neutral-400">No settled payment rails yet.</p>
            ) : (
              <div className="mt-2.5 space-y-2.5">
                {analytics.payment_methods.slice(0, 4).map((pm) => (
                  <div key={pm.method} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">
                        {pm.method.replace(/_/g, " ")}{" "}
                        <span className="text-[11px] text-neutral-400">({pm.count})</span>
                      </span>
                      <span className="font-mono text-[11px] font-semibold tabular-nums">
                        {formatPrice(pm.amount_tzs)} · {pm.pct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-zinc-800">
                      <div
                        style={{ width: `${Math.max(4, pm.pct)}%` }}
                        className="h-full rounded-full bg-[#0A0A0A] dark:bg-white"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact executive KYC visual summary strip shown at the top of the Users & KYC tab
 */
export function UserKycMiniGraphs({
  analytics,
  pendingCount,
  liveConnected,
}: {
  analytics: AdminAnalyticsData | null;
  pendingCount: number;
  liveConnected: boolean;
}) {
  const cov = analytics?.credential_coverage;
  const total = cov?.total_users || 0;
  const verPct = cov?.verification_rate_pct ?? 0;
  const ringR = 26;
  const ringCirc = 2 * Math.PI * ringR;
  const ringDash = (verPct / 100) * ringCirc;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {/* 1. Verification Rate Radial Gauge */}
      <div className="flex items-center gap-4 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="relative h-16 w-16 shrink-0">
          <svg viewBox="0 0 68 68" className="h-full w-full -rotate-90">
            <circle
              cx="34"
              cy="34"
              r={ringR}
              fill="none"
              className="stroke-neutral-100 dark:stroke-zinc-800"
              strokeWidth={7}
            />
            <circle
              cx="34"
              cy="34"
              r={ringR}
              fill="none"
              stroke="#10b981"
              strokeWidth={7}
              strokeDasharray={`${ringDash} ${ringCirc}`}
              strokeLinecap="round"
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center font-display text-xs font-bold tabular-nums">
            {Math.round(verPct)}%
          </span>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            KYC Verification Rate
          </p>
          <p className="mt-0.5 font-display text-lg font-bold tabular-nums">
            {cov?.verified_count ?? 0} / {total}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-neutral-500">
            <Clock className="h-3 w-3 text-amber-500" />
            <strong className="text-amber-600 dark:text-amber-400">{pendingCount}</strong> awaiting review
          </p>
        </div>
      </div>

      {/* 2. NIDA & Driving Licence Submission Bars */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
            <FileCheck2 className="h-3.5 w-3.5 text-blue-500" />
            NIDA & Licence Coverage
          </p>
          <span
            className={`inline-flex items-center gap-1 text-[10px] font-semibold ${
              liveConnected ? "text-emerald-600 dark:text-emerald-400" : "text-neutral-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                liveConnected ? "bg-emerald-500 animate-pulse" : "bg-neutral-400"
              }`}
            />
            {liveConnected ? "Live" : "Syncing"}
          </span>
        </div>
        <div className="mt-3 space-y-2">
          {[
            { label: "NIDA / Passport", val: cov?.with_nida ?? 0, color: "bg-emerald-500" },
            { label: "Driving Licence", val: cov?.with_licence ?? 0, color: "bg-blue-500" },
            { label: "TRA TIN (Fleet)", val: cov?.with_tin ?? 0, color: "bg-violet-500" },
          ].map((item) => {
            const p = total > 0 ? Math.round((item.val / total) * 100) : 0;
            return (
              <div key={item.label} className="flex items-center gap-2 text-[11px]">
                <span className="w-28 shrink-0 truncate text-neutral-500">{item.label}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-neutral-100 dark:bg-zinc-800">
                  <div style={{ width: `${p}%` }} className={`h-full rounded-full ${item.color}`} />
                </div>
                <span className="w-9 text-right font-mono font-semibold tabular-nums">{item.val}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3. Account Mix Breakdown */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
          <Users className="h-3.5 w-3.5 text-indigo-500" />
          Account Role Distribution
        </p>
        <div className="mt-3 flex h-2.5 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-zinc-800">
          {(analytics?.account_types || []).map((a) =>
            a.pct > 0 ? (
              <div
                key={a.type}
                style={{ width: `${a.pct}%` }}
                className={`${ROLE_COLORS[a.type] || "bg-neutral-400"} h-full`}
              />
            ) : null
          )}
        </div>
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
          {(analytics?.account_types || []).map((a) => (
            <div key={a.type} className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-neutral-500">
                <span className={`h-2 w-2 rounded-full ${ROLE_COLORS[a.type] || "bg-neutral-400"}`} />
                {a.label.split(" ")[0]}
              </span>
              <span className="font-mono font-semibold tabular-nums">{a.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
