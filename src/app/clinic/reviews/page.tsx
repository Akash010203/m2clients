"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus, Star } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import type { DcReviewRow } from "@/lib/clinic-os/types";
import { formatDateIndian } from "@/lib/templates/presets";

interface ReviewsResponse {
  specialty: "dental" | "vet";
  averages: { professionalism: number; communication: number; cleanliness: number };
  reviews: DcReviewRow[];
}

function ClinicReviewsInner() {
  const niche = useSearchParams().get("niche");
  const qs = niche ? `?niche=${niche}` : "";
  const [data, setData] = useState<ReviewsResponse | null>(null);
  const [open, setOpen] = useState(false);

  const [doctorName, setDoctorName] = useState("");
  const [patientName, setPatientName] = useState("");
  const [procName, setProcName] = useState("");
  const [prof, setProf] = useState("5");
  const [comm, setComm] = useState("5");
  const [clean, setClean] = useState("5");
  const [comment, setComment] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/clinic-os/reviews${qs}`, { cache: "no-store" });
    const json = await res.json();
    if (res.ok) setData(json as ReviewsResponse);
  }, [qs]);

  useEffect(() => {
    void load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/clinic-os/reviews${qs}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        doctor_name: doctorName,
        patient_name: patientName || null,
        procedure_name: procName || null,
        professionalism: Number(prof),
        communication: Number(comm),
        cleanliness: Number(clean),
        comment: comment || null,
      }),
    });
    if (res.ok) {
      setOpen(false);
      setDoctorName("");
      setPatientName("");
      setProcName("");
      setComment("");
      void load();
    }
  };

  const isVet = (data?.specialty ?? niche) === "vet";

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Quality Reviews (DCMS 3-Metric)</h1>
            <p className="text-xs text-slate-600">
              Tracks Professionalism, Communication &amp; Cleanliness alongside your automated 5★ Google Review router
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
            <Plus className="h-4 w-4" /> Log Review
          </button>
        </div>
      </LiquidGlass>

      {data && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              ["Professionalism", data.averages.professionalism],
              ["Communication", data.averages.communication],
              ["Cleanliness", data.averages.cleanliness],
            ] as const
          ).map(([label, score]) => (
            <LiquidGlass key={label} radius={26} className="p-4">
              <p className="text-xs font-semibold text-slate-600">{label}</p>
              <p className="mt-1 inline-flex items-center gap-1 text-2xl font-bold text-amber-600">
                <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
                {score > 0 ? score.toFixed(1) : "—"}
              </p>
            </LiquidGlass>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {(data?.reviews ?? []).map((r) => (
          <LiquidGlass key={r.id} radius={28} className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-slate-900">{r.doctor_name}</p>
                <p className="text-xs text-slate-600">
                  {r.patient_name || "Anonymous"} {r.procedure_name ? `• ${r.procedure_name}` : ""}
                </p>
              </div>
              <span className="text-[11px] text-slate-500">{formatDateIndian(r.reviewed_on)}</span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-900">
                Prof {r.professionalism}/5
              </span>
              <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-sky-900">
                Comm {r.communication}/5
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-900">
                Clean {r.cleanliness}/5
              </span>
            </div>
            {r.comment && (
              <p className="rounded-2xl bg-white/55 px-3 py-2 text-xs text-slate-800">
                “{r.comment}”
              </p>
            )}
          </LiquidGlass>
        ))}
      </div>

      <GymPortalModal open={open} onClose={() => setOpen(false)} title="Log Clinic Quality Review">
        <form onSubmit={add} className="space-y-3">
          <label className="block text-xs font-semibold text-slate-700">
            Doctor Name *
            <input
              required
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Patient / Owner (optional)
              <input
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Procedure (optional)
              <input
                value={procName}
                onChange={(e) => setProcName(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {[
              ["Professionalism", prof, setProf] as const,
              ["Communication", comm, setComm] as const,
              ["Cleanliness", clean, setClean] as const,
            ].map(([label, val, setter]) => (
              <label key={label} className="block text-xs font-semibold text-slate-700">
                {label}
                <select
                  value={val}
                  onChange={(e) => setter(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>{n} ★</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Comment
            <textarea
              rows={2}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              className="glass-input mt-1 w-full rounded-2xl p-3 text-sm"
            />
          </label>
          <button
            type="submit"
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            Save Review
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}

export default function ClinicReviewsPage() {
  return (
    <Suspense fallback={<div className="glass-shimmer h-64 rounded-[30px]" />}>
      <ClinicReviewsInner />
    </Suspense>
  );
}
