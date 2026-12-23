"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Moon,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sun,
  Users,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { LiveSupportPanel } from "@/components/support/LiveSupportPanel";

interface SupportMessageItem {
  id: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  body: string;
  is_internal: boolean;
  created_at?: string | null;
}

interface SupportTicketDetail {
  id: string;
  ticket_ref: string;
  user_id: string;
  user_name: string;
  user_business_name?: string | null;
  user_email: string;
  user_phone?: string | null;
  user_city?: string | null;
  user_account_type: string;
  user_verification_status: string;
  user_nida_masked?: string | null;
  user_licence_masked?: string | null;
  assigned_agent_id?: string | null;
  assigned_agent_name?: string | null;
  assigned_agent_email?: string | null;
  category: string;
  priority: string;
  status: string;
  subject: string;
  description: string;
  resolution_note?: string | null;
  resolved_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  messages_count: number;
  user_bookings_count?: number;
  messages?: SupportMessageItem[];
}

interface TicketsResponse {
  counts: {
    total: number;
    open: number;
    in_progress: number;
    escalated: number;
    resolved: number;
    assigned_to_me: number;
    unassigned: number;
  };
  tickets: SupportTicketDetail[];
}

interface AssignedCustomerRow {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  city?: string | null;
  account_type: string;
  verification_status: string;
  nida_masked?: string | null;
  licence_masked?: string | null;
}

const CATEGORIES = [
  { id: "general", label: "General Help" },
  { id: "kyc_verification", label: "KYC & Document Verification" },
  { id: "booking_dispute", label: "Booking & Trip Dispute" },
  { id: "payment_issue", label: "Payment & Receipt Issue" },
  { id: "vehicle_safety", label: "Vehicle Safety / Compliance" },
  { id: "account_security", label: "Account & Security Alert" },
];

