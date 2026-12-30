"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Activity,
  Users,
  Car,
  Scale,
  Megaphone,
  Sliders,
  ScrollText,
  ShieldCheck,
  ShieldAlert,
  CheckCircle2,
  Coins,
  XCircle,
  Lock,
  Unlock,
  Trash2,
  Search,
  Sun,
  Moon,
  LogOut,
  RefreshCw,
  Server,
  Database,
  Radio,
  Cpu,
  AlertTriangle,
  ExternalLink,
  Send,
  Eye,
  Clock,
  IdCard,
  Sparkles,
  Wifi,
  WifiOff,
  ChevronDown,
  ChevronRight,
  BadgeCheck,
  BarChart3,
  FileSpreadsheet,
  FileText,
  Globe,
  Headphones,
  KeyRound,
  UserCheck,
  UserCog,
} from "lucide-react";
import { apiFetch, getApiUrl, resolveMediaUrl } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { BrandLogo } from "@/components/BrandLogo";
import { useI18n } from "@/lib/i18n";
import { useCurrency } from "@/lib/currency";
import { useTheme } from "@/lib/theme";
import { playChime } from "@/lib/realtime";
import {
  ALL_VEHICLE_CATEGORIES,
  VEHICLE_CATEGORY_GROUPS,
} from "@/lib/vehicleCategories";
import {
  AdminAnalyticsCharts,
  UserKycMiniGraphs,
  type AdminAnalyticsData,
} from "@/components/admin/AdminAnalyticsCharts";
import {
  UserVerificationDrawer,
  statusPillClasses,
  type AdminUserPatchPayload,
  type AdminUserRow,
} from "@/components/admin/UserVerificationDrawer";
import {
  VERIFICATION_SUBMENUS,
  VerificationQueueView,
  type VerificationCountsByType,
  type VerificationDocRecord,
  type VerificationDocTypeKey,
  type VerificationReviewStatus,
} from "@/components/admin/VerificationQueueView";
import {
  AdminTrafficReportsView,
  VisitorsVsSignupsGraph,
  type AdminTrafficData,
} from "@/components/admin/AdminTrafficReportsView";
import {
  AdminSecurityGovernanceView,
  type LegalAdminData,
  type SecurityOverviewData,
} from "@/components/admin/AdminSecurityGovernanceView";
import {
  AdminSupportManagementView,
  type AdminSupportOverview,
  type SupportAgentRow,
} from "@/components/admin/AdminSupportManagementView";
import { AdminAiMonitoringView } from "@/components/admin/AdminAiMonitoringView";
import { AdminAiBuilderPanel } from "@/components/admin/AdminAiBuilderPanel";
import { AdminOtpCenterView } from "@/components/admin/AdminOtpCenterView";
import { AdminProDriversPanel } from "@/components/admin/AdminProDriversPanel";
import { AdminMonetizationView } from "@/components/admin/AdminMonetizationView";

type AdminTab =
  | "overview"
  | "traffic"
  | "reports"
  | "verification"
  | "users"
  | "otp_center"
  | "vehicles"
  | "bookings"
  | "pro_drivers"
  | "support_tickets"
  | "support_team"
  | "security"
  | "rbac"
  | "legal"
  | "finance"
  | "finance_plans"
  | "finance_rules"
  | "broadcast"
  | "ai_monitoring"
  | "ai_website_builder"
  | "settings"
  | "audit";

interface AdminOverviewData {
  kpis: {
    users_total: number;
    users_pending: number;
    users_suspended: number;
    business_accounts: number;
    vehicles_total: number;
    vehicles_live: number;
    vehicles_unverified: number;
    vehicles_locked: number;
    bookings_total: number;
    bookings_active: number;
    bookings_disputed: number;
    bookings_completed: number;
    gmv_tzs: number;
    platform_revenue_tzs: number;
    deposits_held_tzs: number;
    chat_messages_total: number;
  };
  infrastructure: {
    postgres: boolean;
    redis: boolean;
    fastapi: boolean;
    phoenix_chat: { status?: string; uptime_seconds?: number; engine?: string };
  };
  settings: PlatformSettings;
  recent_audit_logs: AuditLogRow[];
}

interface AdminVehicleRow {
  id: string;
  slug: string;
  title: string;
  plate_number: string;
  city: string;
  category: string;
  operating_zone: string;
  cross_border_allowed: boolean;
  daily_rate_tzs: number;
  deposit_tzs: number;
  image_url: string;
  insurance_type: string;
  insurance_expires_at?: string | null;
  latra_expires_at?: string | null;
  roadworthiness_expires_at?: string | null;
  is_verified: boolean;
  is_available: boolean;
  auto_locked_reason?: string | null;
  views_count: number;
  trips_count: number;
  rating_avg: number;
  owner_name: string;
  owner_email: string;
}

interface AdminBookingRow {
  id: string;
  booking_ref: string;
  vehicle_title: string;
  plate_number: string;
  renter_name: string;
  owner_name: string;
  start_date: string;
  end_date: string;
  pickup_city: string;
  dropoff_city: string;
  payment_method: string;
  corporate_lpo_ref?: string | null;
  base_amount_tzs: number;
  deposit_tzs: number;
  total_amount_tzs: number;
  status: string;
  deposit_status: string;
  deposit_deducted_tzs: number;
  dispute_reason?: string | null;
  dispute_resolution?: string | null;
  agreement_hash?: string | null;
  receipt_number?: string | null;
  transaction_ref?: string | null;
  fines: Array<Record<string, unknown>>;
  has_handover_inspection: boolean;
  has_return_inspection: boolean;
  created_at?: string | null;
}

interface AdminVehicleCategory {
  id: string;
  label: string;
  group: string;
  desc: string;
}

interface PlatformSettings {
  individual_commission_pct: number;
  fleet_pro_commission_pct: number;
  enterprise_commission_pct: number;
  efine_reconciliation_days: number;
  min_deposit_tzs: number;
  auto_lock_expired_compliance: boolean;
  maintenance_mode: boolean;
  vehicle_categories: AdminVehicleCategory[];
}

interface AuditLogRow {
  id: string;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  created_at?: string | null;
}

interface LiveKycAlert {
  user_id: string;
  doc_id?: string;
  doc_type?: string;
  doc_label?: string;
  document_number?: string;
  full_name: string;
  email: string;
  nida_or_passport?: string | null;
  driving_licence_no?: string | null;
  tin_number?: string | null;
  submitted_fields?: string[];
  receivedAt: string;
}

interface AdminVerificationsListResponse {
  total_pending_all: number;
  counts_by_type: VerificationCountsByType;
  items: VerificationDocRecord[];
}

