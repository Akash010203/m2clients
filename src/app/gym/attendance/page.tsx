"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  CalendarCheck,
  CheckCircle2,
  MessageCircle,
  Search,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { formatDateIndian } from "@/lib/templates/presets";

interface AttendanceData {
  today: string;
  inactiveDays: number;
  todayList: Array<{
    id: string;
    member_id: string;
    memberName: string;
    memberCode: string;
    phone: string;
    checked_in_at: string;
  }>;
  inactive: Array<{
    memberId: string;
    name: string;
    memberCode: string;
    phone: string;
    lastVisitedOn: string | null;
    daysAbsent: number;
    waUrl: string;
  }>;
  roster: Array<{
    id: string;
    name: string;
    memberCode: string;
    phone: string;
    checkedInToday: boolean;
  }>;
}

export default function GymAttendancePage() {
  const [data, setData] = useState<AttendanceData | null>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gym/attendance", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load attendance");
      setData(json as AttendanceData);
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const checkIn = async (payload: { memberId?: string; query?: string }) => {
    setBusyId(payload.memberId ?? "search");
    setMsg(null);
    try {
      const res = await fetch("/api/gym/attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Check-in failed");
      setMsg({
        type: "ok",
        text: json.alreadyCheckedIn
          ? `${json.memberName} is already checked in today.`
          : `Checked in ${json.memberName}!`,
      });
      if (payload.query) setQuery("");
      void load();
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Error" });
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    void checkIn({ query: query.trim() });
  };

  const formatTime = (iso: string) =>
    new Intl.DateTimeFormat("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    }).format(new Date(iso));

  const filteredRoster = (data?.roster ?? []).filter((m) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      m.phone.includes(q) ||
      m.memberCode.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
        <h1 className="text-xl font-bold text-slate-900">Member Attendance</h1>
        <p className="text-xs text-slate-600">
          Fast 1-tap check-in by phone, member code, or name • {data ? formatDateIndian(data.today) : "Today"}
        </p>

        <form onSubmit={handleQuickSubmit} className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter phone, GYM-0001, or name..."
              className="glass-input min-h-[46px] w-full rounded-full pl-10 pr-4 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={busyId === "search"}
            className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-6 text-sm font-bold text-white shadow-md disabled:opacity-60"
          >
            <CalendarCheck className="h-4 w-4" />
            {busyId === "search" ? "Checking in..." : "Check In"}
          </button>
        </form>
      </LiquidGlass>

      {msg && (
        <div
          className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
            msg.type === "ok"
              ? "border-emerald-300 bg-emerald-50/85 text-emerald-800"
              : "border-rose-300 bg-rose-50/85 text-rose-800"
          }`}
        >
          {msg.text}
        </div>
      )}

      {loading && !data ? (
        <div className="glass-shimmer h-56 rounded-[30px]" />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Active Roster */}
          <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
            <h2 className="mb-3 text-sm font-bold text-slate-900">
              Active Members ({filteredRoster.length})
            </h2>
            <div className="space-y-2">
              {filteredRoster.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-white/85 bg-white/55 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{m.name}</p>
                    <p className="text-[11px] text-slate-600">
                      {m.memberCode} • {m.phone}
                    </p>
                  </div>
                  {m.checkedInToday ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-3 py-1.5 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" /> In
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === m.id}
                      onClick={() => void checkIn({ memberId: m.id })}
                      className="glass-pill min-h-[36px] shrink-0 rounded-full px-3 text-xs font-bold text-sky-800"
                    >
                      {busyId === m.id ? "..." : "Check In"}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </LiquidGlass>

          {/* Today's Check-ins */}
          <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <CalendarCheck className="h-4 w-4 text-teal-600" />
              Today&apos;s Check-ins ({data?.todayList.length ?? 0})
            </h2>
            {!data?.todayList.length ? (
              <p className="text-xs text-slate-600">No check-ins recorded yet today.</p>
            ) : (
              <div className="space-y-2">
                {data.todayList.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/85 bg-white/55 p-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{row.memberName}</p>
                      <p className="text-[11px] text-slate-600">{row.memberCode}</p>
                    </div>
                    <span className="rounded-full bg-teal-100 px-2.5 py-1 text-[11px] font-bold text-teal-800">
                      {formatTime(row.checked_in_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>

          {/* Inactive Alerts */}
          <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
            <h2 className="mb-3 flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Activity className="h-4 w-4 text-rose-600" />
              Inactive {data?.inactiveDays ?? 7}+ Days ({data?.inactive.length ?? 0})
            </h2>
            {!data?.inactive.length ? (
              <p className="text-xs text-slate-600">Everyone is staying consistent!</p>
            ) : (
              <div className="space-y-2.5">
                {data.inactive.map((m) => (
                  <div
                    key={m.memberId}
                    className="rounded-2xl border border-white/85 bg-white/55 p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{m.name}</p>
                        <p className="text-[11px] text-slate-600">
                          {m.lastVisitedOn
                            ? `Last: ${formatDateIndian(m.lastVisitedOn)}`
                            : "Never checked in"}
                        </p>
                      </div>
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        {m.daysAbsent}d
                      </span>
                    </div>
                    <a
                      href={m.waUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-bold text-white"
                    >
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Nudge
                    </a>
                  </div>
                ))}
              </div>
            )}
          </LiquidGlass>
        </div>
      )}
    </div>
  );
}