export default function IndependentSupportPortalPage() {
  const router = useRouter();
  const { user, token, chatToken, loading: authLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const isStaff = Boolean(
    user &&
      (user.is_admin ||
        user.staff_role === "support_agent" ||
        user.staff_role === "compliance_officer" ||
        user.staff_role === "super_admin")
  );

  const [view, setView] = useState<"tickets" | "customers" | "live">("tickets");
  const [scope, setScope] = useState<"all" | "mine" | "unassigned" | "escalated">("all");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQ, setSearchQ] = useState("");

  const [data, setData] = useState<TicketsResponse | null>(null);
  const [assignedUsers, setAssignedUsers] = useState<AssignedCustomerRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTicket, setActiveTicket] = useState<SupportTicketDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingTicket, setLoadingTicket] = useState(false);

  // Reply state
  const [replyText, setReplyText] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);

  // Staff ticket update state
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [resolutionDraft, setResolutionDraft] = useState("");

  // New ticket modal (Customer / Any user)
  const [showNewModal, setShowNewModal] = useState(false);
  const [newCat, setNewCat] = useState("general");
  const [newPriority, setNewPriority] = useState("MEDIUM");
  const [newSubject, setNewSubject] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creatingTicket, setCreatingTicket] = useState(false);

  const [toast, setToast] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    setErrMsg(null);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/auth?next=/support");
    }
  }, [authLoading, user, router]);

  const loadList = useCallback(async () => {
    const activeToken = tokenRef.current;
    if (!activeToken || !user) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ scope, status_filter: statusFilter });
      if (searchQ.trim()) qs.set("q", searchQ.trim());
      const [res, custs] = await Promise.all([
        apiFetch<TicketsResponse>(`/api/support/tickets?${qs.toString()}`, {}, activeToken),
        isStaff
          ? apiFetch<AssignedCustomerRow[]>("/api/support/assigned-users", {}, activeToken).catch(() => [])
          : Promise.resolve([] as AssignedCustomerRow[]),
      ]);
      setData(res);
      setAssignedUsers(custs);
      if (res.tickets.length > 0 && !selectedId) {
        setSelectedId(res.tickets[0].id);
      }
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not load support desk");
    } finally {
      setLoading(false);
    }
  }, [user, scope, statusFilter, searchQ, isStaff, selectedId]);

  const loadTicketDetail = useCallback(async (tid: string) => {
    const activeToken = tokenRef.current;
    if (!activeToken) return;
    setLoadingTicket(true);
    try {
      const detail = await apiFetch<SupportTicketDetail>(`/api/support/tickets/${tid}`, {}, activeToken);
      setActiveTicket(detail);
      setResolutionDraft(detail.resolution_note || "");
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not load ticket details");
    } finally {
      setLoadingTicket(false);
    }
  }, []);

  useEffect(() => {
    if (token && user) loadList();
  }, [token, user, loadList]);

  useEffect(() => {
    if (selectedId && token) loadTicketDetail(selectedId);
  }, [selectedId, token, loadTicketDetail]);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenRef.current) return;
    setCreatingTicket(true);
    setErrMsg(null);
    try {
      const created = await apiFetch<SupportTicketDetail>(
        "/api/support/tickets",
        {
          method: "POST",
          body: JSON.stringify({
            category: newCat,
            priority: newPriority,
            subject: newSubject.trim(),
            description: newDesc.trim(),
          }),
        },
        tokenRef.current
      );
      setShowNewModal(false);
      setNewSubject("");
      setNewDesc("");
      setSelectedId(created.id);
      setActiveTicket(created);
      notify(`Support ticket ${created.ticket_ref} created!`);
      loadList();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not create ticket");
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tokenRef.current || !activeTicket || !replyText.trim()) return;
    setSendingReply(true);
    setErrMsg(null);
    try {
      await apiFetch(
        `/api/support/tickets/${activeTicket.id}/messages`,
        {
          method: "POST",
          body: JSON.stringify({
            body: replyText.trim(),
            is_internal: isStaff ? isInternalNote : false,
          }),
        },
        tokenRef.current
      );
      setReplyText("");
      setIsInternalNote(false);
      await loadTicketDetail(activeTicket.id);
      await loadList();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not send message");
    } finally {
      setSendingReply(false);
    }
  };

  const handleUpdateTicket = async (patch: { status?: string; priority?: string; resolution_note?: string }) => {
    if (!tokenRef.current || !activeTicket) return;
    setUpdatingStatus(true);
    setErrMsg(null);
    try {
      const updated = await apiFetch<SupportTicketDetail>(
        `/api/support/tickets/${activeTicket.id}`,
        { method: "PATCH", body: JSON.stringify(patch) },
        tokenRef.current
      );
      setActiveTicket(updated);
      notify(`Ticket ${updated.ticket_ref} updated.`);
      loadList();
    } catch (e) {
      setErrMsg(e instanceof Error ? e.message : "Could not update ticket");
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-xs text-neutral-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading Support Desk…
      </div>
    );
  }

  const backHref = user.is_admin
    ? "/admin"
    : user.account_type === "business"
    ? "/owner"
    : user.account_type === "driver"
    ? "/driver"
    : "/renter";

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-[#0A0A0A] dark:bg-[#09090B] dark:text-[#FAFAFA]">
      {/* Independent Customer Support Header */}
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur-md dark:border-zinc-800 dark:bg-[#09090B]/95 sm:px-8">
        <div className="mx-auto flex w-full max-w-full items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={backHref}
              className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-semibold hover:border-[#0A0A0A] dark:border-zinc-800 dark:hover:border-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back</span>
            </Link>
            <div className="flex items-center gap-2 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]">
                <Headphones className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h1 className="truncate font-display text-sm font-bold">
                  MyRydeLink Customer Support {isStaff ? "· Agent Desk" : "· Help Center"}
                </h1>
                <p className="truncate text-[11px] text-neutral-500">
                  {isStaff
                    ? `ABAC-Secured Support Portal (${user.staff_role || "admin"} · Masked PII)`
                    : "Direct support tickets with your assigned MyRydeLink specialist"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> New Ticket
            </button>
            <button
              type="button"
              onClick={loadList}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 dark:border-zinc-800 cursor-pointer"
              title="Refresh"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 dark:border-zinc-800 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                router.replace("/auth");
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-neutral-200 text-neutral-500 hover:text-red-600 dark:border-zinc-800 cursor-pointer"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-full space-y-5 p-4 sm:p-6">
        {toast && (
          <div className="rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white">{toast}</div>
        )}
        {errMsg && (
          <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
            {errMsg}
          </div>
        )}

        {/* KPI Bar */}
        {data && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              { label: "Total Tickets", val: data.counts.total },
              { label: "Open", val: data.counts.open },
              { label: "In Progress", val: data.counts.in_progress },
              { label: "Escalated", val: data.counts.escalated },
              { label: "Resolved", val: data.counts.resolved },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-2xl border border-neutral-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-[#111113]"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-400">{k.label}</p>
                <p className="mt-1 font-display text-xl font-bold tabular-nums">{k.val}</p>
              </div>
            ))}
          </div>
        )}

        {/* Staff View Switcher (Tickets vs Assigned Customers) */}
        {isStaff && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setView("tickets")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
                  view === "tickets"
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" /> Tickets Queue ({data?.counts.total || 0})
              </button>
              <button
                type="button"
                onClick={() => setView("customers")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
                  view === "customers"
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]"
                }`}
              >
                <Users className="h-3.5 w-3.5" /> Assigned Customers ({assignedUsers.length})
              </button>
              <button
                type="button"
                onClick={() => setView("live")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold cursor-pointer ${
                  view === "live"
                    ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                    : "border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]"
                }`}
              >
                <Headphones className="h-3.5 w-3.5" /> Live Support
              </button>
            </div>
            {view === "tickets" && (
              <div className="flex flex-wrap gap-1.5 text-xs">
                {(["all", "mine", "unassigned", "escalated"] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setScope(sc)}
                    className={`rounded-full px-3 py-1 font-semibold capitalize cursor-pointer ${
                      scope === sc
                        ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                        : "border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ASSIGNED CUSTOMERS TAB (Support Agent View — ABAC Masked PII) */}
        {isStaff && view === "customers" && (
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
            <div className="border-b border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
              <h2 className="font-display text-sm font-bold">Assigned Customer Accounts (ABAC Masked View)</h2>
              <p className="text-[11px] text-neutral-500">
                Customers assigned to you by Platform Administrators. Raw NIDA &amp; Licence numbers are masked automatically by ABAC policy.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase tracking-wider text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Account</th>
                    <th className="px-4 py-3">KYC Status</th>
                    <th className="px-4 py-3">Masked ID / Licence</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                  {assignedUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-neutral-500">
                        No users are assigned to your support queue yet. Admins can assign users from Admin → Customer Support.
                      </td>
                    </tr>
                  ) : (
                    assignedUsers.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-semibold">{c.full_name}</td>
                        <td className="px-4 py-3 text-neutral-500">
                          {c.email} {c.phone ? `· ${c.phone}` : ""}
                        </td>
                        <td className="px-4 py-3 uppercase text-[10px] font-bold">{c.account_type}</td>
                        <td className="px-4 py-3">
                          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                            {c.verification_status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-neutral-500">
                          {c.nida_masked || "—"} / {c.licence_masked || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* LIVE SUPPORT TAB (Staff realtime direct chat with suspended/unverified accounts) */}
        {isStaff && view === "live" && (
          <LiveSupportPanel token={token || ""} chatToken={chatToken} currentUserId={user.id} />
        )}

        {/* SPLIT-PANE TICKETS WORKSPACE */}
        {view === "tickets" && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left List */}
            <div className="space-y-3 lg:col-span-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-400" />
                  <input
                    value={searchQ}
                    onChange={(e) => setSearchQ(e.target.value)}
                    placeholder="Search ref, subject, user..."
                    className="h-9 w-full rounded-xl border border-neutral-200 bg-white pl-8 pr-3 text-xs dark:border-zinc-800 dark:bg-[#111113]"
                  />
                </div>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="h-9 rounded-xl border border-neutral-200 bg-white px-2.5 text-xs dark:border-zinc-800 dark:bg-[#111113]"
                >
                  {["ALL", "OPEN", "IN_PROGRESS", "WAITING_USER", "ESCALATED", "RESOLVED", "CLOSED"].map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-2 max-h-[68vh] overflow-y-auto pr-1">
                {!data || data.tickets.length === 0 ? (
                  <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-zinc-800 dark:bg-[#111113]">
                    No support tickets yet. Click <strong>+ New Ticket</strong> to reach support.
                  </div>
                ) : (
                  data.tickets.map((t) => {
                    const sel = selectedId === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setSelectedId(t.id)}
                        className={`w-full rounded-2xl border p-3.5 text-left text-xs transition-all cursor-pointer ${
                          sel
                            ? "border-[#0A0A0A] bg-[#0A0A0A] text-white dark:border-white dark:bg-white dark:text-[#0A0A0A]"
                            : "border-neutral-200 bg-white hover:border-neutral-400 dark:border-zinc-800 dark:bg-[#111113]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold">{t.ticket_ref}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
                              sel
                                ? "bg-white/20 text-white dark:bg-black/15 dark:text-[#0A0A0A]"
                                : t.priority === "URGENT" || t.status === "ESCALATED"
                                ? "bg-red-500/15 text-red-700 dark:text-red-300"
                                : "bg-neutral-100 text-neutral-600 dark:bg-zinc-800 dark:text-zinc-300"
                            }`}
                          >
                            {t.status.replace(/_/g, " ")}
                          </span>
                        </div>
                        <p className="mt-1 font-semibold line-clamp-1">{t.subject}</p>
                        <p className={`mt-1 text-[11px] truncate ${sel ? "opacity-80" : "text-neutral-500"}`}>
                          {t.user_name} · {t.priority} · {t.messages_count} msg(s)
                        </p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Active Thread */}
            <div className="lg:col-span-8">
              {loadingTicket ? (
                <div className="flex h-96 items-center justify-center rounded-3xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
                  <Loader2 className="h-5 w-5 animate-spin text-neutral-400" />
                </div>
              ) : !activeTicket ? (
                <div className="flex h-96 flex-col items-center justify-center rounded-3xl border border-neutral-200 bg-white p-8 text-center text-xs text-neutral-500 dark:border-zinc-800 dark:bg-[#111113]">
                  <Headphones className="mb-3 h-8 w-8 text-neutral-300 dark:text-zinc-700" />
                  Select a ticket on the left or open a new support case.
                </div>
              ) : (
                <div className="flex flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
                  {/* Ticket Header */}
                  <div className="border-b border-neutral-200 p-5 dark:border-zinc-800 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold">{activeTicket.ticket_ref}</span>
                          <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[10px] font-bold uppercase dark:bg-zinc-800">
                            {activeTicket.status.replace(/_/g, " ")}
                          </span>
                          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                            {activeTicket.priority}
                          </span>
                        </div>
                        <h2 className="mt-1 font-display text-base font-bold">{activeTicket.subject}</h2>
                        <p className="mt-0.5 text-xs text-neutral-500">
                          {activeTicket.user_name} ({activeTicket.user_email}) ·{" "}
                          {activeTicket.assigned_agent_name
                            ? `Assigned Specialist: ${activeTicket.assigned_agent_name}`
                            : "Unassigned"}
                        </p>
                      </div>

                      {isStaff && (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            disabled={updatingStatus}
                            value={activeTicket.status}
                            onChange={(e) => handleUpdateTicket({ status: e.target.value })}
                            className="h-8 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-900"
                          >
                            {["OPEN", "IN_PROGRESS", "WAITING_USER", "ESCALATED", "RESOLVED", "CLOSED"].map((s) => (
                              <option key={s} value={s}>{s.replace(/_/g, " ")}</option>
                            ))}
                          </select>
                          <select
                            disabled={updatingStatus}
                            value={activeTicket.priority}
                            onChange={(e) => handleUpdateTicket({ priority: e.target.value })}
                            className="h-8 rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 text-xs font-semibold dark:border-zinc-700 dark:bg-zinc-900"
                          >
                            {["LOW", "MEDIUM", "HIGH", "URGENT"].map((p) => (
                              <option key={p} value={p}>{p}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {/* ABAC Masked Context Strip for Support Staff */}
                    {isStaff && (
                      <div className="flex flex-wrap items-center gap-3 rounded-xl bg-neutral-50 px-3 py-2 text-[11px] text-neutral-600 dark:bg-zinc-900 dark:text-zinc-300">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> KYC: {activeTicket.user_verification_status}
                        </span>
                        <span>NIDA: <strong className="font-mono">{activeTicket.user_nida_masked || "—"}</strong></span>
                        <span>Licence: <strong className="font-mono">{activeTicket.user_licence_masked || "—"}</strong></span>
                        <span>Bookings: <strong>{activeTicket.user_bookings_count ?? 0}</strong></span>
                      </div>
                    )}
                  </div>

                  {/* Conversation Messages */}
                  <div className="max-h-[45vh] space-y-3 overflow-y-auto p-5 bg-neutral-50/50 dark:bg-zinc-950/30">
                    {(activeTicket.messages || []).map((m) => {
                      const mine = m.sender_id === user.id;
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                        >
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs ${
                              m.is_internal
                                ? "border border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
                                : mine
                                ? "bg-[#0A0A0A] text-white dark:bg-white dark:text-[#0A0A0A]"
                                : "border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
                            }`}
                          >
                            <div className="mb-1 flex items-center gap-2 text-[10px] opacity-75">
                              <span className="font-bold">{m.sender_name}</span>
                              {m.is_internal && (
                                <span className="inline-flex items-center gap-0.5 font-bold uppercase">
                                  <Lock className="h-2.5 w-2.5" /> Internal Staff Note
                                </span>
                              )}
                            </div>
                            <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Reply Composer */}
                  <form onSubmit={handleSendReply} className="border-t border-neutral-200 p-4 dark:border-zinc-800 space-y-2.5">
                    {isStaff && (
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <label className="inline-flex items-center gap-1.5 font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isInternalNote}
                            onChange={(e) => setIsInternalNote(e.target.checked)}
                            className="h-3.5 w-3.5 accent-amber-600"
                          />
                          <Lock className="h-3 w-3 text-amber-600" /> Internal staff-only note (hidden from customer)
                        </label>
                        {activeTicket.status !== "RESOLVED" && (
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateTicket({
                                status: "RESOLVED",
                                resolution_note: resolutionDraft || "Resolved by Customer Support.",
                              })
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1 font-bold text-white cursor-pointer"
                          >
                            <CheckCircle2 className="h-3 w-3" /> Mark Resolved
                          </button>
                        )}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder={isInternalNote ? "Write an internal note for support & admins..." : "Write your reply..."}
                        className="h-10 flex-1 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                      />
                      <button
                        type="submit"
                        disabled={sendingReply || !replyText.trim()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A0A0A] px-4 text-xs font-bold text-white disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
                      >
                        {sendingReply ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                        Send
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* New Support Ticket Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleCreateTicket}
            className="w-full max-w-md rounded-3xl border border-neutral-200 bg-white p-6 shadow-2xl dark:border-zinc-800 dark:bg-[#111113] space-y-4 text-xs"
          >
            <div>
              <h3 className="font-display text-base font-bold">Open New Support Ticket</h3>
              <p className="mt-0.5 text-neutral-500">
                Routed automatically to your assigned MyRydeLink Support Specialist.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="font-semibold">
                Category
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-2.5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>
              <label className="font-semibold">
                Priority
                <select
                  value={newPriority}
                  onChange={(e) => setNewPriority(e.target.value)}
                  className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-2.5 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {["LOW", "MEDIUM", "HIGH", "URGENT"].map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block font-semibold">
              Subject *
              <input
                required
                minLength={4}
                value={newSubject}
                onChange={(e) => setNewSubject(e.target.value)}
                placeholder="Brief summary of your issue"
                className="mt-1 h-9 w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
            <label className="block font-semibold">
              Details *
              <textarea
                required
                minLength={10}
                rows={4}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Describe what happened, booking ref, or document details..."
                className="mt-1 w-full rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-zinc-800 dark:bg-zinc-900"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-full border border-neutral-200 px-4 py-2 font-semibold dark:border-zinc-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingTicket}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-5 py-2 font-bold text-white dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                {creatingTicket && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Submit Ticket
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
