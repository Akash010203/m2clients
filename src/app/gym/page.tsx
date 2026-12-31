"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  CalendarCheck,
  MessageCircle,
  ReceiptIndianRupee,
  RefreshCw,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { formatInr } from "@/lib/gym/validation";
import { formatDateIndian } from "@/lib/templates/presets";

interface OverviewData {
  gymName: string;
  today: string;
  settings: {
    expiring_soon_days: number;
    inactive_member_days: number;
  };
  kpis: {
    activeMembers: number;
    frozenMembers: number;
    totalMembers: number;
    todayCheckIns: number;
    expiringSoonCount: number;
    expiredCount: number;
    monthlyCollections: number;
    pendingDues: number;
    monthlyExpenses: number;
    monthlyPaidExpenses: number;
    netCashflow: number;
    openLeads: number;
    pendingFollowUpsCount: number;
  };
  expiringSoon: Array<{
    subscriptionId: string;
    memberId: string;
    memberName: string;
    memberCode: string;
    phone: string;
    planName: string;
    endDate: string;
    daysLeft: number;
    status: string;
    waUrl: string;
  }>;
  inactiveMembers: Array<{
    memberId: string;
    memberName: string;
    memberCode: string;
    phone: string;
    lastVisitedOn: string | null;
    daysAbsent: number | null;
    waUrl: string;
  }>;
  pendingFollowUps: Array<{
    followUpId: string;
    enquiryId: string;
    name: string;
    phone: string;
    status: string;
    dueDate: string;
    method: string;
    waUrl: string | null;
  }>;
}