function daysUntil(dateStr?: string | null): number | null {
  if (!dateStr) return null;
  return Math.ceil((new Date(dateStr).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function timeAgo(iso?: string | null): string {
  if (!iso) return "";
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return "just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

function effectiveUserStatus(u: AdminUserRow): string {
  return u.account_verified === false ? "SUSPENDED" : u.verification_status;
}

export default function AdminPanelPage() {
  const router = useRouter();
  const { user, token, loading: authLoading, logout } = useAuth();
  const { lang, setLang } = useI18n();
  const { currency, setCurrency, formatPrice } = useCurrency();
  const { theme, toggleTheme } = useTheme();

  const [tab, setTab] = useState<AdminTab>("overview");
  const [verificationMenuOpen, setVerificationMenuOpen] = useState(false);
  const [analyticsMenuOpen, setAnalyticsMenuOpen] = useState(false);
  const [supportMenuOpen, setSupportMenuOpen] = useState(false);
  const [securityMenuOpen, setSecurityMenuOpen] = useState(false);
  const [financeMenuOpen, setFinanceMenuOpen] = useState(false);
  const [activeDocType, setActiveDocType] = useState<VerificationDocTypeKey>("nida");
  const [verificationDocs, setVerificationDocs] = useState<VerificationDocRecord[]>([]);
  const [verificationCounts, setVerificationCounts] = useState<VerificationCountsByType>({});
  const [totalPendingDocs, setTotalPendingDocs] = useState(0);
  const [highlightedDocId, setHighlightedDocId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  // Real-time synchronization state
  const [liveConnected, setLiveConnected] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [liveKycAlert, setLiveKycAlert] = useState<LiveKycAlert | null>(null);
  const [highlightedUserId, setHighlightedUserId] = useState<string | null>(null);

  // Data state
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(null);
  const [analyticsDays, setAnalyticsDays] = useState<number>(30);
  const [traffic, setTraffic] = useState<AdminTrafficData | null>(null);
  const [trafficDays, setTrafficDays] = useState<number>(30);
  const [securityData, setSecurityData] = useState<SecurityOverviewData | null>(null);
  const [legalData, setLegalData] = useState<LegalAdminData | null>(null);
  const [supportOverview, setSupportOverview] = useState<AdminSupportOverview | null>(null);
  const [supportAgents, setSupportAgents] = useState<SupportAgentRow[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [vehicles, setVehicles] = useState<AdminVehicleRow[]>([]);
  const [bookings, setBookings] = useState<AdminBookingRow[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRow[]>([]);
  const [cfg, setCfg] = useState<PlatformSettings>({
    individual_commission_pct: 10,
    fleet_pro_commission_pct: 6,
    enterprise_commission_pct: 3,
    efine_reconciliation_days: 14,
    min_deposit_tzs: 250000,
    auto_lock_expired_compliance: true,
    maintenance_mode: false,
    vehicle_categories: ALL_VEHICLE_CATEGORIES.map((c) => ({ ...c })),
  });

  const [newCatId, setNewCatId] = useState("");
  const [newCatLabel, setNewCatLabel] = useState("");
  const [newCatGroup, setNewCatGroup] = useState<string>(VEHICLE_CATEGORY_GROUPS[0]);
  const [newCatDesc, setNewCatDesc] = useState("");

  // Filters
  const [userSearch, setUserSearch] = useState("");
  const [userStatusFilter, setUserStatusFilter] = useState("ALL");
  const [userTypeFilter, setUserTypeFilter] = useState("ALL");
  const [vehicleSearch, setVehicleSearch] = useState("");
  const [vehicleFilter, setVehicleFilter] = useState("ALL");
  const [bookingFilter, setBookingFilter] = useState("ALL");
  const [auditEntityFilter, setAuditEntityFilter] = useState("ALL");

  // User KYC Review & Edit Drawer
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [deleteTargetUser, setDeleteTargetUser] = useState<AdminUserRow | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);

  // Inline modals / drawers
  const [lockVehicleId, setLockVehicleId] = useState<string | null>(null);
  const [lockReason, setLockReason] = useState("");

  const [disputeBooking, setDisputeBooking] = useState<AdminBookingRow | null>(null);
  const [disputeAction, setDisputeAction] = useState<"freeze" | "resolve" | "cancel">("resolve");
  const [disputeDeduct, setDisputeDeduct] = useState(0);
  const [disputeNotes, setDisputeNotes] = useState("");

  // Broadcast form
  const [bcTarget, setBcTarget] = useState<"all" | "owners" | "renters" | "user">("all");
  const [bcUserId, setBcUserId] = useState("");
  const [bcTitle, setBcTitle] = useState("");
  const [bcBody, setBcBody] = useState("");
  const [sendingBc, setSendingBc] = useState(false);

  const [savingSettings, setSavingSettings] = useState(false);

  const analyticsDaysRef = useRef(analyticsDays);
  analyticsDaysRef.current = analyticsDays;
  const trafficDaysRef = useRef(trafficDays);
  trafficDaysRef.current = trafficDays;

  // Allow deep links like /admin?tab=security or /admin?tab=verification&doc=nida
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const t = params.get("tab") as AdminTab | null;
    const docParam = params.get("doc");
    if (
      t &&
      [
        "overview",
        "traffic",
        "reports",
        "verification",
        "users",
        "otp_center",
        "vehicles",
        "bookings",
        "pro_drivers",
        "support_tickets",
        "support_team",
        "security",
        "rbac",
        "legal",
        "broadcast",
        "ai_monitoring",
        "ai_website_builder",
        "settings",
        "audit",
      ].includes(t)
    ) {
      setTab(t);
    }
    if (docParam && VERIFICATION_SUBMENUS.some((m) => m.key === docParam)) {
      setActiveDocType(docParam);
    }
  }, []);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    setErrMsg(null);
    setTimeout(() => setToast(null), 4200);
  }, []);

  const loadAnalytics = useCallback(
    async (days = analyticsDaysRef.current) => {
      if (!token || !user?.is_admin) return;
      try {
        const data = await apiFetch<AdminAnalyticsData>(
          `/api/admin/analytics?days=${days}`,
          {},
          token
        );
        setAnalytics(data);
      } catch {
        // non-fatal
      }
    },
    [token, user?.is_admin]
  );

  const loadTraffic = useCallback(
    async (days = trafficDaysRef.current) => {
      if (!token || !user?.is_admin) return;
      try {
        const res = await apiFetch<AdminTrafficData>(
          `/api/governance/admin/traffic?days=${days}`,
          {},
          token
        );
        setTraffic(res);
      } catch {
        // non-fatal
      }
    },
    [token, user?.is_admin]
  );

  const loadAll = useCallback(async () => {
    if (!token || !user?.is_admin) return;
    setRefreshing(true);
    try {
      const [
        ov,
        an,
        uList,
        vList,
        bList,
        logs,
        verifRes,
        trfRes,
        secRes,
        legRes,
        supOv,
        supAg,
      ] = await Promise.all([
        apiFetch<AdminOverviewData>("/api/admin/overview", {}, token),
        apiFetch<AdminAnalyticsData>(`/api/admin/analytics?days=${analyticsDaysRef.current}`, {}, token),
        apiFetch<AdminUserRow[]>("/api/admin/users", {}, token),
        apiFetch<AdminVehicleRow[]>("/api/admin/vehicles", {}, token),
        apiFetch<AdminBookingRow[]>("/api/admin/bookings", {}, token),
        apiFetch<AuditLogRow[]>("/api/admin/audit-logs?limit=120", {}, token),
        apiFetch<AdminVerificationsListResponse>("/api/verifications/admin/list", {}, token),
        apiFetch<AdminTrafficData>(`/api/governance/admin/traffic?days=${trafficDaysRef.current}`, {}, token).catch(() => null),
        apiFetch<SecurityOverviewData>("/api/governance/admin/security/overview", {}, token).catch(() => null),
        apiFetch<LegalAdminData>("/api/governance/admin/legal", {}, token).catch(() => null),
        apiFetch<AdminSupportOverview>("/api/support/tickets", {}, token).catch(() => null),
        apiFetch<SupportAgentRow[]>("/api/support/agents", {}, token).catch(() => []),
      ]);
      setOverview(ov);
      setAnalytics(an);
      if (ov.settings) {
        setCfg({
          ...ov.settings,
          vehicle_categories:
            ov.settings.vehicle_categories?.length
              ? ov.settings.vehicle_categories
              : ALL_VEHICLE_CATEGORIES.map((c) => ({ ...c })),
        });
      }
      setUsers(uList);
      setVehicles(vList);
      setBookings(bList);
      setAuditLogs(logs);
      setVerificationDocs(verifRes.items || []);
      setVerificationCounts(verifRes.counts_by_type || {});
      setTotalPendingDocs(verifRes.total_pending_all || 0);
      if (trfRes) setTraffic(trfRes);
      if (secRes) setSecurityData(secRes);
      if (legRes) setLegalData(legRes);
      if (supOv) setSupportOverview(supOv);
      setSupportAgents(supAg || []);
      setLastSyncTime(new Date().toLocaleTimeString());
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Failed to load admin telemetry");
    } finally {
      setRefreshing(false);
    }
  }, [token, user?.is_admin]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth?next=/admin");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Refetch analytics when timeframe changes
  useEffect(() => {
    if (token && user?.is_admin) {
      loadAnalytics(analyticsDays);
    }
  }, [analyticsDays, token, user?.is_admin, loadAnalytics]);

  // Refetch visitor/signup traffic graph when timeframe changes
  useEffect(() => {
    if (token && user?.is_admin) {
      loadTraffic(trafficDays);
    }
  }, [trafficDays, token, user?.is_admin, loadTraffic]);

  // Real-time Server-Sent Events (SSE) using Scoped Ephemeral Ticket (Zero JWT-in-URL leakage!)
  useEffect(() => {
    if (!token || !user?.is_admin) return;
    let active = true;
    let es: EventSource | null = null;

    (async () => {
      try {
        const tRes = await apiFetch<{ ticket: string }>(
          "/api/auth/realtime-ticket",
          { method: "POST", body: JSON.stringify({ scope: "admin_stream" }) },
          token
        );
        if (!active) return;
        const url = `${getApiUrl()}/api/admin/stream?ticket=${encodeURIComponent(tRes.ticket)}`;
        es = new EventSource(url);

        es.addEventListener("connected", () => {
          setLiveConnected(true);
          setLastSyncTime(new Date().toLocaleTimeString());
        });

        es.onopen = () => {
          setLiveConnected(true);
        };

        es.onerror = () => {
          setLiveConnected(false);
        };

        es.addEventListener("kyc_submitted", (ev: MessageEvent) => {
          try {
            const parsed = JSON.parse(ev.data) as { data?: LiveKycAlert };
            const d = parsed?.data;
            if (d) {
              playChime();
              setLiveKycAlert({
                ...d,
                receivedAt: new Date().toLocaleTimeString(),
              });
              setHighlightedUserId(d.user_id);
              if (d.doc_id) {
                setHighlightedDocId(d.doc_id);
                setTimeout(() => setHighlightedDocId(null), 12000);
              }
              setTimeout(() => setHighlightedUserId(null), 12000);
            }
          } catch {
            // ignore
          }
          loadAll();
        });

        const handleLiveSyncEvent = () => {
          setLastSyncTime(new Date().toLocaleTimeString());
          loadAll();
        };
        es.addEventListener("security_alert", handleLiveSyncEvent);
        es.addEventListener("support_ticket_created", handleLiveSyncEvent);
        es.addEventListener("support_live_request", (ev: MessageEvent) => {
          try {
            const parsed = JSON.parse(ev.data) as {
              data?: { user_name?: string; email?: string; agent_name?: string };
            };
            const d = parsed?.data;
            if (d?.user_name) {
              playChime();
              notify(
                `Live support requested by ${d.user_name}${d.email ? ` (${d.email})` : ""}. Open Support → Live Support to chat in real time.`
              );
            }
          } catch {
            // ignore malformed event
          }
          setLastSyncTime(new Date().toLocaleTimeString());
          loadAll();
        });
        es.addEventListener("verification_doc_updated", handleLiveSyncEvent);
        es.addEventListener("user_updated", handleLiveSyncEvent);
        es.addEventListener("user_registered", handleLiveSyncEvent);
        es.addEventListener("vehicle_updated", handleLiveSyncEvent);
        es.addEventListener("booking_updated", handleLiveSyncEvent);
      } catch {
        setLiveConnected(false);
      }
    })();

    return () => {
      active = false;
      es?.close();
      setLiveConnected(false);
    };
  }, [token, user?.is_admin, loadAll, notify]);

  const reviewVerificationDoc = async (
    doc: VerificationDocRecord,
    status: VerificationReviewStatus,
    adminNote: string,
    checklist?: Record<string, boolean>
  ) => {
    if (!token) return;
    try {
      await apiFetch(
        `/api/verifications/admin/${doc.id}/review`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status,
            admin_note: adminNote,
            verification_checklist: checklist,
          }),
        },
        token
      );
      if (liveKycAlert?.doc_id === doc.id && status === "VERIFIED") {
        setLiveKycAlert(null);
      }
      notify(`${doc.doc_label} (#${doc.document_number}) → ${status.replace(/_/g, " ")} (synced live)`);
      await loadAll();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Verification review failed");
    }
  };

  // Admin Mutations
  const updateUser = async (u: AdminUserRow, patch: AdminUserPatchPayload) => {
    if (!token) return;
    try {
      const updated = await apiFetch<AdminUserRow>(
        `/api/admin/users/${u.id}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        },
        token
      );
      setUsers((prev) =>
        prev.map((row) => (row.id === u.id ? { ...row, ...updated } : row))
      );
      if (liveKycAlert?.user_id === u.id && patch.verification_status === "VERIFIED") {
        setLiveKycAlert(null);
      }
      notify(
        patch.reopen_account_verification
          ? `${u.full_name} unsuspended — new OTP sent live (2-minute window)`
          : patch.verification_status
            ? `${u.full_name} → ${patch.verification_status.replace(/_/g, " ")} (synced live)`
            : `Updated ${u.full_name} details`
      );
      await loadAll();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "User update failed");
    }
  };

  const confirmDeleteUser = async () => {
    if (!token || !deleteTargetUser) return;
    setDeletingUser(true);
    try {
      await apiFetch<{ ok: boolean }>(
        `/api/admin/users/${deleteTargetUser.id}`,
        { method: "DELETE" },
        token
      );
      const removed = deleteTargetUser;
      setUsers((prev) => prev.filter((row) => row.id !== removed.id));
      if (selectedUserId === removed.id) setSelectedUserId(null);
      setDeleteTargetUser(null);
      notify(`Deleted user ${removed.full_name} (${removed.email})`);
      await loadAll();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Failed to delete user");
    } finally {
      setDeletingUser(false);
    }
  };

  const updateVehicle = async (
    vId: string,
    patch: { is_verified?: boolean; is_available?: boolean; auto_locked_reason?: string }
  ) => {
    if (!token) return;
    try {
      await apiFetch(
        `/api/admin/vehicles/${vId}`,
        {
          method: "PATCH",
          body: JSON.stringify(patch),
        },
        token
      );
      setLockVehicleId(null);
      setLockReason("");
      notify("Vehicle compliance status updated");
      await loadAll();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Vehicle action failed");
    }
  };

  const deleteVehicle = async (v: AdminVehicleRow) => {
    if (!token) return;
    if (!window.confirm(`Permanently remove "${v.title}" (${v.plate_number})?`)) return;
    try {
      await apiFetch(`/api/admin/vehicles/${v.id}`, { method: "DELETE" }, token);
      notify(`Deleted listing ${v.plate_number}`);
      await loadAll();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Delete failed");
    }
  };

  const submitDisputeAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !disputeBooking) return;
    try {
      await apiFetch(
        `/api/admin/bookings/${disputeBooking.id}/dispute`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: disputeAction,
            deposit_deducted_tzs: disputeAction === "resolve" ? Number(disputeDeduct) : 0,
            reason_or_resolution: disputeNotes,
          }),
        },
        token
      );
      setDisputeBooking(null);
      setDisputeNotes("");
      setDisputeDeduct(0);
      notify(`Dispute action (${disputeAction}) recorded on ${disputeBooking.booking_ref}`);
      await loadAll();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Dispute action failed");
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSendingBc(true);
    try {
      const res = await apiFetch<{ sent_to: number }>(
        "/api/admin/broadcast",
        {
          method: "POST",
          body: JSON.stringify({
            target: bcTarget,
            user_id: bcTarget === "user" && bcUserId ? bcUserId : null,
            title: bcTitle,
            body: bcBody,
          }),
        },
        token
      );
      setBcTitle("");
      setBcBody("");
      notify(`Official notice delivered to ${res.sent_to} user(s)`);
      await loadAll();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Broadcast failed");
    } finally {
      setSendingBc(false);
    }
  };

  const handleAddVehicleCategory = () => {
    const id = newCatId.trim().replace(/\s+/g, " ");
    const label = newCatLabel.trim().replace(/\s+/g, " ");
    const desc = newCatDesc.trim().replace(/\s+/g, " ");
    if (id.length < 2 || label.length < 2) {
      setErrMsg("Category name and display label must each be at least 2 characters.");
      return;
    }
    if (
      (cfg.vehicle_categories || []).some(
        (c) => c.id.toLowerCase() === id.toLowerCase()
      )
    ) {
      setErrMsg("A vehicle category with that ID already exists.");
      return;
    }
    setErrMsg(null);
    setCfg({
      ...cfg,
      vehicle_categories: [
        ...(cfg.vehicle_categories || []),
        { id, label, group: newCatGroup, desc },
      ],
    });
    setNewCatId("");
    setNewCatLabel("");
    setNewCatDesc("");
  };

  const handleUpdateVehicleCategory = (
    id: string,
    patch: Partial<AdminVehicleCategory>
  ) => {
    setCfg({
      ...cfg,
      vehicle_categories: (cfg.vehicle_categories || []).map((c) =>
        c.id === id ? { ...c, ...patch } : c
      ),
    });
  };

  const handleRemoveVehicleCategory = (id: string) => {
    setCfg({
      ...cfg,
      vehicle_categories: (cfg.vehicle_categories || []).filter((c) => c.id !== id),
    });
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingSettings(true);
    try {
      await apiFetch(
        "/api/admin/settings",
        {
          method: "PUT",
          body: JSON.stringify(cfg),
        },
        token
      );
      notify("Platform commissions & governance rules saved");
      await loadAll();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not save settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const pendingUsers = useMemo(
    () => users.filter((u) => u.verification_status === "PENDING_REVIEW"),
    [users]
  );

  const userStatusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      ALL: users.length,
      PENDING_REVIEW: 0,
      VERIFIED: 0,
      UNVERIFIED: 0,
      REJECTED: 0,
      SUSPENDED: 0,
    };
    for (const u of users) {
      const status = effectiveUserStatus(u);
      counts[status] = (counts[status] || 0) + 1;
    }
    return counts;
  }, [users]);

  const selectedUser = useMemo(
    () => (selectedUserId ? users.find((u) => u.id === selectedUserId) || null : null),
    [selectedUserId, users]
  );

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] text-sm text-neutral-500 dark:bg-[#09090B]">
        Loading RideFlare Governance Console...
      </div>
    );
  }

  // Strict Non-Admin Gate
  if (!user.is_admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAFAFA] px-4 dark:bg-[#09090B]">
        <div className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-8 text-center dark:border-zinc-800 dark:bg-[#111113]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-100 text-[#0A0A0A] dark:bg-zinc-900 dark:text-white">
            <ShieldAlert className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-display text-xl font-semibold">Administrator Access Required</h1>
          <p className="mt-2 text-xs leading-relaxed text-neutral-500 dark:text-zinc-400">
            Your account ({user.email}) does not hold Platform Administrator privileges. Sign in
            with an admin account (`admin@rovanta.tz`) to access system governance.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Link
              href="/auth?next=/admin"
              onClick={() => logout()}
              className="rounded-full bg-[#0A0A0A] px-5 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
            >
              Sign in as Admin
            </Link>
            <Link
              href={user.account_type === "business" ? "/owner" : "/renter"}
              className="rounded-full border border-neutral-300 px-5 py-2.5 text-xs font-semibold dark:border-zinc-700"
            >
              Back to My Portal
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // Filtered Views
  const filteredUsers = users.filter((u) => {
    if (userStatusFilter !== "ALL" && effectiveUserStatus(u) !== userStatusFilter) return false;
    if (userTypeFilter === "admin") {
      if (!u.is_admin) return false;
    } else if (userTypeFilter !== "ALL" && u.account_type !== userTypeFilter) {
      return false;
    }
    if (
      userSearch.trim() &&
      !`${u.full_name} ${u.email} ${u.phone || ""} ${u.business_name || ""} ${u.city || ""} ${u.nida_or_passport || ""
        } ${u.driving_licence_no || ""} ${u.tin_number || ""}`
        .toLowerCase()
        .includes(userSearch.toLowerCase())
    )
      return false;
    return true;
  });

  const filteredVehicles = vehicles.filter((v) => {
    if (vehicleFilter === "LIVE" && !v.is_available) return false;
    if (vehicleFilter === "UNVERIFIED" && v.is_verified) return false;
    if (vehicleFilter === "LOCKED" && !v.auto_locked_reason && v.is_available) return false;
    if (
      vehicleSearch.trim() &&
      !`${v.title} ${v.plate_number} ${v.city} ${v.owner_name}`
        .toLowerCase()
        .includes(vehicleSearch.toLowerCase())
    )
      return false;
    return true;
  });

  const filteredBookings = bookings.filter((b) =>
    bookingFilter === "ALL" ? true : b.status === bookingFilter
  );

  const filteredLogs = auditLogs.filter((l) =>
    auditEntityFilter === "ALL" ? true : l.entity_type === auditEntityFilter
  );

  const navItems: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
      { id: "overview", label: lang === "sw" ? "Muhtasari & Grafu" : "Command Overview", icon: Activity },
      {
        id: "users",
        label: lang === "sw" ? "Watumiaji & Uhakiki" : "Users & KYC",
        icon: Users,
        badge: pendingUsers.length || overview?.kpis.users_pending || undefined,
      },
      {
        id: "otp_center",
        label: lang === "sw" ? "OTP & Uwasilishaji" : "OTP & Delivery",
        icon: KeyRound,
      },
      { id: "ai_monitoring", label: lang === "sw" ? "AI & Mipangilio" : "AI Monitoring", icon: Sparkles },
      { id: "ai_website_builder", label: lang === "sw" ? "AI Kijenzi Tovuti" : "AI Website Builder", icon: Globe },
      {
        id: "vehicles",
        label: lang === "sw" ? "Vyombo & Sheria" : "Vehicles & Audits",
        icon: Car,
        badge: overview?.kpis.vehicles_unverified || undefined,
      },
      {
        id: "bookings",
        label: lang === "sw" ? "Oda, Amana & Migogoro" : "Bookings & Disputes",
        icon: Scale,
        badge: overview?.kpis.bookings_disputed || undefined,
      },
      { id: "pro_drivers", label: lang === "sw" ? "Madereva Wataalamu" : "Pro Drivers", icon: UserCheck },
      { id: "broadcast", label: lang === "sw" ? "Matangazo Rasmi" : "Broadcast Notices", icon: Megaphone },
      { id: "settings", label: lang === "sw" ? "Kamisheni & Mipangilio" : "Commissions & Rules", icon: Sliders },
      { id: "audit", label: lang === "sw" ? "Kumbukumbu (Audit)" : "Immutable Audit Logs", icon: ScrollText },
    ];

  const tabTitleMap: Record<AdminTab, string> = {
    overview: "Command Overview",
    traffic: "Analytics / Visited Users & Signups",
    reports: "Analytics / Executive Reports Generator",
    verification: "Verification Center",
    users: "Users & KYC Directory",
    otp_center: "OTP Verification & Delivery Center",
    vehicles: "Vehicles & Compliance Audits",
    bookings: "Bookings, Custody & Disputes",
    pro_drivers: "Professional Drivers & Operations",
    support_tickets: "Customer Support / Tickets Queue",
    support_team: "Customer Support / Agents & User Assignment",
    security: "Security & Governance / OWASP Threat Center",
    rbac: "Security & Governance / RBAC, ABAC & DAC Matrix",
    legal: "Security & Governance / Terms, Conditions & Consents",
    finance: "Finance & Plans / Revenue, Debt & Ledger",
    finance_plans: "Finance & Plans / Edit Price Plans & Features",
    finance_rules: "Finance & Plans / Interest & Commission Calculator",
    broadcast: "Broadcast Official Notices",
    ai_monitoring: "AI Monitoring & Provider Control",
    ai_website_builder: "AI Website Builder · Gemini / ChatGPT / Claude Control",
    settings: "Commissions & Platform Rules",
    audit: "Immutable Audit Logs",
  };

  const kpis = overview?.kpis;
  const infra = overview?.infrastructure;

  return (
    <div className="flex min-h-screen items-start bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Fixed / Sticky Executive Admin Sidebar — stays locked while main content scrolls */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col justify-between overflow-y-auto border-r border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#09090B] lg:flex">
        <div>
          <div className="flex items-center justify-between px-1 py-1">
            <Link href="/" className="flex items-center">
              <BrandLogo size="sm" badge="Admin" />
            </Link>
          </div>

          {/* Live System Pulse & Real-Time KYC Sync Box */}
          <div className="mt-5 rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-[#111113]">
            <div className="flex items-center justify-between text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${liveConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                    }`}
                />
                {liveConnected ? "Real-Time Sync Live" : "Connecting Sync..."}
              </span>
              <span className="font-mono text-[10px] text-neutral-400">v1.2</span>
            </div>
            <p className="mt-1 truncate text-[11px] text-neutral-500 dark:text-zinc-400">
              {user.full_name} · HQ
            </p>
            {lastSyncTime && (
              <p className="mt-0.5 font-mono text-[10px] text-neutral-400">
                Synced {lastSyncTime}
              </p>
            )}
          </div>

          <nav className="mt-5 space-y-1">
            {/* 1. Command Overview, 2. Users & KYC, 3. OTP & Delivery, 4. AI Monitoring */}
            {navItems.slice(0, 4).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${active
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                    }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${active
                        ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                        : "bg-amber-500/20 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300"
                        }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Super Admin Service Management (B2B · API · Subscriptions) */}
            <Link
              href="/admin/services/b2b"
              className="flex w-full items-center justify-between rounded-xl bg-gradient-to-r from-[#92400E] via-[#D97706] to-[#F59E0B] px-3 py-2.5 text-[13px] font-semibold text-white shadow-sm shadow-amber-700/20 transition hover:brightness-110"
            >
              <span className="flex items-center gap-2.5">
                <Globe className="h-4 w-4" />
                {lang === "sw" ? "Huduma za B2B & API" : "Service Management"}
              </span>
              <span className="rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider">
                B2B·API
              </span>
            </Link>

            {/* 2. Expandable Verification Menu with Extensible Submenus (NIDA, Driving Licence, Insurance, LATRA...) */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setVerificationMenuOpen((v) => !v)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${tab === "verification"
                  ? "bg-neutral-100 font-semibold text-[#0A0A0A] dark:bg-zinc-900 dark:text-white"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <BadgeCheck className="h-4 w-4" />
                  {lang === "sw" ? "Uhakiki wa Nyaraka" : "Verification"}
                </span>
                <span className="flex items-center gap-1.5">
                  {totalPendingDocs > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-700 dark:bg-amber-500/25 dark:text-amber-300">
                      {totalPendingDocs}
                    </span>
                  )}
                  {verificationMenuOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                  )}
                </span>
              </button>

              {verificationMenuOpen && (
                <div className="ml-4 space-y-0.5 border-l border-neutral-200 pl-2.5 dark:border-zinc-800">
                  {VERIFICATION_SUBMENUS.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = tab === "verification" && activeDocType === sub.key;
                    const pendingForSub = verificationCounts[sub.key]?.pending || 0;
                    return (
                      <button
                        key={sub.key}
                        type="button"
                        onClick={() => {
                          setActiveDocType(sub.key);
                          setTab("verification");
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${subActive
                          ? "bg-[#0A0A0A] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                          : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                          }`}
                      >
                        <span className="flex items-center gap-2 truncate">
                          <SubIcon className="h-3.5 w-3.5 shrink-0" />
                          <span className="truncate">{sub.shortLabel}</span>
                        </span>
                        {pendingForSub > 0 && (
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${subActive
                              ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                              : "bg-amber-500/20 text-amber-700 dark:text-amber-300"
                              }`}
                          >
                            {pendingForSub}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Expandable Analytics & Reports Submenu */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setAnalyticsMenuOpen((v) => !v)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${tab === "traffic" || tab === "reports"
                  ? "bg-neutral-100 font-semibold text-[#0A0A0A] dark:bg-zinc-900 dark:text-white"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <BarChart3 className="h-4 w-4" />
                  Analytics &amp; Reports
                </span>
                {analyticsMenuOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                )}
              </button>
              {analyticsMenuOpen && (
                <div className="ml-4 space-y-0.5 border-l border-neutral-200 pl-2.5 dark:border-zinc-800">
                  {[
                    { id: "traffic" as AdminTab, label: "Visitors & Signups", icon: Globe },
                    { id: "reports" as AdminTab, label: "Generate Reports", icon: FileSpreadsheet },
                  ].map((sub) => {
                    const SubIcon = sub.icon;
                    const active = tab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setTab(sub.id)}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${active
                          ? "bg-[#0A0A0A] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                          : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                          }`}
                      >
                        <SubIcon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3B. Expandable Customer Support Submenu */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSupportMenuOpen((v) => !v)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${tab === "support_tickets" || tab === "support_team"
                  ? "bg-neutral-100 font-semibold text-[#0A0A0A] dark:bg-zinc-900 dark:text-white"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <Headphones className="h-4 w-4" />
                  Customer Support
                </span>
                <span className="flex items-center gap-1.5">
                  {(supportOverview?.counts.open || 0) > 0 && (
                    <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-amber-700 dark:text-amber-300">
                      {supportOverview?.counts.open}
                    </span>
                  )}
                  {supportMenuOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                  )}
                </span>
              </button>
              {supportMenuOpen && (
                <div className="ml-4 space-y-0.5 border-l border-neutral-200 pl-2.5 dark:border-zinc-800">
                  {[
                    { id: "support_tickets" as AdminTab, label: "Support Tickets", icon: Headphones },
                    { id: "support_team" as AdminTab, label: "Assign Support Team", icon: UserCog },
                  ].map((sub) => {
                    const SubIcon = sub.icon;
                    const active = tab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setTab(sub.id)}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${active
                          ? "bg-[#0A0A0A] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                          : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                          }`}
                      >
                        <SubIcon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                  <Link
                    href="/support"
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/30"
                  >
                    <span className="truncate">Open /support Desk</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </Link>
                </div>
              )}
            </div>

            {/* 3D. Expandable Finance, Price Plans & Interest Calculator Submenu */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setFinanceMenuOpen((v) => !v)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${tab === "finance" || tab === "finance_plans" || tab === "finance_rules"
                  ? "bg-neutral-100 font-semibold text-[#0A0A0A] dark:bg-zinc-900 dark:text-white"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <Coins className="h-4 w-4" />
                  Finance &amp; Plans
                </span>
                {financeMenuOpen ? (
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                )}
              </button>
              {financeMenuOpen && (
                <div className="ml-4 space-y-0.5 border-l border-neutral-200 pl-2.5 dark:border-zinc-800">
                  {[
                    { id: "finance" as AdminTab, label: "Revenue, Debt & Ledger" },
                    { id: "finance_plans" as AdminTab, label: "Edit Price Plans & Features" },
                    { id: "finance_rules" as AdminTab, label: "Interest & Commission Rules" },
                  ].map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setTab(sub.id)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${tab === sub.id
                        ? "bg-[#0A0A0A] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                        : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                        }`}
                    >
                      <span className="truncate">{sub.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 3C. Expandable Security, RBAC & Terms Governance Submenu */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setSecurityMenuOpen((v) => !v)}
                className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${tab === "security" || tab === "rbac" || tab === "legal"
                  ? "bg-neutral-100 font-semibold text-[#0A0A0A] dark:bg-zinc-900 dark:text-white"
                  : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                  }`}
              >
                <span className="flex items-center gap-2.5">
                  <ShieldAlert className="h-4 w-4" />
                  Security &amp; Legal
                </span>
                <span className="flex items-center gap-1.5">
                  {(securityData?.summary.high_critical_7d || 0) > 0 && (
                    <span className="rounded-full bg-red-500/20 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-red-700 dark:text-red-300">
                      {securityData?.summary.high_critical_7d}
                    </span>
                  )}
                  {securityMenuOpen ? (
                    <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                  )}
                </span>
              </button>
              {securityMenuOpen && (
                <div className="ml-4 space-y-0.5 border-l border-neutral-200 pl-2.5 dark:border-zinc-800">
                  {[
                    { id: "security" as AdminTab, label: "OWASP Security Center", icon: ShieldCheck },
                    { id: "rbac" as AdminTab, label: "RBAC / ABAC / DAC", icon: KeyRound },
                    { id: "legal" as AdminTab, label: "Terms & Consents", icon: FileText },
                  ].map((sub) => {
                    const SubIcon = sub.icon;
                    const active = tab === sub.id;
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => setTab(sub.id)}
                        className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer ${active
                          ? "bg-[#0A0A0A] font-semibold text-white dark:bg-white dark:text-[#0A0A0A]"
                          : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                          }`}
                      >
                        <SubIcon className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 3. Remaining Core Admin Menus */}
            {navItems.slice(4).map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors cursor-pointer ${active
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "text-neutral-600 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white"
                    }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </span>
                  {item.badge !== undefined && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${active
                        ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                        : "bg-amber-500/20 text-amber-700 dark:bg-amber-500/25 dark:text-amber-300"
                        }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="mt-4 space-y-1 border-t border-neutral-200 pt-3 text-xs dark:border-zinc-800">
          <div className="grid grid-cols-2 gap-1.5 pb-1">
            <Link
              href="/owner"
              className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-center font-medium hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white"
            >
              Owner UI
            </Link>
            <Link
              href="/renter"
              className="rounded-lg border border-neutral-200 px-2.5 py-1.5 text-center font-medium hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white"
            >
              Renter UI
            </Link>
          </div>
          <button
            onClick={() => {
              logout();
              router.push("/");
            }}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 font-medium text-neutral-500 hover:bg-neutral-100 hover:text-[#0A0A0A] dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-white cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Clean Minimal Command Top Bar */}
        <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/90 px-4 py-3 backdrop-blur-md dark:border-zinc-800 dark:bg-[#09090B]/90 sm:px-8">
          <div className="mx-auto flex w-full max-w-full items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="font-mono text-neutral-400">/admin</span>
              <span className="text-neutral-300 dark:text-zinc-700">/</span>
              {tab === "verification" ? (
                <span className="flex items-center gap-1.5 font-display text-sm font-semibold truncate">
                  <span className="text-neutral-500">Verification</span>
                  <span className="text-neutral-300 dark:text-zinc-700">/</span>
                  <span>
                    {VERIFICATION_SUBMENUS.find((m) => m.key === activeDocType)?.label ||
                      activeDocType}
                  </span>
                </span>
              ) : (
                <span className="font-display text-sm font-semibold truncate">
                  {tabTitleMap[tab] || navItems.find((n) => n.id === tab)?.label}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {/* Live Real-time Sync Status Pill */}
              <span
                className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${liveConnected
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                  }`}
                title="Real-time KYC & Admin synchronization stream"
              >
                {liveConnected ? (
                  <Wifi className="h-3 w-3" />
                ) : (
                  <WifiOff className="h-3 w-3" />
                )}
                {liveConnected ? "Live KYC Sync" : "Reconnecting"}
              </span>

              <button
                onClick={loadAll}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 bg-white hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-white cursor-pointer"
                title="Refresh live data"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              </button>

              <div className="flex items-center rounded-full border border-neutral-200 bg-neutral-50 p-0.5 text-[11px] font-semibold dark:border-zinc-800 dark:bg-zinc-900">
                <button
                  onClick={() => setLang(lang === "en" ? "sw" : "en")}
                  className="rounded-full px-2.5 py-1 uppercase hover:bg-white dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {lang}
                </button>
                <span className="h-3 w-px bg-neutral-200 dark:bg-zinc-700" />
                <button
                  onClick={() => setCurrency(currency === "TZS" ? "USD" : "TZS")}
                  className="rounded-full px-2.5 py-1 hover:bg-white dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {currency}
                </button>
                <span className="h-3 w-px bg-neutral-200 dark:bg-zinc-700" />
                <button
                  onClick={toggleTheme}
                  className="flex h-6 w-7 items-center justify-center rounded-full hover:bg-white dark:hover:bg-zinc-800 cursor-pointer"
                  aria-label="Toggle Light/Dark Theme"
                >
                  {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile Tab Strip (including Verification submenus) */}
        <div className="border-b border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#09090B] lg:hidden">
          <div className="flex gap-1.5 overflow-x-auto px-4 py-2">
            {navItems.slice(0, 4).map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${tab === item.id
                  ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border border-neutral-200 text-neutral-600 dark:border-zinc-800 dark:text-zinc-400"
                  }`}
              >
                {item.label}
                {item.badge ? ` (${item.badge})` : ""}
              </button>
            ))}
            <button
              onClick={() => setTab("verification")}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${tab === "verification"
                ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                : "border border-neutral-200 text-neutral-600 dark:border-zinc-800 dark:text-zinc-400"
                }`}
            >
              Verification{totalPendingDocs ? ` (${totalPendingDocs})` : ""}
            </button>
            {navItems.slice(4).map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${tab === item.id
                  ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                  : "border border-neutral-200 text-neutral-600 dark:border-zinc-800 dark:text-zinc-400"
                  }`}
              >
                {item.label}
                {item.badge ? ` (${item.badge})` : ""}
              </button>
            ))}
          </div>
          {tab === "verification" && (
            <div className="flex gap-1.5 overflow-x-auto border-t border-neutral-100 px-4 py-1.5 dark:border-zinc-900">
              {VERIFICATION_SUBMENUS.map((sub) => (
                <button
                  key={sub.key}
                  onClick={() => setActiveDocType(sub.key)}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${activeDocType === sub.key
                    ? "bg-emerald-600 text-white"
                    : "bg-neutral-100 text-neutral-600 dark:bg-zinc-900 dark:text-zinc-400"
                    }`}
                >
                  {sub.shortLabel}
                  {verificationCounts[sub.key]?.pending
                    ? ` (${verificationCounts[sub.key].pending})`
                    : ""}
                </button>
              ))}
            </div>
          )}
        </div>

        <main className="mx-auto w-full max-w-full flex-1 space-y-6 p-4 sm:p-8">
          {/* Real-Time Incoming KYC Submission Live Alert Banner */}
          {liveKycAlert && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-amber-400/70 bg-amber-50/90 px-4 py-3.5 text-xs shadow-sm dark:border-amber-500/50 dark:bg-amber-950/40"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-xs font-bold text-amber-950 dark:text-amber-200">
                    Real-Time KYC Verification Request · {liveKycAlert.full_name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-900/80 dark:text-amber-300/80">
                    Submitted{" "}
                    <strong>{(liveKycAlert.submitted_fields || ["Identity Credentials"]).join(", ")}</strong>
                    {liveKycAlert.document_number ? ` · #${liveKycAlert.document_number}` : ""}
                    {!liveKycAlert.document_number && liveKycAlert.nida_or_passport
                      ? ` · NIDA: ${liveKycAlert.nida_or_passport}`
                      : ""}
                    {!liveKycAlert.document_number && liveKycAlert.driving_licence_no
                      ? ` · DL: ${liveKycAlert.driving_licence_no}`
                      : ""}
                    {" · "}at {liveKycAlert.receivedAt}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (
                      liveKycAlert.doc_type &&
                      VERIFICATION_SUBMENUS.some((m) => m.key === liveKycAlert.doc_type)
                    ) {
                      setActiveDocType(liveKycAlert.doc_type);
                      setVerificationMenuOpen(true);
                      setTab("verification");
                    } else {
                      setTab("users");
                      setSelectedUserId(liveKycAlert.user_id);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-1.5 text-xs font-bold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Review & Verify Now →
                </button>
                <button
                  type="button"
                  onClick={() => setLiveKycAlert(null)}
                  className="rounded-full px-2 py-1 text-xs font-semibold text-amber-800 hover:underline dark:text-amber-300 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            </motion.div>
          )}

          {toast && (
            <div className="rounded-xl bg-[#0A0A0A] px-4 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A]">
              {toast}
            </div>
          )}
          {errMsg && (
            <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
              {errMsg}
            </div>
          )}

          {/* ================= 1. COMMAND OVERVIEW + PROFESSIONAL GRAPHS ================= */}
          {tab === "overview" && (
            <div className="space-y-6">
              {/* Top Executive Financial & Growth KPIs */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  {
                    label: "Gross Marketplace GMV",
                    value: formatPrice(kpis?.gmv_tzs || 0),
                    sub: `${kpis?.bookings_total || 0} total bookings (${kpis?.bookings_active || 0} active)`,
                  },
                  {
                    label: "Estimated Platform Commission",
                    value: formatPrice(kpis?.platform_revenue_tzs || 0),
                    sub: `Configured rates: ${cfg.individual_commission_pct}% / ${cfg.fleet_pro_commission_pct}% / ${cfg.enterprise_commission_pct}%`,
                  },
                  {
                    label: "Security Deposits in Custody",
                    value: formatPrice(kpis?.deposits_held_tzs || 0),
                    sub: `${kpis?.bookings_disputed || 0} open dispute hold(s)`,
                  },
                  {
                    label: "Users & Verified Fleet",
                    value: `${kpis?.users_total || 0} / ${kpis?.vehicles_total || 0}`,
                    sub: `${kpis?.business_accounts || 0} fleet agencies · ${kpis?.vehicles_live || 0} cars live`,
                  },
                ].map((c, idx) => (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.04 }}
                    className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]"
                  >
                    <p className="text-xs font-medium text-neutral-500 dark:text-zinc-400">{c.label}</p>
                    <p className="mt-2.5 font-display text-2xl font-bold tracking-[-0.03em] tabular-nums">
                      {c.value}
                    </p>
                    <p className="mt-1.5 text-[11px] text-neutral-500 dark:text-zinc-400">{c.sub}</p>
                  </motion.div>
                ))}
              </div>

              {/* Live Visited Users vs. Accounts Created Graph on Overview */}
              <VisitorsVsSignupsGraph
                traffic={traffic}
                rangeDays={trafficDays}
                onRangeChange={setTrafficDays}
                compact
              />

              {/* Governance Attention Queue */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                {[
                  {
                    label: "Pending KYC",
                    val: pendingUsers.length || kpis?.users_pending || 0,
                    target: "users" as AdminTab,
                    accent: (pendingUsers.length || kpis?.users_pending || 0) > 0,
                    onJump: () => {
                      setUserStatusFilter("PENDING_REVIEW");
                      setTab("users");
                    },
                  },
                  {
                    label: "Suspended Users",
                    val: userStatusCounts.SUSPENDED ?? kpis?.users_suspended ?? 0,
                    target: "users" as AdminTab,
                    onJump: () => {
                      setUserStatusFilter("SUSPENDED");
                      setTab("users");
                    },
                  },
                  {
                    label: "Unverified Cars",
                    val: kpis?.vehicles_unverified || 0,
                    target: "vehicles" as AdminTab,
                    onJump: () => {
                      setVehicleFilter("UNVERIFIED");
                      setTab("vehicles");
                    },
                  },
                  {
                    label: "Open Disputes",
                    val: kpis?.bookings_disputed || 0,
                    target: "bookings" as AdminTab,
                    onJump: () => {
                      setBookingFilter("DISPUTED");
                      setTab("bookings");
                    },
                  },
                  {
                    label: "Chat Messages",
                    val: kpis?.chat_messages_total || 0,
                    target: "overview" as AdminTab,
                    onJump: () => setTab("overview"),
                  },
                ].map((m, i) => (
                  <button
                    key={i}
                    onClick={m.onJump}
                    className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${m.accent
                      ? "border-amber-400/60 bg-amber-50/70 hover:border-amber-500 dark:border-amber-500/40 dark:bg-amber-950/30"
                      : "border-neutral-200 bg-white hover:border-[#0A0A0A] dark:border-zinc-800 dark:bg-[#111113] dark:hover:border-white"
                      }`}
                  >
                    <p className="text-[11px] text-neutral-500 dark:text-zinc-400">{m.label}</p>
                    <p
                      className={`mt-1 font-display text-xl font-bold tabular-nums ${m.accent ? "text-amber-700 dark:text-amber-400" : ""
                        }`}
                    >
                      {m.val}
                    </p>
                  </button>
                ))}
              </div>

              {/* PROFESSIONAL EXECUTIVE ANALYTICS GRAPHS SUITE */}
              <AdminAnalyticsCharts
                analytics={analytics}
                rangeDays={analyticsDays}
                onRangeChange={setAnalyticsDays}
                formatPrice={formatPrice}
                liveConnected={liveConnected}
                onSelectUserStatus={(st) => {
                  setUserStatusFilter(st);
                  setTab("users");
                }}
                onSelectBookingStatus={(st) => {
                  setBookingFilter(st);
                  setTab("bookings");
                }}
              />

              {/* Infrastructure Health + Recent Audit Feed */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-5">
                  <h2 className="font-display text-sm font-semibold">Live Infrastructure Telemetry</h2>
                  <p className="mt-0.5 text-xs text-neutral-500">
                    Real-time container health across RideFlare core services
                  </p>
                  <div className="mt-5 space-y-3">
                    {[
                      {
                        name: "PostgreSQL 16 Primary DB",
                        icon: Database,
                        ok: Boolean(infra?.postgres),
                        detail: "Shared RideFlare + Phoenix Chat Schema",
                      },
                      {
                        name: "Redis 7 Cache & Real-Time Pub/Sub",
                        icon: Cpu,
                        ok: Boolean(infra?.redis),
                        detail: "Live KYC sync, sessions & rate limits",
                      },
                      {
                        name: "Python FastAPI Core API",
                        icon: Server,
                        ok: Boolean(infra?.fastapi),
                        detail: "REST API, SSE Streams & Compliance Storage",
                      },
                      {
                        name: "Elixir Phoenix Realtime Engine",
                        icon: Radio,
                        ok: infra?.phoenix_chat?.status === "ok",
                        detail: infra?.phoenix_chat?.uptime_seconds
                          ? `WebSockets live · uptime ${Math.round(infra.phoenix_chat.uptime_seconds)}s`
                          : "WebSockets & WebRTC signaling",
                      },
                    ].map((svc, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        <div className="flex items-center gap-3">
                          <svc.icon className="h-4 w-4 text-neutral-500" />
                          <div>
                            <p className="text-xs font-semibold">{svc.name}</p>
                            <p className="text-[11px] text-neutral-500">{svc.detail}</p>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${svc.ok
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-red-500/15 text-red-700 dark:text-red-400"
                            }`}
                        >
                          {svc.ok ? "Healthy" : "Down"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113] lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-sm font-semibold">Recent Governance Audit Stream</h2>
                      <p className="text-xs text-neutral-500">Immutable record of KYC & admin actions</p>
                    </div>
                    <button
                      onClick={() => setTab("audit")}
                      className="text-xs font-semibold text-neutral-500 hover:text-[#0A0A0A] dark:hover:text-white cursor-pointer"
                    >
                      Full log →
                    </button>
                  </div>
                  {!overview?.recent_audit_logs?.length ? (
                    <p className="py-12 text-center text-xs text-neutral-500">
                      No admin governance actions recorded yet. Every KYC verification, approval,
                      suspension, lock, or setting update will be permanently logged here.
                    </p>
                  ) : (
                    <div className="mt-4 divide-y divide-neutral-100 dark:divide-zinc-800">
                      {overview.recent_audit_logs.map((l) => (
                        <div key={l.id} className="py-3 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-neutral-500">
                              {l.action}
                            </span>
                            <span className="text-[10px] text-neutral-400">
                              {l.created_at ? new Date(l.created_at).toLocaleString() : ""}
                            </span>
                          </div>
                          <p className="mt-1 font-medium">{l.summary}</p>
                          <p className="text-[11px] text-neutral-500">By {l.actor_name}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ================= 1B. DEDICATED VERIFICATION SUBMENU (NIDA, DRIVING LICENCE, INSURANCE, LATRA) ================= */}
          {tab === "ai_monitoring" && token && (
            <AdminAiMonitoringView token={token} onNotify={notify} />
          )}

          {tab === "ai_website_builder" && token && (
            <AdminAiBuilderPanel />
          )}

          {tab === "verification" && token && (
            <VerificationQueueView
              activeDocType={activeDocType}
              documents={verificationDocs}
              counts={verificationCounts}
              token={token}
              liveConnected={liveConnected}
              highlightedDocId={highlightedDocId}
              onReviewDocument={reviewVerificationDoc}
              onReload={loadAll}
            />
          )}

          {/* ================= 2. USERS & REAL-TIME KYC VERIFICATION ================= */}
          {tab === "users" && (
            <div className="space-y-5">
              {/* Visual KYC Mini-Graphs Strip */}
              <UserKycMiniGraphs
                analytics={analytics}
                pendingCount={pendingUsers.length}
                liveConnected={liveConnected}
              />

              {/* Dedicated Live Pending NIDA / Licence Verification Queue */}
              {pendingUsers.length > 0 && (
                <div className="rounded-2xl border border-amber-300/80 bg-amber-50/50 p-4 sm:p-5 dark:border-amber-500/35 dark:bg-amber-950/20">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500 text-white">
                        <Clock className="h-4 w-4" />
                      </span>
                      <div>
                        <h2 className="font-display text-sm font-bold text-amber-950 dark:text-amber-200">
                          Pending Real-Time KYC Verification Queue ({pendingUsers.length})
                        </h2>
                        <p className="text-[11px] text-amber-900/75 dark:text-amber-300/75">
                          Users who submitted their NIDA / Passport, Driving Licence, or TIN await your verification. Decisions sync live.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-ping" />
                      Live Queue
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                    {pendingUsers.map((u) => (
                      <div
                        key={`pending-${u.id}`}
                        className={`flex flex-col justify-between gap-3 rounded-xl border bg-white p-4 shadow-xs transition-all dark:bg-[#111113] ${highlightedUserId === u.id
                          ? "border-amber-500 ring-2 ring-amber-400/50"
                          : "border-neutral-200 dark:border-zinc-800"
                          }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold">
                              {u.business_name || u.full_name}
                            </p>
                            <p className="truncate text-[11px] text-neutral-500">
                              {u.email} · {u.phone || "No phone"} · {u.city || "Tanzania"}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold capitalize dark:bg-zinc-900">
                            {u.account_type}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 font-mono text-[11px]">
                          {u.nida_or_passport ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-800 dark:text-emerald-300">
                              <IdCard className="h-3 w-3" />
                              NIDA: <strong>{u.nida_or_passport}</strong>
                            </span>
                          ) : (
                            <span className="rounded-lg border border-neutral-200 px-2 py-1 text-neutral-400 dark:border-zinc-800">
                              No NIDA
                            </span>
                          )}
                          {u.driving_licence_no && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1 text-blue-800 dark:text-blue-300">
                              DL: <strong>{u.driving_licence_no}</strong>
                            </span>
                          )}
                          {u.tin_number && (
                            <span className="inline-flex items-center gap-1 rounded-lg border border-violet-500/30 bg-violet-500/10 px-2.5 py-1 text-violet-800 dark:text-violet-300">
                              TIN: <strong>{u.tin_number}</strong>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 dark:border-zinc-800">
                          <span className="text-[10px] text-neutral-400">
                            {u.kyc_submitted_at
                              ? `Submitted ${timeAgo(u.kyc_submitted_at)}`
                              : u.created_at
                                ? `Joined ${timeAgo(u.created_at)}`
                                : "Awaiting review"}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedUserId(u.id)}
                              className="inline-flex items-center gap-1 rounded-full border border-neutral-200 px-3 py-1 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                            >
                              <Eye className="h-3 w-3" /> Inspect
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateUser(u, {
                                  verification_status: "VERIFIED",
                                  reason: "NIDA / Licence verified via live admin queue.",
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3 w-3" /> Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => setSelectedUserId(u.id)}
                              className="inline-flex items-center gap-1 rounded-full border border-rose-300 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/40 cursor-pointer"
                            >
                              <XCircle className="h-3 w-3" /> Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Search, Role Dropdown & Live Status Filter Pills */}
              <div className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Search name, email, phone, city, NIDA number, Driving Licence, or TIN..."
                      className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-[#0A0A0A] dark:border-zinc-800 dark:bg-zinc-900 dark:focus:border-white"
                    />
                  </div>
                  <select
                    value={userTypeFilter}
                    onChange={(e) => setUserTypeFilter(e.target.value)}
                    className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <option value="ALL">All Account Types</option>
                    <option value="individual">Individual Renters</option>
                    <option value="business">Business Fleets</option>
                    <option value="driver">Professional Drivers</option>
                    <option value="admin">Platform Admins</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(["ALL", "PENDING_REVIEW", "VERIFIED", "UNVERIFIED", "REJECTED", "SUSPENDED"] as const).map(
                    (st) => {
                      const active = userStatusFilter === st;
                      const cnt = userStatusCounts[st] ?? 0;
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setUserStatusFilter(st)}
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${active
                            ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                            : "border border-neutral-200 text-neutral-600 hover:border-[#0A0A0A] dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-white"
                            }`}
                        >
                          <span>{st.replace(/_/g, " ")}</span>
                          <span
                            className={`rounded-full px-1.5 py-0.2 text-[10px] font-mono ${active
                              ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                              : "bg-neutral-100 text-neutral-500 dark:bg-zinc-800 dark:text-zinc-300"
                              }`}
                          >
                            {cnt}
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Crystal-Clear Users & Identity Verification Table */}
              <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                      <tr>
                        <th className="px-4 py-3">User & Contact</th>
                        <th className="px-4 py-3">Role & Location</th>
                        <th className="px-4 py-3">NIDA / Licence / TIN</th>
                        <th className="px-4 py-3">KYC Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-12 text-center text-neutral-500">
                            No users match your current search or filter.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => (
                          <tr
                            key={u.id}
                            className={`transition-colors hover:bg-neutral-50/80 dark:hover:bg-zinc-900/50 ${highlightedUserId === u.id
                              ? "bg-amber-50/70 dark:bg-amber-950/30"
                              : ""
                              }`}
                          >
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-3">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-100 font-display text-xs font-bold text-[#0A0A0A] dark:bg-zinc-800 dark:text-white">
                                  {(u.full_name || "U").slice(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-semibold">
                                    {u.business_name || u.full_name}
                                    {u.is_admin && (
                                      <span className="ml-2 rounded bg-[#0A0A0A] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white dark:bg-white dark:text-[#0A0A0A]">
                                        Admin
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[11px] text-neutral-500">
                                    {u.business_name ? `${u.full_name} · ` : ""}
                                    {u.email}
                                  </p>
                                  <p className="text-[11px] text-neutral-400">
                                    {u.phone || "No phone"}
                                  </p>
                                  <span
                                    className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold ${u.account_verified
                                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                                      : "border-red-500/30 bg-red-500/15 text-red-700 dark:text-red-400"
                                      }`}
                                  >
                                    {u.account_verified ? "OTP Verified" : "Account Suspended"}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="px-4 py-3.5">
                              <span className="inline-flex rounded-md bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold capitalize dark:bg-zinc-900">
                                {u.account_type}
                              </span>
                              <p className="mt-1 text-[11px] font-medium text-neutral-600 dark:text-zinc-300">
                                {u.city || "Tanzania"}
                              </p>
                              <p className="text-[10px] text-neutral-400">
                                {u.vehicles_count ?? 0} cars · {u.bookings_count ?? 0} trips
                              </p>
                            </td>

                            <td className="px-4 py-3.5">
                              <div className="space-y-1 font-mono text-[11px]">
                                {u.nida_or_passport && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
                                      NIDA
                                    </span>
                                    <span className="font-semibold text-[#0A0A0A] dark:text-white">
                                      {u.nida_or_passport}
                                    </span>
                                  </div>
                                )}
                                {u.driving_licence_no && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="rounded bg-blue-500/15 px-1.5 py-0.5 text-[9px] font-bold text-blue-700 dark:text-blue-400">
                                      DL
                                    </span>
                                    <span className="font-semibold text-[#0A0A0A] dark:text-white">
                                      {u.driving_licence_no}
                                    </span>
                                  </div>
                                )}
                                {u.tin_number && (
                                  <div className="flex items-center gap-1.5">
                                    <span className="rounded bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-bold text-violet-700 dark:text-violet-400">
                                      TIN
                                    </span>
                                    <span className="font-semibold text-[#0A0A0A] dark:text-white">
                                      {u.tin_number}
                                    </span>
                                  </div>
                                )}
                                {!u.nida_or_passport && !u.tin_number && !u.driving_licence_no && (
                                  <span className="font-sans text-[11px] italic text-neutral-400">
                                    No NIDA / Licence submitted
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="px-4 py-3.5">
                              {(() => {
                                const displayStatus = effectiveUserStatus(u);
                                const accountSuspended = u.account_verified === false;
                                return (
                                  <>
                                    <span
                                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${statusPillClasses(
                                        displayStatus
                                      )}`}
                                    >
                                      {displayStatus === "PENDING_REVIEW" && (
                                        <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse" />
                                      )}
                                      {accountSuspended
                                        ? "ACCOUNT SUSPENDED"
                                        : displayStatus.replace(/_/g, " ")}
                                    </span>
                                    {accountSuspended && (
                                      <p className="mt-1 text-[10px] text-red-600 dark:text-red-400">
                                        OTP verification incomplete
                                      </p>
                                    )}
                                    {u.kyc_submitted_at && !accountSuspended && displayStatus === "PENDING_REVIEW" && (
                                      <p className="mt-1 text-[10px] text-amber-600 dark:text-amber-400">
                                        Submitted {timeAgo(u.kyc_submitted_at)}
                                      </p>
                                    )}
                                    {u.kyc_review_note && (
                                      <p className="mt-1 max-w-[190px] truncate text-[10px] text-neutral-500" title={u.kyc_review_note}>
                                        Note: {u.kyc_review_note}
                                      </p>
                                    )}
                                  </>
                                );
                              })()}
                            </td>

                            <td className="px-4 py-3.5">
                              <div className="flex flex-wrap justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedUserId(u.id)}
                                  className="inline-flex items-center gap-1 rounded-full border border-neutral-300 bg-white px-3 py-1 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-white cursor-pointer"
                                >
                                  <Eye className="h-3 w-3" /> Inspect / Edit
                                </button>
                                {u.account_verified === false && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateUser(u, {
                                        reopen_account_verification: true,
                                        reason: "Account verification unsuspended; 2-minute window reopened.",
                                      })
                                    }
                                    title="Unsuspend and open a fresh 2-minute OTP verification window"
                                    className="inline-flex items-center gap-1 rounded-full border border-amber-400/70 bg-amber-50 px-3 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200 cursor-pointer"
                                  >
                                    <Unlock className="h-3 w-3" /> Unsuspend OTP
                                  </button>
                                )}
                                {(u.verification_status !== "VERIFIED" || u.account_verified === false) && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateUser(u, {
                                        verification_status: "VERIFIED",
                                        reason: "Verified by Platform Admin.",
                                      })
                                    }
                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-emerald-700 cursor-pointer"
                                  >
                                    <CheckCircle2 className="h-3 w-3" /> Verify
                                  </button>
                                )}
                                {u.id !== user.id && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTargetUser(u)}
                                    title={`Delete ${u.full_name}`}
                                    className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-600 hover:text-white dark:border-rose-900/80 dark:bg-rose-950/40 dark:text-rose-400 dark:hover:bg-rose-600 dark:hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="h-3 w-3" /> Delete
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 3. VEHICLES & COMPLIANCE AUDITS ================= */}
          {tab === "vehicles" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={vehicleSearch}
                    onChange={(e) => setVehicleSearch(e.target.value)}
                    placeholder="Search title, plate, city, owner..."
                    className="w-full rounded-xl border border-neutral-200 bg-neutral-50 py-2 pl-9 pr-3 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>
                {(["ALL", "LIVE", "UNVERIFIED", "LOCKED"] as const).map((f) => (
                  <button
                    key={f}
                    onClick={() => setVehicleFilter(f)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${vehicleFilter === f
                      ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                      : "border border-neutral-200 dark:border-zinc-800"
                      }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {filteredVehicles.map((v) => {
                  const insDays = daysUntil(v.insurance_expires_at);
                  const latraDays = daysUntil(v.latra_expires_at);
                  return (
                    <div
                      key={v.id}
                      className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]"
                    >
                      <div className="flex flex-col gap-4 md:flex-row md:items-center">
                        <img
                          src={resolveMediaUrl(v.image_url) || v.image_url}
                          alt={v.title}
                          className="h-20 w-full rounded-xl object-cover md:w-28"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-sm font-semibold">{v.title}</h3>
                            <span className="font-mono text-xs text-neutral-500">{v.plate_number}</span>
                            <Link href={`/cars/${v.slug}`} target="_blank">
                              <ExternalLink className="h-3.5 w-3.5 text-neutral-400 hover:text-[#0A0A0A] dark:hover:text-white" />
                            </Link>
                          </div>
                          <p className="mt-0.5 text-xs text-neutral-500">
                            Owner: <strong className="text-[#0A0A0A] dark:text-white">{v.owner_name}</strong> ({v.owner_email}) · {v.city} · {v.operating_zone}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                            <span className="rounded-md bg-neutral-100 px-2 py-0.5 font-semibold tabular-nums dark:bg-zinc-900">
                              {formatPrice(v.daily_rate_tzs)}/day
                            </span>
                            <span className="rounded-md border border-neutral-200 px-2 py-0.5 dark:border-zinc-700">
                              Insurance: {v.insurance_expires_at || "N/A"}{" "}
                              {insDays !== null && `(${insDays}d)`}
                            </span>
                            <span className="rounded-md border border-neutral-200 px-2 py-0.5 dark:border-zinc-700">
                              LATRA: {v.latra_expires_at || "N/A"}{" "}
                              {latraDays !== null && `(${latraDays}d)`}
                            </span>
                            {v.auto_locked_reason && (
                              <span className="rounded-md bg-red-500/15 px-2 py-0.5 font-semibold text-red-700 dark:text-red-400">
                                LOCKED: {v.auto_locked_reason}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {!v.is_verified && (
                            <button
                              onClick={() =>
                                updateVehicle(v.id, {
                                  is_verified: true,
                                  is_available: true,
                                  auto_locked_reason: "",
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-3.5 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" /> Approve
                            </button>
                          )}
                          {v.is_available ? (
                            <button
                              onClick={() => {
                                setLockVehicleId(v.id);
                                setLockReason("Compliance audit hold");
                              }}
                              className="inline-flex items-center gap-1 rounded-full border border-neutral-300 px-3.5 py-1.5 text-xs font-semibold dark:border-zinc-700 cursor-pointer"
                            >
                              <Lock className="h-3.5 w-3.5" /> Lock
                            </button>
                          ) : (
                            <button
                              onClick={() =>
                                updateVehicle(v.id, {
                                  is_available: true,
                                  auto_locked_reason: "",
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-full bg-[#0A0A0A] px-3.5 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                            >
                              <Unlock className="h-3.5 w-3.5" /> Unlock
                            </button>
                          )}
                          <button
                            onClick={() => deleteVehicle(v)}
                            className="flex h-8 w-8 items-center justify-center rounded-full border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/50 cursor-pointer"
                            title="Delete vehicle"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {lockVehicleId === v.id && (
                        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-4 dark:border-zinc-800">
                          <input
                            value={lockReason}
                            onChange={(e) => setLockReason(e.target.value)}
                            placeholder="Compliance lock reason (e.g. Expired commercial insurance)"
                            className="flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                          />
                          <button
                            onClick={() =>
                              updateVehicle(v.id, {
                                is_available: false,
                                auto_locked_reason: lockReason || "Admin compliance hold",
                              })
                            }
                            className="rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                          >
                            Confirm Lock
                          </button>
                          <button
                            onClick={() => setLockVehicleId(null)}
                            className="rounded-full border border-neutral-300 px-3 py-2 text-xs dark:border-zinc-700 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= 4. BOOKINGS, DEPOSITS & DISPUTES ================= */}
          {tab === "bookings" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {[
                  "ALL",
                  "REQUESTED",
                  "OWNER_APPROVED",
                  "READY_FOR_HANDOVER",
                  "ACTIVE",
                  "DISPUTED",
                  "COMPLETED",
                  "CANCELLED",
                ].map((s) => (
                  <button
                    key={s}
                    onClick={() => setBookingFilter(s)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${bookingFilter === s
                      ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                      : "border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]"
                      }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              {disputeBooking && (
                <form
                  onSubmit={submitDisputeAction}
                  className="rounded-2xl border-2 border-[#0A0A0A] bg-white p-6 dark:border-white dark:bg-[#111113]"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-base font-semibold">
                      Governance Case · {disputeBooking.booking_ref} ({disputeBooking.vehicle_title})
                    </h3>
                    <button
                      type="button"
                      onClick={() => setDisputeBooking(null)}
                      className="text-xs font-semibold text-neutral-500 cursor-pointer"
                    >
                      Close ✕
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-neutral-500">
                    Deposit Held: <strong>{formatPrice(disputeBooking.deposit_tzs)}</strong> · Renter:{" "}
                    {disputeBooking.renter_name} · Owner: {disputeBooking.owner_name}
                  </p>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <label className="text-xs font-medium text-neutral-500">
                      Administrative Action
                      <select
                        value={disputeAction}
                        onChange={(e) =>
                          setDisputeAction(e.target.value as "freeze" | "resolve" | "cancel")
                        }
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      >
                        <option value="freeze">Freeze Deposit (DISPUTE_HOLD)</option>
                        <option value="resolve">Resolve Dispute & Settle Deposit</option>
                        <option value="cancel">Force Cancel & Refund Deposit</option>
                      </select>
                    </label>
                    {disputeAction === "resolve" && (
                      <label className="text-xs font-medium text-neutral-500">
                        Verified Deduction from Deposit (TZS)
                        <input
                          type="number"
                          min={0}
                          max={disputeBooking.deposit_tzs}
                          value={disputeDeduct}
                          onChange={(e) => setDisputeDeduct(Number(e.target.value))}
                          className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                        />
                      </label>
                    )}
                    <label className="text-xs font-medium text-neutral-500 sm:col-span-2">
                      Official Admin Ruling / Audit Reason
                      <input
                        required
                        value={disputeNotes}
                        onChange={(e) => setDisputeNotes(e.target.value)}
                        placeholder="e.g., Verified Police e-Fine citation #TZ-8821 deducted; balance refunded."
                        className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      />
                    </label>
                  </div>
                  <div className="mt-4 flex justify-end">
                    <button
                      type="submit"
                      className="rounded-full bg-[#0A0A0A] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                    >
                      Execute Governance Ruling
                    </button>
                  </div>
                </form>
              )}

              <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                      <tr>
                        <th className="px-4 py-3">Booking</th>
                        <th className="px-4 py-3">Parties</th>
                        <th className="px-4 py-3">Financials & Deposit</th>
                        <th className="px-4 py-3">Evidence & Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                      {filteredBookings.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
                            No bookings match this filter.
                          </td>
                        </tr>
                      ) : (
                        filteredBookings.map((b) => (
                          <tr key={b.id}>
                            <td className="px-4 py-3.5">
                              <p className="font-mono font-semibold">{b.booking_ref}</p>
                              <p className="font-semibold">{b.vehicle_title}</p>
                              <p className="text-[11px] text-neutral-500">
                                {b.start_date} → {b.end_date} ({b.pickup_city})
                              </p>
                            </td>
                            <td className="px-4 py-3.5">
                              <p>
                                Renter: <strong>{b.renter_name}</strong>
                              </p>
                              <p className="text-[11px] text-neutral-500">Owner: {b.owner_name}</p>
                              {b.corporate_lpo_ref && (
                                <p className="font-mono text-[10px] text-neutral-500">
                                  LPO: {b.corporate_lpo_ref}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3.5 tabular-nums">
                              <p className="font-bold">{formatPrice(b.total_amount_tzs)}</p>
                              <p className="text-[11px] text-neutral-500">
                                {b.payment_method} · Deposit {formatPrice(b.deposit_tzs)} ({b.deposit_status})
                              </p>
                              {b.deposit_deducted_tzs > 0 && (
                                <p className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                                  Deducted: {formatPrice(b.deposit_deducted_tzs)}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="inline-flex rounded-full bg-[#0A0A0A] px-2.5 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                                {b.status}
                              </span>
                              <div className="mt-1 flex flex-wrap gap-1.5 text-[10px] text-neutral-500">
                                <span>{b.agreement_hash ? "Contract Signed" : "Unsigned"}</span>
                                <span>· {b.fines?.length || 0} fine(s)</span>
                              </div>
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <button
                                onClick={() => {
                                  setDisputeBooking(b);
                                  setDisputeAction(b.status === "DISPUTED" ? "resolve" : "freeze");
                                  setDisputeDeduct(0);
                                  setDisputeNotes(b.dispute_reason || "");
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-neutral-300 px-3 py-1.5 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white cursor-pointer"
                              >
                                <AlertTriangle className="h-3 w-3" /> Manage / Dispute
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ================= 5. OFFICIAL BROADCAST NOTICES ================= */}
          {tab === "broadcast" && (
            <form
              onSubmit={handleBroadcast}
              className="max-w-2xl space-y-4 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]"
            >
              <div>
                <h2 className="font-display text-base font-semibold">
                  Send Official Platform Notice / Compliance Alert
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Delivered directly to users&apos; in-app notification inbox and recorded in the
                  immutable audit log.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-neutral-500">
                  Audience
                  <select
                    value={bcTarget}
                    onChange={(e) =>
                      setBcTarget(e.target.value as "all" | "owners" | "renters" | "user")
                    }
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                  >
                    <option value="all">All Registered Users ({users.length})</option>
                    <option value="owners">All Fleet Businesses</option>
                    <option value="renters">All Individual Accounts</option>
                    <option value="user">Specific User</option>
                  </select>
                </label>

                {bcTarget === "user" && (
                  <label className="text-xs font-medium text-neutral-500">
                    Select Recipient
                    <select
                      required
                      value={bcUserId}
                      onChange={(e) => setBcUserId(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <option value="">Choose user...</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.email})
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <label className="block text-xs font-medium text-neutral-500">
                Notification Headline
                <input
                  required
                  value={bcTitle}
                  onChange={(e) => setBcTitle(e.target.value)}
                  placeholder="e.g., Reminder: Renew LATRA & Commercial Cover before Q2"
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                />
              </label>

              <label className="block text-xs font-medium text-neutral-500">
                Message Body
                <textarea
                  required
                  rows={4}
                  value={bcBody}
                  onChange={(e) => setBcBody(e.target.value)}
                  placeholder="Write clear instructions for renters or fleet operators..."
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2.5 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                />
              </label>

              <button
                type="submit"
                disabled={sendingBc}
                className="inline-flex items-center gap-2 rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                {sendingBc ? "Sending..." : "Dispatch Official Notice"}
              </button>
            </form>
          )}

          {/* ================= FINANCE, COMMISSIONS, DEBT & SUBSCRIPTIONS ================= */}
          {(tab === "finance" || tab === "finance_plans" || tab === "finance_rules") && token && (
            <AdminMonetizationView
              token={token}
              onNotify={notify}
              initialSubTab={
                tab === "finance_plans" ? "plans" : tab === "finance_rules" ? "rules" : "overview"
              }
            />
          )}

          {/* ================= 6. COMMISSIONS & PLATFORM RULES ================= */}
          {tab === "settings" && (
            <form
              onSubmit={handleSaveSettings}
              className="max-w-3xl space-y-6 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-zinc-800 dark:bg-[#111113]"
            >
              <div>
                <h2 className="font-display text-base font-semibold">
                  Marketplace Commissions & Regulatory Governance Rules
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Persisted live in PostgreSQL (`platform_settings`) and audited on every update.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="text-xs font-medium text-neutral-500">
                  Starter Owner Commission (%)
                  <input
                    type="number"
                    step="0.5"
                    value={cfg.individual_commission_pct}
                    onChange={(e) =>
                      setCfg({ ...cfg, individual_commission_pct: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </label>
                <label className="text-xs font-medium text-neutral-500">
                  Fleet Pro Commission (%)
                  <input
                    type="number"
                    step="0.5"
                    value={cfg.fleet_pro_commission_pct}
                    onChange={(e) =>
                      setCfg({ ...cfg, fleet_pro_commission_pct: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </label>
                <label className="text-xs font-medium text-neutral-500">
                  Enterprise LPO Commission (%)
                  <input
                    type="number"
                    step="0.5"
                    value={cfg.enterprise_commission_pct}
                    onChange={(e) =>
                      setCfg({ ...cfg, enterprise_commission_pct: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="text-xs font-medium text-neutral-500">
                  Post-Return Police e-Fine Reconciliation Window (Days)
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={cfg.efine_reconciliation_days}
                    onChange={(e) =>
                      setCfg({ ...cfg, efine_reconciliation_days: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </label>
                <label className="text-xs font-medium text-neutral-500">
                  Minimum Recommended Security Deposit (TZS)
                  <input
                    type="number"
                    min={0}
                    value={cfg.min_deposit_tzs}
                    onChange={(e) => setCfg({ ...cfg, min_deposit_tzs: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </label>
              </div>

              <div className="space-y-3 border-t border-neutral-200 pt-4 dark:border-zinc-800">
                <div>
                  <p className="text-xs font-semibold">Vehicle Categories (Owner Dropdown &amp; Search/AI Catalog)</p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    Owners fill their own Public Listing Title, but Vehicle Category is the canonical key used by marketplace filtering, AI matching, and search. Add, rename, regroup, or remove categories, then save.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-3 sm:grid-cols-12 dark:border-zinc-800 dark:bg-zinc-900">
                  <input
                    value={newCatId}
                    onChange={(e) => setNewCatId(e.target.value)}
                    placeholder="Category ID (e.g., Speed Boat)"
                    className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-3 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <input
                    value={newCatLabel}
                    onChange={(e) => setNewCatLabel(e.target.value)}
                    placeholder="Display label (e.g., Speed Boat / Dinghy)"
                    className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-3 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <select
                    value={newCatGroup}
                    onChange={(e) => setNewCatGroup(e.target.value)}
                    className="rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs sm:col-span-2 dark:border-zinc-700 dark:bg-zinc-950"
                  >
                    {VEHICLE_CATEGORY_GROUPS.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                  <input
                    value={newCatDesc}
                    onChange={(e) => setNewCatDesc(e.target.value)}
                    placeholder="Models / keywords"
                    className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-2 dark:border-zinc-700 dark:bg-zinc-950"
                  />
                  <button
                    type="button"
                    onClick={handleAddVehicleCategory}
                    className="rounded-lg bg-[#0A0A0A] px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer sm:col-span-2"
                  >
                    Add Category
                  </button>
                </div>
                <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                  {(cfg.vehicle_categories || []).map((cat, idx) => (
                    <div
                      key={cat.id}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-neutral-200 bg-neutral-50 p-2.5 sm:grid-cols-12 dark:border-zinc-800 dark:bg-zinc-900"
                    >
                      <div className="sm:col-span-3">
                        <p className="font-mono text-[11px] font-bold text-[#0A0A0A] dark:text-white">
                          {idx + 1}. {cat.id}
                        </p>
                        <select
                          value={cat.group}
                          onChange={(e) =>
                            handleUpdateVehicleCategory(cat.id, { group: e.target.value })
                          }
                          className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-2 py-1 text-[11px] dark:border-zinc-700 dark:bg-zinc-950"
                        >
                          {VEHICLE_CATEGORY_GROUPS.map((g) => (
                            <option key={g} value={g}>{g}</option>
                          ))}
                        </select>
                      </div>
                      <input
                        value={cat.label}
                        onChange={(e) =>
                          handleUpdateVehicleCategory(cat.id, { label: e.target.value })
                        }
                        aria-label={`${cat.id} display label`}
                        className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-4 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        value={cat.desc}
                        onChange={(e) =>
                          handleUpdateVehicleCategory(cat.id, { desc: e.target.value })
                        }
                        aria-label={`${cat.id} keywords`}
                        placeholder="Models / keywords"
                        className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-4 dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveVehicleCategory(cat.id)}
                        aria-label={`Remove ${cat.id}`}
                        className="flex items-center justify-center rounded-lg border border-neutral-200 px-2 py-1.5 text-neutral-400 transition-colors hover:border-red-300 hover:text-red-500 cursor-pointer sm:col-span-1 dark:border-zinc-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {(cfg.vehicle_categories || []).length === 0 && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400">
                      Add at least one vehicle category before saving — owners cannot publish without a category.
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-3 border-t border-neutral-200 pt-4 dark:border-zinc-800">
                <label className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs cursor-pointer dark:border-zinc-800 dark:bg-zinc-900">
                  <div>
                    <p className="font-semibold">Compliance Document Expiry Auto-Lock</p>
                    <p className="text-[11px] text-neutral-500">
                      Automatically pause listings when motor insurance or LATRA licences expire.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={cfg.auto_lock_expired_compliance}
                    onChange={(e) =>
                      setCfg({ ...cfg, auto_lock_expired_compliance: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0A0A0A]"
                  />
                </label>

                <label className="flex items-center justify-between rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-xs cursor-pointer dark:border-zinc-800 dark:bg-zinc-900">
                  <div>
                    <p className="font-semibold">Platform Maintenance Mode</p>
                    <p className="text-[11px] text-neutral-500">
                      Flag maintenance state across API configuration during scheduled upgrades.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={cfg.maintenance_mode}
                    onChange={(e) => setCfg({ ...cfg, maintenance_mode: e.target.checked })}
                    className="h-4 w-4 accent-[#0A0A0A]"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={savingSettings}
                className="rounded-full bg-[#0A0A0A] px-6 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                {savingSettings ? "Saving..." : "Save Governance Configuration"}
              </button>
            </form>
          )}

          {/* ================= NEW MODULES: TRAFFIC, REPORTS, PRO DRIVERS, SUPPORT, SECURITY, RBAC, LEGAL ================= */}
          {(tab === "traffic" || tab === "reports") && token && (
            <AdminTrafficReportsView
              mode={tab}
              traffic={traffic}
              rangeDays={trafficDays}
              onRangeChange={setTrafficDays}
              token={token}
            />
          )}

          {tab === "otp_center" && token && (
            <AdminOtpCenterView
              token={token}
              users={users}
              onNotify={notify}
              onReload={loadAll}
              onUpdateUser={updateUser}
            />
          )}

          {tab === "pro_drivers" && <AdminProDriversPanel />}

          {(tab === "support_tickets" || tab === "support_team") && token && (
            <AdminSupportManagementView
              mode={tab === "support_tickets" ? "tickets" : "team"}
              supportData={supportOverview}
              agents={supportAgents}
              users={users}
              token={token}
              onReload={loadAll}
              onUpdateUser={updateUser}
              onNotify={notify}
            />
          )}

          {(tab === "security" || tab === "rbac" || tab === "legal") && token && (
            <AdminSecurityGovernanceView
              mode={tab}
              security={securityData}
              legal={legalData}
              users={users}
              currentAdminId={user.id}
              token={token}
              onReload={loadAll}
              onUpdateUser={updateUser}
              onNotify={notify}
            />
          )}

          {/* ================= 7. IMMUTABLE AUDIT LOGS ================= */}
          {tab === "audit" && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {["ALL", "user", "vehicle", "booking", "settings", "notification"].map((ent) => (
                  <button
                    key={ent}
                    onClick={() => setAuditEntityFilter(ent)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold uppercase cursor-pointer ${auditEntityFilter === ent
                      ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                      : "border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]"
                      }`}
                  >
                    {ent}
                  </button>
                ))}
              </div>

              <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                      <tr>
                        <th className="px-4 py-3">Timestamp</th>
                        <th className="px-4 py-3">Actor</th>
                        <th className="px-4 py-3">Action</th>
                        <th className="px-4 py-3">Entity</th>
                        <th className="px-4 py-3">Summary</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                      {filteredLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
                            No audit records found for this filter.
                          </td>
                        </tr>
                      ) : (
                        filteredLogs.map((l) => (
                          <tr key={l.id}>
                            <td className="px-4 py-3 font-mono text-[11px] text-neutral-500 whitespace-nowrap">
                              {l.created_at ? new Date(l.created_at).toLocaleString() : "—"}
                            </td>
                            <td className="px-4 py-3 font-semibold whitespace-nowrap">{l.actor_name}</td>
                            <td className="px-4 py-3 font-mono text-[10px] font-bold uppercase">
                              {l.action}
                            </td>
                            <td className="px-4 py-3 uppercase text-[10px] font-semibold text-neutral-500">
                              {l.entity_type}
                            </td>
                            <td className="px-4 py-3">{l.summary}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* User KYC Inspection, Real-Time Verification & Clear Edit Slide-Over Drawer */}
      <UserVerificationDrawer
        targetUser={selectedUser}
        currentAdminId={user.id}
        token={token || undefined}
        onClose={() => setSelectedUserId(null)}
        onSavePatch={updateUser}
        onNotify={notify}
      />

      {/* Confirm Permanent User Deletion Modal */}
      {deleteTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113]">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
                <Trash2 className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-base font-bold text-[#0A0A0A] dark:text-white">
                  Delete User Permanently?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-zinc-400">
                  You are about to permanently remove{" "}
                  <strong className="text-[#0A0A0A] dark:text-white">
                    {deleteTargetUser.full_name}
                  </strong>{" "}
                  ({deleteTargetUser.email}). This action cascades and removes their profile,
                  owned vehicles, bookings, and driver records. This cannot be undone.
                </p>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={deletingUser}
                onClick={() => setDeleteTargetUser(null)}
                className="rounded-xl border border-neutral-200 px-4 py-2 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingUser}
                onClick={confirmDeleteUser}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {deletingUser ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
