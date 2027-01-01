"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CalendarClock,
  ClipboardPlus,
  ReceiptIndianRupee,
  ShieldCheck,
  Star,
  Users,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { formatClinicInr, getClinicOsLabels } from "@/lib/clinic-os/validation";
import { formatDateIndian } from "@/lib/templates/presets";

interface OverviewResponse {
  clinicName: string;
  specialty: "dental" | "vet";
  city: string;
  today: string;
  kpis: {
    totalPatients: number;
    activeDoctors: number;
    todayBooked: number;
    todayTotal: number;
    treatmentsCount: number;
    collectedTotal: number;
    pendingDues: number;
    insurancePending: number;
    openClaimsCount: number;
    avgProfessionalism: number;
    avgCommunication: number;
    avgCleanliness: number;
    reviewCount: number;
  };
  todayAppointments: Array<{
    id: string;
    patientName: string;
    petName: string | null;
    doctorName: string;
    start_time: string;
    end_time: string;
    room: string;
    procedure_type: string;
    status: string;
  }>;
}

function ClinicDashboardInner() {
  const niche = useSearchParams().get("niche");
  const qs = niche ? `?niche=${niche}` : "";
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setErr(null);
    fetch(`/api/clinic-os/overview${qs}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load clinic dashboard");
        setData(json as OverviewResponse);
      })
      .catch((e) => setErr(e instanceof Error ? e.message : "Error"))
      .finally(() => setLoading(false));
  }, [qs]);

  if (loading && !data) {
    return (
      <div className="space-y-4">
        <div className="glass-shimmer h-28 rounded-[30px]" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="glass-shimmer h-24 rounded-[28px]" />
          ))}
        </div>
      </div>
    );
  }

  if (err || !data) {
    return (
      <LiquidGlass radius={30} className="p-6 text-center text-sm font-semibold text-rose-700">
        {err ?? "Unable to load Clinic OS dashboard"}
      </LiquidGlass>
    );
  }

  const labels = getClinicOsLabels(data.specialty);
  const { kpis } = data;
  const isVet = data.specialty === "vet";

  return (
    <div className="space-y-5">
      <LiquidGlass radius={32} bezel={26} depth={44} zoom={1.09} fringe={0.18} blur={0.9} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">
              {data.clinicName} — {labels.title}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600">
              Appointments, {isVet ? "pet exam charts" : "FDI tooth chart"}, split insurance billing &amp; quality reviews • {formatDateIndian(data.today)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/clinic/appointments${qs}`}
              className="glass-pill inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-slate-800"
            >
              <CalendarClock className="h-4 w-4 text-sky-700" />
              Book Slot
            </Link>
            <Link
              href={`/clinic/patients${qs}`}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white shadow-md ${
                isVet
                  ? "bg-gradient-to-b from-emerald-500 to-teal-600"
                  : "bg-gradient-to-b from-sky-500 to-blue-600"
              }`}
            >
              <Users className="h-4 w-4" />
              Add {labels.patientLabel}
            </Link>
          </div>
        </div>
      </LiquidGlass>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <LiquidGlass interactive radius={28} className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <Users className="h-3.5 w-3.5 text-sky-600" /> {labels.patientsLabel}
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">{kpis.totalPatients}</p>
          <p className="text-[11px] text-slate-500">{kpis.activeDoctors} active doctors</p>
        </LiquidGlass>

        <LiquidGlass interactive radius={28} className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <CalendarClock className="h-3.5 w-3.5 text-teal-600" /> Today&apos;s Slots
          </p>
          <p className="mt-1 text-2xl font-bold text-teal-700">{kpis.todayTotal}</p>
          <p className="text-[11px] text-slate-500">{kpis.todayBooked} booked</p>
        </LiquidGlass>

        <LiquidGlass interactive radius={28} className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <ReceiptIndianRupee className="h-3.5 w-3.5 text-blue-600" /> Collected
          </p>
          <p className="mt-1 text-2xl font-bold text-blue-700">
            {formatClinicInr(kpis.collectedTotal)}
          </p>
          <p className="text-[11px] text-amber-700">
            {formatClinicInr(kpis.pendingDues)} due
          </p>
        </LiquidGlass>

        <LiquidGlass interactive radius={28} className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
            <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" /> Insurance Claims
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {formatClinicInr(kpis.insurancePending)}
          </p>
          <p className="text-[11px] text-slate-500">{kpis.openClaimsCount} open claims</p>
        </LiquidGlass>
      </div>

      {/* Two-Column Schedule + Quality Ratings */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <LiquidGlass radius={30} className="p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <CalendarClock className="h-4 w-4 text-sky-600" />
              Today&apos;s {labels.roomLabel} Schedule
            </h2>
            <Link
              href={`/clinic/appointments${qs}`}
              className="text-xs font-bold text-sky-700 hover:underline"
            >
              Manage All
            </Link>
          </div>
          {data.todayAppointments.length === 0 ? (
            <p className="text-xs text-slate-600">No appointments booked for today yet.</p>
          ) : (
            <div className="space-y-2.5">
              {data.todayAppointments.map((a) => (
                <div
                  key={a.id}
                  className="flex flex-col gap-2 rounded-2xl border border-white/85 bg-white/55 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {a.patientName}
                      {a.petName ? ` (${a.petName})` : ""}
                    </p>
                    <p className="text-xs text-slate-600">
                      {a.procedure_type} • {a.doctorName} • {a.room}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-white/80 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                      {a.start_time}–{a.end_time}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold capitalize ${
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
                </div>
              ))}
            </div>
          )}
        </LiquidGlass>

        <LiquidGlass radius={30} className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
              <Star className="h-4 w-4 text-amber-500" />
              Quality Breakdown
            </h2>
            <Link
              href={`/clinic/reviews${qs}`}
              className="text-xs font-bold text-sky-700 hover:underline"
            >
              View ({kpis.reviewCount})
            </Link>
          </div>
          {(
            [
              ["Professionalism", kpis.avgProfessionalism],
              ["Communication", kpis.avgCommunication],
              ["Cleanliness", kpis.avgCleanliness],
            ] as const
          ).map(([label, val]) => (
            <div key={label} className="space-y-1 text-xs">
              <div className="flex justify-between font-semibold text-slate-700">
                <span>{label}</span>
                <span className="text-amber-700">{val > 0 ? `${val.toFixed(1)} / 5` : "—"}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/65">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500"
                  style={{ width: `${Math.min(100, (val / 5) * 100)}%` }}
                />
              </div>
            </div>
          ))}
          <Link
            href={`/clinic/clinical${qs}`}
            className="glass-pill mt-2 inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full text-xs font-bold text-slate-800"
          >
            <ClipboardPlus className="h-4 w-4 text-sky-700" />
            {labels.recordHeading} ({kpis.treatmentsCount})
          </Link>
        </LiquidGlass>
      </div>
    </div>
  );
}

export default function ClinicDashboardPage() {
  return (
    <Suspense fallback={<div className="glass-shimmer h-64 rounded-[30px]" />}>
      <ClinicDashboardInner />
    </Suspense>
  );
}
