"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  MessageCircle,
  Plus,
  XCircle,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import { formatClinicInr, getClinicOsLabels } from "@/lib/clinic-os/validation";
import { formatDateIndian, todayIstIso } from "@/lib/templates/presets";

interface ApptResponse {
  specialty: "dental" | "vet";
  appointments: Array<{
    id: string;
    patientName: string;
    petName: string | null;
    patientCode: string;
    doctorName: string;
    appointment_date: string;
    start_time: string;
    end_time: string;
    room: string;
    procedure_type: string;
    status: "booked" | "completed" | "cancelled" | "no_show";
    penalty_fee: number;
    notes: string | null;
    waUrl: string | null;
  }>;
  patients: Array<{ id: string; name: string; patient_code: string; pet_name: string | null }>;
  doctors: Array<{ id: string; name: string; role: string; default_room: string | null }>;
  procedures: Array<{ id: string; code: string; name: string; default_fee: number }>;
}

const TABS = ["all", "booked", "completed", "cancelled", "no_show"] as const;

function ClinicAppointmentsInner() {
  const niche = useSearchParams().get("niche");
  const qs = niche ? `?niche=${niche}` : "";
  const [data, setData] = useState<ApptResponse | null>(null);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState(() => todayIstIso());
  const [startTime, setStartTime] = useState("11:00");
  const [endTime, setEndTime] = useState("11:30");
  const [room, setRoom] = useState("Chair 1");
  const [procType, setProcType] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (niche) p.set("niche", niche);
      if (filter !== "all") p.set("status", filter);
      const res = await fetch(`/api/clinic-os/appointments?${p.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load");
      setData(json as ApptResponse);
      setPatientId((prev) => prev || json.patients?.[0]?.id || "");
      setDoctorId((prev) => prev || json.doctors?.[0]?.id || "");
      setProcType((prev) => prev || json.procedures?.[0]?.name || "");
      if (json.specialty === "vet") setRoom("Exam Room 1");
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  }, [niche, filter]);

  useEffect(() => {
    void load();
  }, [load]);

  const labels = getClinicOsLabels(data?.specialty ?? (niche === "vet" ? "vet" : "dental"));
  const isVet = (data?.specialty ?? niche) === "vet";

  const book = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/clinic-os/appointments${qs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patient_id: patientId,
          doctor_id: doctorId || null,
          appointment_date: date,
          start_time: startTime,
          end_time: endTime,
          room,
          procedure_type: procType,
          notes: notes || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to book");
      setOpen(false);
      setNotes("");
      setMsg({ type: "ok", text: "Appointment booked!" });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (
    id: string,
    status: "completed" | "cancelled" | "no_show",
    penaltyFee?: number
  ) => {
    const res = await fetch(`/api/clinic-os/appointments${qs}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, penalty_fee: penaltyFee }),
    });
    if (res.ok) {
      setMsg({ type: "ok", text: `Updated status to ${status.replace("_", " ")}` });
      void load();
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Appointments &amp; {labels.roomLabel}s
            </h1>
            <p className="text-xs text-slate-600">
              Schedule doctors, assign {labels.roomLabel.toLowerCase()}s, track no-shows &amp; late cancel penalties
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold text-white shadow-md ${
              isVet
                ? "bg-gradient-to-b from-emerald-500 to-teal-600"
                : "bg-gradient-to-b from-sky-500 to-blue-600"
            }`}
          >
            <Plus className="h-4 w-4" /> Book Appointment
          </button>
        </div>

        <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-0.5">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              className={
                filter === t
                  ? "min-h-[38px] shrink-0 rounded-full bg-slate-900 px-3.5 text-xs font-bold capitalize text-white"
                  : "glass-pill min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-bold capitalize text-slate-800"
              }
            >
              {t.replace("_", " ")}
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
        <div className="glass-shimmer h-48 rounded-[28px]" />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(data?.appointments ?? []).map((a) => (
            <LiquidGlass key={a.id} interactive radius={28} className="flex flex-col justify-between gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-base font-bold text-slate-900">
                    {a.patientName}
                    {a.petName ? ` (${a.petName})` : ""}
                  </p>
                  <p className="text-xs text-slate-600">
                    {a.procedure_type} • {a.doctorName}
                  </p>
                  <p className="text-[11px] font-medium text-slate-500">
                    {formatDateIndian(a.appointment_date)} • {a.start_time}–{a.end_time} • {a.room}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
                    a.status === "completed"
                      ? "bg-emerald-100 text-emerald-800"
                      : a.status === "cancelled" || a.status === "no_show"
                        ? "bg-rose-100 text-rose-700"
                        : "bg-sky-100 text-sky-800"
                  }`}
                >
                  {a.status.replace("_", " ")}
                </span>
              </div>

              {a.notes && (
                <p className="rounded-xl bg-white/50 px-3 py-1.5 text-xs text-slate-700">
                  {a.notes}
                </p>
              )}

              {a.penalty_fee > 0 && (
                <p className="text-[11px] font-bold text-rose-700">
                  Penalty applied: {formatClinicInr(a.penalty_fee)}
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {a.status === "booked" && (
                  <>
                    <button
                      type="button"
                      onClick={() => void setStatus(a.id, "completed")}
                      className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-bold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Complete
                    </button>
                    <button
                      type="button"
                      onClick={() => void setStatus(a.id, "no_show", 250)}
                      className="glass-pill inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-[11px] font-bold text-rose-700"
                    >
                      No Show (₹250)
                    </button>
                    <button
                      type="button"
                      onClick={() => void setStatus(a.id, "cancelled")}
                      className="glass-pill inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 text-[11px] font-bold text-slate-700"
                    >
                      <XCircle className="h-3.5 w-3.5" /> Cancel
                    </button>
                  </>
                )}
                {a.waUrl && (
                  <a
                    href={a.waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center justify-center gap-1 rounded-full bg-emerald-600 px-3 text-[11px] font-bold text-white"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WA
                  </a>
                )}
              </div>
            </LiquidGlass>
          ))}
        </div>
      )}

      <GymPortalModal open={open} onClose={() => setOpen(false)} title="Book Appointment">
        <form onSubmit={book} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            {labels.patientLabel} *
            <select
              required
              value={patientId}
              onChange={(e) => setPatientId(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              {(data?.patients ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.pet_name ? ` (${p.pet_name})` : ""} — {p.patient_code}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              {labels.doctorLabel}
              <select
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                {(data?.doctors ?? []).map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              {labels.roomLabel}
              <select
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                {labels.defaultRooms.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Procedure *
            <select
              required
              value={procType}
              onChange={(e) => setProcType(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            >
              {(data?.procedures ?? []).map((p) => (
                <option key={p.id} value={p.name}>
                  {p.code} — {p.name} ({formatClinicInr(p.default_fee)})
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block text-xs font-semibold text-slate-700">
              Date
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Start
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              End
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Notes
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            {saving ? "Booking..." : "Confirm Booking"}
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}

export default function ClinicAppointmentsPage() {
  return (
    <Suspense fallback={<div className="glass-shimmer h-64 rounded-[30px]" />}>
      <ClinicAppointmentsInner />
    </Suspense>
  );
}
