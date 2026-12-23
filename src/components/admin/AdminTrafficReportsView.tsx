"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Eye,
  UserPlus,
  Users,
  TrendingUp,
  Monitor,
  Smartphone,
  Tablet,
  FileSpreadsheet,
  FileJson,
  Printer,
  Download,
  Loader2,
  BarChart3,
  Globe,
} from "lucide-react";
import { apiFetch, getApiUrl } from "@/lib/api";

export interface TrafficSummary {
  total_visits_all_time: number;
  unique_visitors_all_time: number;
  total_accounts_all_time: number;
  period_visits: number;
  period_unique_visitors: number;
  period_accounts_created: number;
  period_conversion_pct: number;
  today_visits: number;
  today_unique_visitors: number;
  today_signups: number;
}

export interface TrafficTimeseriesPoint {
  date: string;
  end_date?: string;
  label: string;
  visits: number;
  unique_visitors: number;
  accounts_created: number;
  authenticated_visits: number;
}

export interface AdminTrafficData {
  range_days: number;
  summary: TrafficSummary;
  timeseries: TrafficTimeseriesPoint[];
  top_pages: Array<{ path: string; visits: number }>;
  devices: Array<{ device: string; count: number; pct: number }>;
}

interface GeneratedReportPayload {
  title: string;
  report_type: string;
  generated_at: string;
  generated_by: string;
  range_days: number;
  summary: Record<string, string | number | boolean>;
  row_count: number;
  rows: Array<Record<string, unknown>>;
}

function buildSmoothCurve(pts: Array<{ x: number; y: number }>): string {
  if (!pts.length) return "";
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i === 0 ? i : i - 1];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

/**
 * Reusable Interactive Visitors vs. Account Creations Graph (used in both Command Overview & Visitors submenu)
 */
