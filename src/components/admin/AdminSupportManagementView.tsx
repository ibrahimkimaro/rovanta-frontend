"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Headphones,
  UserCheck,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Users,
  Loader2,
  Shield,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { AdminUserPatchPayload, AdminUserRow } from "@/components/admin/UserVerificationDrawer";

export interface SupportAgentRow {
  id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  city?: string | null;
  staff_role: string;
  is_admin: boolean;
  open_tickets: number;
  resolved_tickets: number;
  assigned_users: number;
}

export interface SupportTicketSummary {
  id: string;
  ticket_ref: string;
  user_id: string;
  user_name: string;
  user_email: string;
  user_account_type: string;
  assigned_agent_id?: string | null;
  assigned_agent_name?: string | null;
  category: string;
  priority: string;
  status: string;
  subject: string;
  messages_count: number;
  updated_at?: string | null;
}

export interface AdminSupportOverview {
  counts: {
    total: number;
    open: number;
    in_progress: number;
    escalated: number;
    resolved: number;
    assigned_to_me: number;
    unassigned: number;
  };
  tickets: SupportTicketSummary[];
}

export function AdminSupportManagementView({
  mode,
  supportData,
  agents,
  users,
  token,
  onReload,
  onUpdateUser,
  onNotify,
}: {
  mode: "tickets" | "team";
  supportData: AdminSupportOverview | null;
  agents: SupportAgentRow[];
  users: AdminUserRow[];
  token: string;
  onReload: () => Promise<void>;
  onUpdateUser: (u: AdminUserRow, patch: AdminUserPatchPayload) => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [promoteUserId, setPromoteUserId] = useState("");
  const [assignCustomerId, setAssignCustomerId] = useState("");
  const [assignAgentId, setAssignAgentId] = useState("");
  const [busy, setBusy] = useState(false);

  const handlePromoteSupportAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = users.find((u) => u.id === promoteUserId);
    if (!target) return;
    setBusy(true);
    try {
      await onUpdateUser(target, { staff_role: "support_agent" } as AdminUserPatchPayload);
      setPromoteUserId("");
      onNotify(`${target.full_name} is now a Customer Support Agent with access to /support.`);
      await onReload();
    } finally {
      setBusy(false);
    }
  };

  const handleAssignUserToAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignCustomerId) return;
    setBusy(true);
    try {
      const res = await apiFetch<{ assigned_agent_name?: string; reassigned_tickets: number }>(
        "/api/support/admin/assign-user",
        {
          method: "POST",
          body: JSON.stringify({
            user_id: assignCustomerId,
            agent_id: assignAgentId || null,
            reassign_open_tickets: true,
          }),
        },
        token
      );
      setAssignCustomerId("");
      setAssignAgentId("");
      onNotify(
        res.assigned_agent_name
          ? `User assigned to Support Agent ${res.assigned_agent_name} (${res.reassigned_tickets} ticket(s) synced).`
          : "User support agent assignment cleared."
      );
      await onReload();
    } finally {
      setBusy(false);
    }
  };

  const assignTicketAgent = async (ticketId: string, agentId: string) => {
    if (!agentId) return;
    await apiFetch(
      `/api/support/tickets/${ticketId}`,
      { method: "PATCH", body: JSON.stringify({ assigned_agent_id: agentId }) },
      token
    );
    onNotify("Support ticket reassigned live.");
    await onReload();
  };

  const counts = supportData?.counts;
  const tickets = supportData?.tickets || [];

  return (
    <div className="space-y-6">
      {/* Header Banner + Launch Independent Support Portal Button */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]">
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white">
            <Headphones className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold tracking-tight">
              {mode === "tickets"
                ? "Customer Support Queue & Ticket Oversight"
                : "Customer Support Team & User Assignments"}
            </h2>
            <p className="text-xs text-neutral-500">
              Assign users as Support Agents or link customers to dedicated agents. Agents work inside the independent Customer Support Portal.
            </p>
          </div>
        </div>
        <Link
          href="/support"
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-white hover:opacity-90 dark:bg-white dark:text-[#0A0A0A]"
        >
          Open Independent Support Portal (/support)
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: "Open Tickets", val: counts?.open ?? 0, icon: Clock },
          { label: "In Progress", val: counts?.in_progress ?? 0, icon: Headphones },
          { label: "Escalated", val: counts?.escalated ?? 0, icon: AlertTriangle },
          { label: "Unassigned", val: counts?.unassigned ?? 0, icon: Users },
          { label: "Resolved", val: counts?.resolved ?? 0, icon: CheckCircle2 },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="rounded-xl border border-neutral-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#111113]"
            >
              <p className="flex items-center gap-1.5 text-[11px] text-neutral-500">
                <Icon className="h-3.5 w-3.5" /> {k.label}
              </p>
              <p className="mt-1 font-display text-xl font-bold tabular-nums">{k.val}</p>
            </div>
          );
        })}
      </div>

      {mode === "team" ? (
        <div className="space-y-6">
          {/* Two Action Forms: 1) Assign User as Support Agent, 2) Assign Customer to Support Agent */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form
              onSubmit={handlePromoteSupportAgent}
              className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]"
            >
              <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                <Shield className="h-4 w-4 text-blue-500" />
                Assign Any User as a Customer Support Agent
              </h3>
              <p className="text-[11px] text-neutral-500">
                Grants RBAC `support_agent` role with independent access to `/support` (masked PII enforced by ABAC).
              </p>
              <select
                required
                value={promoteUserId}
                onChange={(e) => setPromoteUserId(e.target.value)}
                className="w-full rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <option value="">Select user to make Support Agent...</option>
                {users
                  .filter((u) => (u as AdminUserRow & { staff_role?: string }).staff_role !== "support_agent")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.email}) · {u.account_type}
                    </option>
                  ))}
              </select>
              <button
                type="submit"
                disabled={busy || !promoteUserId}
                className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-40 cursor-pointer"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />}
                Grant Support Agent Role
              </button>
            </form>

            <form
              onSubmit={handleAssignUserToAgent}
              className="space-y-3 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-zinc-800 dark:bg-[#111113]"
            >
              <h3 className="flex items-center gap-2 font-display text-sm font-bold">
                <UserCheck className="h-4 w-4 text-emerald-500" />
                Assign Customer Account to Dedicated Support Agent
              </h3>
              <p className="text-[11px] text-neutral-500">
                Routes all new and active support tickets for that customer directly to their dedicated agent.
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <select
                  required
                  value={assignCustomerId}
                  onChange={(e) => setAssignCustomerId(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <option value="">Select customer...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.email})
                    </option>
                  ))}
                </select>
                <select
                  value={assignAgentId}
                  onChange={(e) => setAssignAgentId(e.target.value)}
                  className="rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <option value="">Unassigned / Auto-Queue</option>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.full_name} ({a.staff_role.replace(/_/g, " ")})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={busy || !assignCustomerId}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0A0A0A] px-4 py-2 text-xs font-bold text-white disabled:opacity-40 dark:bg-white dark:text-[#0A0A0A] cursor-pointer"
              >
                Assign Customer to Agent
              </button>
            </form>
          </div>

          {/* Active Support Agents Roster */}
          <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
            <div className="border-b border-neutral-200 px-5 py-3.5 dark:border-zinc-800">
              <h3 className="font-display text-sm font-bold">Active Customer Support Team ({agents.length})</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                  <tr>
                    <th className="px-4 py-2.5">Agent</th>
                    <th className="px-4 py-2.5">Role</th>
                    <th className="px-4 py-2.5">Assigned Users</th>
                    <th className="px-4 py-2.5">Open Tickets</th>
                    <th className="px-4 py-2.5">Resolved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                  {agents.map((a) => (
                    <tr key={a.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{a.full_name}</p>
                        <p className="text-[11px] text-neutral-500">
                          {a.email} · {a.city || "Tanzania"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-blue-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-blue-700 dark:text-blue-400">
                          {a.staff_role.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums">{a.assigned_users}</td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums text-amber-600 dark:text-amber-400">
                        {a.open_tickets}
                      </td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                        {a.resolved_tickets}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* TICKETS QUEUE TABLE */
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-zinc-800 dark:bg-[#111113]">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-[10px] uppercase text-neutral-500 dark:border-zinc-800 dark:bg-zinc-900">
                <tr>
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Priority & Status</th>
                  <th className="px-4 py-3">Assigned Agent</th>
                  <th className="px-4 py-3 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-zinc-800">
                {tickets.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-neutral-500">
                      No support tickets submitted yet. Users and agents can open & manage cases on{" "}
                      <Link href="/support" className="font-semibold underline">
                        /support
                      </Link>
                      .
                    </td>
                  </tr>
                ) : (
                  tickets.map((t) => (
                    <tr key={t.id}>
                      <td className="px-4 py-3">
                        <p className="font-mono text-[11px] font-bold">{t.ticket_ref}</p>
                        <p className="font-semibold">{t.subject}</p>
                        <p className="text-[10px] uppercase text-neutral-400">
                          {t.category.replace(/_/g, " ")} · {t.messages_count} msg(s)
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{t.user_name}</p>
                        <p className="text-[11px] text-neutral-500">{t.user_email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-[#0A0A0A] px-2 py-0.5 text-[10px] font-bold text-white dark:bg-white dark:text-[#0A0A0A]">
                          {t.status}
                        </span>
                        <span className="ml-1.5 rounded bg-neutral-100 px-1.5 py-0.5 font-mono text-[10px] font-bold dark:bg-zinc-800">
                          {t.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={t.assigned_agent_id || ""}
                          onChange={(e) => assignTicketAgent(t.id, e.target.value)}
                          className="rounded-lg border border-neutral-200 bg-neutral-50 px-2.5 py-1 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                        >
                          <option value="">Unassigned</option>
                          {agents.map((a) => (
                            <option key={a.id} value={a.id}>
                              {a.full_name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/support?ticket=${t.id}`}
                          className="inline-flex items-center gap-1 rounded-full border border-neutral-300 px-3 py-1 text-[11px] font-semibold hover:border-[#0A0A0A] dark:border-zinc-700 dark:hover:border-white"
                        >
                          Handle <ExternalLink className="h-3 w-3" />
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
