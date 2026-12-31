"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Plus, XCircle } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { GymStaffAttendanceRow } from "@/lib/gym/types";
import { formatInr } from "@/lib/gym/validation";
import { formatDateIndian, todayIstIso } from "@/lib/templates/presets";

interface StaffResponse {
  today: string;
  totalPayroll: number;
  staff: Array<{
    id: string;
    name: string;
    phone: string;
    role: string;
    shift: string | null;
    monthly_salary: number;
    is_active: boolean;
    todayAttendance: GymStaffAttendanceRow | null;
  }>;
  leaves: Array<{
    id: string;
    staff_id: string;
    staffName: string;
    staffRole: string;
    leave_type: string;
    start_date: string;
    end_date: string;
    reason: string | null;
    status: "pending" | "approved" | "rejected";
  }>;
}

export default function GymStaffPage() {
  const [data, setData] = useState<StaffResponse | null>(null);
  const [tab, setTab] = useState<"roster" | "attendance" | "leaves">("roster");
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [leaveOpen, setLeaveOpen] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<"trainer" | "manager" | "receptionist" | "cleaner">("trainer");
  const [shift, setShift] = useState("Morning 6 AM - 12 PM");
  const [salary, setSalary] = useState("15000");

  const [leaveStaffId, setLeaveStaffId] = useState("");
  const [leaveType, setLeaveType] = useState<"casual" | "sick" | "paid" | "unpaid">("casual");
  const [leaveStart, setLeaveStart] = useState(() => todayIstIso());
  const [leaveEnd, setLeaveEnd] = useState(() => todayIstIso());
  const [leaveReason, setLeaveReason] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/gym/staff", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load staff");
      setData(json as StaffResponse);
      setLeaveStaffId((prev) => prev || json.staff?.[0]?.id || "");
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const act = async (body: Record<string, unknown>, okText: string) => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/gym/staff", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Action failed");
      setMsg({ type: "ok", text: okText });
      void load();
      return true;
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Error" });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const addStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/gym/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          role,
          shift,
          monthly_salary: Number(salary) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to add staff");
      setAddOpen(false);
      setName("");
      setPhone("");
      setMsg({ type: "ok", text: `Added ${json.staff.name}` });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Staff, Trainers &amp; Leaves</h1>
            <p className="text-xs text-slate-600">
              Active monthly payroll: <strong>{formatInr(data?.totalPayroll ?? 0)}</strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setLeaveOpen(true)}
              className="glass-pill inline-flex min-h-[42px] items-center gap-1 rounded-full px-4 text-xs font-bold text-slate-800"
            >
              + Request Leave
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex min-h-[42px] items-center gap-1 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md"
            >
              <Plus className="h-3.5 w-3.5" /> Add Staff
            </button>
          </div>
        </div>

        <div className="mt-4 flex gap-1.5 overflow-x-auto">
          {(["roster", "attendance", "leaves"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={
                tab === t
                  ? "min-h-[38px] rounded-full bg-slate-900 px-4 text-xs font-bold capitalize text-white"
                  : "glass-pill min-h-[38px] rounded-full px-4 text-xs font-bold capitalize text-slate-800"
              }
            >
              {t}
            </button>
          ))}
        </div>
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
        <div className="glass-shimmer h-40 rounded-[28px]" />
      ) : tab === "roster" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(data?.staff ?? []).map((s) => (
            <LiquidGlass key={s.id} interactive radius={28} className="flex flex-col gap-2 p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-base font-bold text-slate-900">{s.name}</p>
                  <p className="text-xs capitalize text-slate-600">
                    {s.role} • +91 {s.phone}
                  </p>
                </div>
                <span className="rounded-full bg-white/75 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                  {formatInr(s.monthly_salary)}/mo
                </span>
              </div>
              <p className="text-xs text-slate-600">{s.shift || "Flexible shift"}</p>
            </LiquidGlass>
          ))}
        </div>
      ) : tab === "attendance" ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(data?.staff ?? []).map((s) => {
            const att = s.todayAttendance;
            return (
              <LiquidGlass key={s.id} radius={28} className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-base font-bold text-slate-900">{s.name}</p>
                  <p className="text-xs capitalize text-slate-600">
                    {s.role} •{" "}
                    {att
                      ? att.checked_out_at
                        ? "Checked out"
                        : `In (${att.status})`
                      : "Not marked today"}
                  </p>
                </div>
                <div className="flex gap-2">
                  {!att ? (
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          { action: "check_in", staffId: s.id, status: "present" },
                          `${s.name} checked in`
                        )
                      }
                      className="inline-flex min-h-[38px] items-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-3.5 text-xs font-bold text-white"
                    >
                      Check In
                    </button>
                  ) : !att.checked_out_at ? (
                    <button
                      type="button"
                      onClick={() =>
                        void act({ action: "check_out", staffId: s.id }, `${s.name} checked out`)
                      }
                      className="glass-pill min-h-[38px] rounded-full px-3.5 text-xs font-bold text-slate-800"
                    >
                      Check Out
                    </button>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
                      Done
                    </span>
                  )}
                </div>
              </LiquidGlass>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(data?.leaves ?? []).length === 0 ? (
            <LiquidGlass radius={28} className="p-8 text-center md:col-span-2">
              <p className="text-sm font-semibold text-slate-700">No leave requests yet.</p>
            </LiquidGlass>
          ) : (
            (data?.leaves ?? []).map((l) => (
              <LiquidGlass key={l.id} radius={28} className="flex flex-col gap-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold text-slate-900">{l.staffName}</p>
                    <p className="text-xs capitalize text-slate-600">
                      {l.leave_type} • {formatDateIndian(l.start_date)} → {formatDateIndian(l.end_date)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold capitalize ${
                      l.status === "approved"
                        ? "bg-emerald-100 text-emerald-800"
                        : l.status === "rejected"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {l.status}
                  </span>
                </div>
                {l.reason && <p className="text-xs text-slate-600">{l.reason}</p>}
                {l.status === "pending" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          { action: "decide_leave", leaveId: l.id, status: "approved" },
                          "Leave approved"
                        )
                      }
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-full bg-emerald-600 text-xs font-bold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void act(
                          { action: "decide_leave", leaveId: l.id, status: "rejected" },
                          "Leave rejected"
                        )
                      }
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-full bg-rose-600 text-xs font-bold text-white"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  </div>
                )}
              </LiquidGlass>
            ))
          )}
        </div>
      )}

      <GymPortalModal open={addOpen} onClose={() => setAddOpen(false)} title="Add Staff / Trainer">
        <form onSubmit={addStaff} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Full Name *
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Phone *
              <input
                required
                type="tel"
                inputMode="numeric"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              Role
              <select
                value={role}
                onChange={(e) =>
                  setRole(e.target.value as "trainer" | "manager" | "receptionist" | "cleaner")
                }
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                <option value="trainer">Trainer</option>
                <option value="manager">Manager</option>
                <option value="receptionist">Receptionist</option>
                <option value="cleaner">Support Staff</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Salary (₹/mo)
              <input
                type="number"
                min="0"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Shift
            <input
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            Save Staff Member
          </button>
        </form>
      </GymPortalModal>

      <GymPortalModal open={leaveOpen} onClose={() => setLeaveOpen(false)} title="Request Staff Leave">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const ok = await act(
              {
                action: "add_leave",
                staffId: leaveStaffId,
                leave_type: leaveType,
                start_date: leaveStart,
                end_date: leaveEnd,
                reason: leaveReason || null,
              },
              "Leave request added"
            );
            if (ok) {
              setLeaveOpen(false);
              setLeaveReason("");
            }
          }}
          className="space-y-3"
        >
          <label className="block text-xs font-semibold text-slate-700">
            Staff Member *
            <select
              required
              value={leaveStaffId}
              onChange={(e) => setLeaveStaffId(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              {(data?.staff ?? []).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.role})
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Leave Type
            <select
              value={leaveType}
              onChange={(e) =>
                setLeaveType(e.target.value as "casual" | "sick" | "paid" | "unpaid")
              }
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              <option value="casual">Casual</option>
              <option value="sick">Sick</option>
              <option value="paid">Paid</option>
              <option value="unpaid">Unpaid</option>
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-700">
              From
              <input
                type="date"
                value={leaveStart}
                onChange={(e) => setLeaveStart(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              To
              <input
                type="date"
                value={leaveEnd}
                onChange={(e) => setLeaveEnd(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Reason
            <input
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            Submit Leave Request
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}