export function VisitorsVsSignupsGraph({
  traffic,
  rangeDays,
  onRangeChange,
  compact = false,
}: {
  traffic: AdminTrafficData | null;
  rangeDays: number;
  onRangeChange: (days: number) => void;
  compact?: boolean;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const series = traffic?.timeseries || [];
  const sum = traffic?.summary;

  const w = 760;
  const h = compact ? 210 : 245;
  const padL = 46;
  const padR = 18;
  const padT = 18;
  const padB = 28;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const geo = useMemo(() => {
    if (!series.length) {
      return {
        visitPts: [] as Array<{ x: number; y: number }>,
        uniquePts: [] as Array<{ x: number; y: number }>,
        signupBars: [] as Array<{ x: number; y: number; h: number; w: number }>,
        maxVisits: 1,
        maxSignups: 1,
      };
    }
    const maxVisits = Math.max(...series.map((s) => Math.max(s.visits, s.unique_visitors)), 1) * 1.15;
    const maxSignups = Math.max(...series.map((s) => s.accounts_created), 1);
    const stepX = series.length > 1 ? innerW / (series.length - 1) : innerW / 2;
    const barW = Math.max(5, Math.min(20, (innerW / Math.max(series.length, 1)) * 0.42));

    const visitPts = series.map((s, i) => ({
      x: padL + (series.length === 1 ? innerW / 2 : i * stepX),
      y: padT + innerH - (s.visits / maxVisits) * innerH,
    }));
    const uniquePts = series.map((s, i) => ({
      x: padL + (series.length === 1 ? innerW / 2 : i * stepX),
      y: padT + innerH - (s.unique_visitors / maxVisits) * innerH,
    }));
    const signupBars = series.map((s, i) => {
      const cx = padL + (series.length === 1 ? innerW / 2 : i * stepX);
      const bh = (s.accounts_created / maxSignups) * (innerH * 0.55);
      return { x: cx - barW / 2, y: padT + innerH - bh, h: bh, w: barW };
    });

    return { visitPts, uniquePts, signupBars, maxVisits, maxSignups };
  }, [series, innerW, innerH]);

  const visitPath = buildSmoothCurve(geo.visitPts);
  const uniquePath = buildSmoothCurve(geo.uniquePts);
  const visitArea =
    geo.visitPts.length > 0
      ? `${visitPath} L ${geo.visitPts[geo.visitPts.length - 1].x.toFixed(2)} ${(padT + innerH).toFixed(2)} L ${geo.visitPts[0].x.toFixed(2)} ${(padT + innerH).toFixed(2)} Z`
      : "";

  const activePt = hoverIdx !== null && series[hoverIdx] ? series[hoverIdx] : null;
  const activeCoord = hoverIdx !== null && geo.visitPts[hoverIdx] ? geo.visitPts[hoverIdx] : null;
  const labelStep = Math.max(1, Math.ceil(series.length / 7));

  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#111113]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white">
              <Globe className="h-3.5 w-3.5" />
            </span>
            <h3 className="font-display text-base font-semibold tracking-tight">
              Visited Users vs. Accounts Created
            </h3>
          </div>
          <p className="mt-1 text-xs text-neutral-500">
            Total visits, unique visitors, and new account registrations with real-time conversion tracking
          </p>
        </div>

        <div className="flex rounded-full border border-neutral-200 bg-neutral-50 p-0.5 text-[11px] font-semibold dark:border-zinc-800 dark:bg-zinc-900">
          {[7, 14, 30, 90].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onRangeChange(d)}
              className={`rounded-full px-2.5 py-1 cursor-pointer ${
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

      {/* Total Counts KPI Strip */}
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
            <span className="h-2 w-2 rounded-full bg-blue-500" />
            Total Visits (All-Time)
          </p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums">
            {sum?.total_visits_all_time ?? 0}
          </p>
          <p className="text-[10px] text-neutral-400">
            {sum?.today_visits ?? 0} today · {sum?.period_visits ?? 0} in {rangeDays}D
          </p>
        </div>
        <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
            <span className="h-2 w-2 rounded-full bg-indigo-500" />
            Unique Visitors
          </p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums">
            {sum?.unique_visitors_all_time ?? 0}
          </p>
          <p className="text-[10px] text-neutral-400">
            {sum?.today_unique_visitors ?? 0} today · {sum?.period_unique_visitors ?? 0} in {rangeDays}D
          </p>
        </div>
        <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
            <span className="h-2 w-2 rounded-sm bg-emerald-500" />
            Accounts Created
          </p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {sum?.total_accounts_all_time ?? 0}
          </p>
          <p className="text-[10px] text-neutral-400">
            +{sum?.today_signups ?? 0} today · +{sum?.period_accounts_created ?? 0} in {rangeDays}D
          </p>
        </div>
        <div className="rounded-xl border border-neutral-100 bg-neutral-50/80 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
            <TrendingUp className="h-3 w-3 text-emerald-500" />
            Visitor → Signup Rate
          </p>
          <p className="mt-1 font-display text-lg font-bold tabular-nums">
            {sum?.period_conversion_pct ?? 0}%
          </p>
          <p className="text-[10px] text-neutral-400">{rangeDays}D signup conversion</p>
        </div>
      </div>

      {/* Interactive SVG Graph */}
      <div className="relative mt-4 w-full select-none" onMouseLeave={() => setHoverIdx(null)}>
        <svg viewBox={`0 0 ${w} ${h}`} className="h-52 w-full sm:h-60 overflow-visible">
          <defs>
            <linearGradient id="visitAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {[0, 0.25, 0.5, 0.75, 1].map((t, idx) => {
            const y = padT + innerH - t * innerH;
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  x2={w - padR}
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
                  {Math.round(geo.maxVisits * t)}
                </text>
              </g>
            );
          })}

          {/* Accounts Created Emerald Bars */}
          {geo.signupBars.map((b, i) => (
            <rect
              key={`sb-${i}`}
              x={b.x}
              y={b.y}
              width={b.w}
              height={Math.max(0, b.h)}
              rx={3}
              className={hoverIdx === i ? "fill-emerald-500" : "fill-emerald-500/45"}
            />
          ))}

          {/* Visits Area + Line */}
          {visitArea && <path d={visitArea} fill="url(#visitAreaGrad)" />}
          {visitPath && (
            <path d={visitPath} fill="none" stroke="#3b82f6" strokeWidth={2.4} strokeLinecap="round" />
          )}

          {/* Unique Visitors Dashed Line */}
          {uniquePath && (
            <path
              d={uniquePath}
              fill="none"
              stroke="#6366f1"
              strokeWidth={1.8}
              strokeDasharray="4 4"
              strokeLinecap="round"
            />
          )}

          {/* X-axis labels */}
          {series.map((pt, i) => {
            if (i % labelStep !== 0 && i !== series.length - 1) return null;
            const x = geo.visitPts[i]?.x ?? padL;
            return (
              <text
                key={`tx-${i}`}
                x={x}
                y={h - 7}
                textAnchor="middle"
                className="fill-neutral-400 dark:fill-zinc-500 text-[9.5px] font-mono"
              >
                {pt.label}
              </text>
            );
          })}

          {/* Hover Crosshair */}
          {hoverIdx !== null && activeCoord && (
            <g>
              <line
                x1={activeCoord.x}
                x2={activeCoord.x}
                y1={padT}
                y2={padT + innerH}
                className="stroke-neutral-400 dark:stroke-zinc-500"
                strokeDasharray="3 3"
              />
              <circle cx={activeCoord.x} cy={activeCoord.y} r={4.5} fill="#3b82f6" stroke="white" strokeWidth={2} />
            </g>
          )}

          {series.map((_, i) => {
            const colW = innerW / Math.max(series.length, 1);
            const cx = geo.visitPts[i]?.x ?? padL;
            return (
              <rect
                key={`th-${i}`}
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

        {activePt && activeCoord && (
          <div
            className="pointer-events-none absolute top-2 z-20 w-52 rounded-xl border border-neutral-200 bg-white/95 p-3 text-[11px] shadow-xl backdrop-blur-md dark:border-zinc-700 dark:bg-zinc-900/95"
            style={{
              left: activeCoord.x > w * 0.62 ? "auto" : `${Math.min(70, Math.max(6, (activeCoord.x / w) * 100))}%`,
              right: activeCoord.x > w * 0.62 ? "14px" : "auto",
            }}
          >
            <p className="font-mono text-[10px] font-bold uppercase text-neutral-400">{activePt.date}</p>
            <div className="mt-1.5 space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span className="text-neutral-500">Page Visits</span>
                <span className="font-bold text-blue-600 dark:text-blue-400">{activePt.visits}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Unique Visitors</span>
                <span className="font-bold text-indigo-600 dark:text-indigo-400">{activePt.unique_visitors}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Accounts Created</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400">
                  {activePt.accounts_created}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-500">Signed-in Visits</span>
                <span className="font-semibold">{activePt.authenticated_visits}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function AdminTrafficReportsView({
  mode,
  traffic,
  rangeDays,
  onRangeChange,
  token,
}: {
  mode: "traffic" | "reports";
  traffic: AdminTrafficData | null;
  rangeDays: number;
  onRangeChange: (days: number) => void;
  token: string;
}) {
  const [reportType, setReportType] = useState<
    "growth_visitors" | "users_kyc" | "financial_bookings" | "security_audit"
  >("growth_visitors");
  const [reportDays, setReportDays] = useState(30);
  const [generating, setGenerating] = useState(false);
  const [reportData, setReportData] = useState<GeneratedReportPayload | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const generateReportPreview = async () => {
    setGenerating(true);
    setErr(null);
    try {
      const res = await apiFetch<GeneratedReportPayload>(
        `/api/governance/admin/reports/generate?report_type=${reportType}&days=${reportDays}&export_format=json`,
        {},
        token
      );
      setReportData(res);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not generate report");
    } finally {
      setGenerating(false);
    }
  };

  const downloadCsv = async () => {
    setErr(null);
    try {
      const res = await fetch(
        `${getApiUrl()}/api/governance/admin/reports/generate?report_type=${reportType}&days=${reportDays}&export_format=csv`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (!res.ok) throw new Error("Failed to export CSV report");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `rovanta_${reportType}_${reportDays}d.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "CSV download failed");
    }
  };

  const downloadJson = () => {
    if (!reportData) return;
    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rovanta_${reportData.report_type}_${reportData.range_days}d.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printReportPdf = () => {
    if (!reportData) return;
    const win = window.open("", "_blank");
    if (!win) return;
    const cols = reportData.rows.length > 0 ? Object.keys(reportData.rows[0]) : [];
    win.document.write(`
      <html><head><title>${reportData.title}</title>
      <style>
        body { font-family: system-ui, sans-serif; padding: 32px; color: #111; }
        h1 { font-size: 20px; margin-bottom: 4px; }
        .meta { font-size: 12px; color: #555; margin-bottom: 18px; }
        .kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 20px; }
        .kpi { border: 1px solid #ddd; border-radius: 8px; padding: 10px; }
        .kpi small { display: block; font-size: 10px; text-transform: uppercase; color: #666; }
        .kpi strong { font-size: 16px; }
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th, td { border: 1px solid #ddd; padding: 6px 8px; text-align: left; }
        th { background: #f4f4f5; }
      </style></head><body>
      <h1>${reportData.title}</h1>
      <div class="meta">Generated by ${reportData.generated_by} on ${new Date(reportData.generated_at).toLocaleString()} · Rows: ${reportData.row_count}</div>
      <div class="kpis">
        ${Object.entries(reportData.summary)
          .map(([k, v]) => `<div class="kpi"><small>${k.replace(/_/g, " ")}</small><strong>${v}</strong></div>`)
          .join("")}
      </div>
      <table><thead><tr>${cols.map((c) => `<th>${c.replace(/_/g, " ")}</th>`).join("")}</tr></thead>
      <tbody>${reportData.rows
        .map((r) => `<tr>${cols.map((c) => `<td>${String(r[c] ?? "")}</td>`).join("")}</tr>`)
        .join("")}</tbody></table>
      <script>window.print();</script>
      </body></html>
    `);
    win.document.close();
  };

  if (mode === "traffic") {
    const pages = traffic?.top_pages || [];
    const maxPageVisits = Math.max(...pages.map((p) => p.visits), 1);
    const devices = traffic?.devices || [];

    return (
      <div className="space-y-6">
        <VisitorsVsSignupsGraph
          traffic={traffic}
          rangeDays={rangeDays}
          onRangeChange={onRangeChange}
        />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Top Visited Pages Bar Chart */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-7">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
              <Eye className="h-4 w-4 text-blue-500" />
              Most Visited Pages & Routes
            </h3>
            <p className="mt-0.5 text-xs text-neutral-500">
              Real-time anonymous page view distribution across MyRydeLink
            </p>
            <div className="mt-4 space-y-3">
              {pages.length === 0 ? (
                <p className="py-10 text-center text-xs text-neutral-500">
                  Page visit analytics will populate automatically as visitors browse the site.
                </p>
              ) : (
                pages.map((p, idx) => (
                  <div key={p.path} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono font-semibold">{p.path}</span>
                      <span className="font-mono text-[11px] font-bold tabular-nums">
                        {p.visits} visits
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100 dark:bg-zinc-800">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(5, Math.round((p.visits / maxPageVisits) * 100))}%` }}
                        transition={{ delay: idx * 0.04 }}
                        className="h-full rounded-full bg-gradient-to-r from-blue-500 to-indigo-500"
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Device Distribution */}
          <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-5">
            <h3 className="flex items-center gap-2 font-display text-sm font-semibold">
              <BarChart3 className="h-4 w-4 text-emerald-500" />
              Visitor Device Breakdown
            </h3>
            <p className="mt-0.5 text-xs text-neutral-500">Desktop, Mobile, and Tablet traffic mix</p>
            <div className="mt-5 space-y-3.5">
              {devices.map((d) => {
                const Icon =
                  d.device === "mobile" ? Smartphone : d.device === "tablet" ? Tablet : Monitor;
                return (
                  <div
                    key={d.device}
                    className="rounded-xl border border-neutral-100 bg-neutral-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 font-semibold capitalize">
                        <Icon className="h-4 w-4 text-neutral-500" />
                        {d.device}
                      </span>
                      <span className="font-mono font-bold tabular-nums">
                        {d.count} ({d.pct}%)
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200 dark:bg-zinc-800">
                      <div
                        style={{ width: `${Math.max(2, d.pct)}%` }}
                        className="h-full rounded-full bg-[#0A0A0A] dark:bg-white"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // REPORT GENERATOR MODE
  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              Executive Report Generator
            </h2>
            <p className="mt-1 text-xs text-neutral-500">
              Generate real-time auditable reports in CSV, JSON, or printable PDF format. Every report
              export is logged in the immutable audit trail.
            </p>
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              id: "growth_visitors" as const,
              title: "Visitors & Signups",
              desc: "Daily visits, unique visitors, accounts created & conversion rate",
              icon: UserPlus,
            },
            {
              id: "users_kyc" as const,
              title: "Users & KYC Compliance",
              desc: "Account verification statuses, NIDA/DL/Insurance/LATRA coverage & roles",
              icon: Users,
            },
            {
              id: "financial_bookings" as const,
              title: "Financials & Bookings",
              desc: "GMV revenue, commissions, security deposits, payment methods & disputes",
              icon: FileSpreadsheet,
            },
            {
              id: "security_audit" as const,
              title: "OWASP Security Audit",
              desc: "Posture score, blocked DDoS/XSS/SQLi/SSRF probes & encryption status",
              icon: BarChart3,
            },
          ].map((card) => {
            const Icon = card.icon;
            const active = reportType === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setReportType(card.id)}
                className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border-neutral-200 bg-neutral-50 hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <p className="mt-2 font-display text-xs font-bold">{card.title}</p>
                <p className={`mt-1 text-[11px] ${active ? "opacity-80" : "text-neutral-500"}`}>
                  {card.desc}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-neutral-100 pt-4 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-xs">
            <span className="font-semibold text-neutral-500">Timeframe:</span>
            {[7, 30, 90, 365].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setReportDays(d)}
                className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${
                  reportDays === d
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border border-neutral-200 dark:border-zinc-800"
                }`}
              >
                {d === 365 ? "1 Year" : `${d} Days`}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={generating}
              onClick={generateReportPreview}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              {generating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <BarChart3 className="h-3.5 w-3.5" />}
              Generate Report
            </button>
            <button
              type="button"
              onClick={downloadCsv}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" /> Export CSV
            </button>
            {reportData && (
              <>
                <button
                  type="button"
                  onClick={downloadJson}
                  className="inline-flex items-center gap-1.5 rounded-full border border-neutral-300 px-4 py-2 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 cursor-pointer"
                >
                  <FileJson className="h-3.5 w-3.5" /> JSON
                </button>
                <button
                  type="button"
                  onClick={printReportPdf}
                  className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" /> Print / Save PDF
                </button>
              </>
            )}
          </div>
        </div>

        {err && <p className="mt-3 text-xs font-semibold text-rose-600">{err}</p>}
      </div>

      {/* Live Generated Report Preview */}
      {reportData && (
        <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-100 pb-4 dark:border-zinc-800">
            <div>
              <h3 className="font-display text-base font-bold">{reportData.title}</h3>
              <p className="text-[11px] text-neutral-500">
                Generated by {reportData.generated_by} · {new Date(reportData.generated_at).toLocaleString()} ·{" "}
                {reportData.row_count} record(s)
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {Object.entries(reportData.summary).map(([k, v]) => (
              <div
                key={k}
                className="rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <p className="text-[10px] uppercase tracking-wider text-neutral-500">
                  {k.replace(/_/g, " ")}
                </p>
                <p className="mt-1 font-display text-base font-bold tabular-nums">{String(v)}</p>
              </div>
            ))}
          </div>

          {reportData.rows.length > 0 && (
            <div className="mt-5 overflow-x-auto rounded-xl border border-neutral-200 dark:border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                  <tr>
                    {Object.keys(reportData.rows[0]).map((col) => (
                      <th key={col} className="px-3 py-2.5 whitespace-nowrap">
                        {col.replace(/_/g, " ")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                  {reportData.rows.slice(0, 40).map((row, idx) => (
                    <tr key={idx}>
                      {Object.keys(reportData.rows[0]).map((col) => (
                        <td key={col} className="px-3 py-2 whitespace-nowrap font-mono text-[11px]">
                          {String(row[col] ?? "—")}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