export default function GymDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/gym/overview", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load dashboard");
      setData(json as OverviewData);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="glass-shimmer h-28 rounded-[30px]" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-shimmer h-24 rounded-[28px]" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <LiquidGlass radius={30} className="p-6 text-center">
        <p className="text-sm font-semibold text-rose-700">
          {error ?? "Unable to load Gym dashboard"}
        </p>
        <button
          type="button"
          onClick={() => void load()}
          className="glass-pill mt-3 inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-slate-800"
        >
          <RefreshCw className="h-3.5 w-3.5" /> Retry
        </button>
      </LiquidGlass>
    );
  }

  const { kpis } = data;
  const maxCash = Math.max(kpis.monthlyCollections, kpis.monthlyPaidExpenses, 1);
  const collPct = Math.round((kpis.monthlyCollections / maxCash) * 100);
  const expPct = Math.round((kpis.monthlyPaidExpenses / maxCash) * 100);

  return (
    <div className="space-y-5">
      {/* Hero Banner */}
      <LiquidGlass radius={32} bezel={26} depth={44} zoom={1.09} fringe={0.18} blur={0.9} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {data.gymName} Overview
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">
              Live renewals, attendance, fee collections, expenses &amp; leads • {formatDateIndian(data.today)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/gym/attendance"
              className="glass-pill inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-slate-800"
            >
              <CalendarCheck className="h-4 w-4 text-sky-700" />
              Check-in Desk
            </Link>
            <Link
              href="/gym/members"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md shadow-blue-500/25"
            >
              <Users className="h-4 w-4" />
              Enroll Member
            </Link>
          </div>
        </div>
      </LiquidGlass>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <LiquidGlass interactive radius={28} bezel={22} depth={40} zoom={1.08} fringe={0.16} blur={0.9} className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Users className="h-3.5 w-3.5 text-sky-600" /> Active Members
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{kpis.activeMembers}</p>
          <p className="text-[11px] text-slate-500">
            {kpis.frozenMembers} frozen • {kpis.totalMembers} total
          </p>
        </LiquidGlass>

        <LiquidGlass interactive radius={28} bezel={22} depth={40} zoom={1.08} fringe={0.16} blur={0.9} className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <CalendarCheck className="h-3.5 w-3.5 text-teal-600" /> Check-ins Today
          </p>
          <p className="mt-1 text-2xl font-bold text-teal-700">{kpis.todayCheckIns}</p>
          <p className="text-[11px] text-slate-500">
            {data.inactiveMembers.length} absent {data.settings.inactive_member_days}+ days
          </p>
        </LiquidGlass>

        <LiquidGlass interactive radius={28} bezel={22} depth={40} zoom={1.08} fringe={0.16} blur={0.9} className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <ReceiptIndianRupee className="h-3.5 w-3.5 text-blue-600" /> Month Collected
          </p>
          <p className="mt-1 text-2xl font-bold text-blue-700">
            {formatInr(kpis.monthlyCollections)}
          </p>
          <p className="text-[11px] text-amber-700">
            {formatInr(kpis.pendingDues)} dues pending
          </p>
        </LiquidGlass>

        <LiquidGlass interactive radius={28} bezel={22} depth={40} zoom={1.08} fringe={0.16} blur={0.9} className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <UserPlus className="h-3.5 w-3.5 text-indigo-600" /> Open Leads
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{kpis.openLeads}</p>
          <p className="text-[11px] text-slate-500">
            {kpis.pendingFollowUpsCount} follow-ups due
          </p>
        </LiquidGlass>
      </div>

      {/* Cashflow Strip */}
      <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-sky-600" />
            <h2 className="text-sm font-bold text-slate-900">
              This Month Cashflow (Collections vs Paid Expenses)
            </h2>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              kpis.netCashflow >= 0
                ? "bg-emerald-100/80 text-emerald-800"
                : "bg-rose-100/80 text-rose-800"
            }`}
          >
            Net: {kpis.netCashflow >= 0 ? "+" : "-"}
            {formatInr(Math.abs(kpis.netCashflow))}
          </span>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div>
            <div className="mb-1 flex justify-between font-semibold text-slate-700">
              <span>Fee Collections</span>
              <span className="text-blue-700">{formatInr(kpis.monthlyCollections)}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/60">
              <div
                className="h-full rounded-full bg-gradient-to-r from-sky-500 to-blue-600"
                style={{ width: `${collPct}%` }}
              />
            </div>
          </div>
          <div>
            <div className="mb-1 flex justify-between font-semibold text-slate-700">
              <span>Paid Expenses ({formatInr(kpis.monthlyExpenses)} booked)</span>
              <span className="text-rose-700">{formatInr(kpis.monthlyPaidExpenses)}</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-white/60">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-rose-500"
                style={{ width: `${expPct}%` }}
              />
            </div>
          </div>
        </div>
      </LiquidGlass>

      {/* Action Queues */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Expiring / Expired */}
        <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              Renewals ({data.expiringSoon.length})
            </h2>
            <Link href="/gym/members" className="text-xs font-bold text-sky-700 hover:underline">
              All Members
            </Link>
          </div>

          {data.expiringSoon.length === 0 ? (
            <p className="text-xs text-slate-600">No expiring or expired plans right now.</p>
          ) : (
            <div className="space-y-2.5">
              {data.expiringSoon.map((item) => (
                <div
                  key={item.subscriptionId}
                  className="rounded-2xl border border-white/85 bg-white/55 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {item.memberName}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {item.planName} • {formatDateIndian(item.endDate)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        item.daysLeft < 0
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.daysLeft < 0
                        ? `${Math.abs(item.daysLeft)}d ago`
                        : item.daysLeft === 0
                          ? "Today"
                          : `${item.daysLeft}d left`}
                    </span>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    <a
                      href={item.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-bold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                    <Link
                      href={`/gym/members?status=${item.status}`}
                      className="glass-pill inline-flex min-h-[36px] items-center justify-center rounded-full px-3 text-[11px] font-bold text-slate-800"
                    >
                      Renew
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </LiquidGlass>

        {/* Inactive Alerts */}
        <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Activity className="h-4 w-4 text-rose-600" />
              Inactive ({data.inactiveMembers.length})
            </h2>
            <Link href="/gym/attendance" className="text-xs font-bold text-sky-700 hover:underline">
              Attendance
            </Link>
          </div>

          {data.inactiveMembers.length === 0 ? (
            <p className="text-xs text-slate-600">
              Every active member checked in within the last {data.settings.inactive_member_days} days.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.inactiveMembers.map((m) => (
                <div
                  key={m.memberId}
                  className="rounded-2xl border border-white/85 bg-white/55 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {m.memberName}
                      </p>
                      <p className="text-[11px] text-slate-600">
                        {m.lastVisitedOn
                          ? `Last seen ${formatDateIndian(m.lastVisitedOn)}`
                          : "No check-in yet"}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                      {m.daysAbsent ?? 0}d away
                    </span>
                  </div>
                  <a
                    href={m.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2.5 inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-bold text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> Send Check-in Nudge
                  </a>
                </div>
              ))}
            </div>
          )}
        </LiquidGlass>

        {/* Lead Follow-ups */}
        <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <UserPlus className="h-4 w-4 text-indigo-600" />
              Follow-ups ({data.pendingFollowUps.length})
            </h2>
            <Link href="/gym/enquiries" className="text-xs font-bold text-sky-700 hover:underline">
              Leads CRM
            </Link>
          </div>

          {data.pendingFollowUps.length === 0 ? (
            <p className="text-xs text-slate-600">All enquiry follow-ups are done!</p>
          ) : (
            <div className="space-y-2.5">
              {data.pendingFollowUps.map((f) => (
                <div
                  key={f.followUpId}
                  className="rounded-2xl border border-white/85 bg-white/55 p-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">{f.name}</p>
                      <p className="text-[11px] capitalize text-slate-600">
                        {f.method.replace("_", " ")} • Due {formatDateIndian(f.dueDate)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold capitalize text-indigo-700">
                      {f.status}
                    </span>
                  </div>
                  <div className="mt-2.5 flex gap-2">
                    {f.waUrl && (
                      <a
                        href={f.waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-bold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                      </a>
                    )}
                    <Link
                      href="/gym/enquiries"
                      className="glass-pill inline-flex min-h-[36px] items-center justify-center rounded-full px-3 text-[11px] font-bold text-slate-800"
                    >
                      Open
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </LiquidGlass>
      </div>
    </div>
  );
}
