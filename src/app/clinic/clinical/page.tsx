"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, Plus } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import { getClinicOsLabels } from "@/lib/clinic-os/validation";
import { formatDateIndian } from "@/lib/templates/presets";

const UPPER_TEETH = [
  "18","17","16","15","14","13","12","11",
  "21","22","23","24","25","26","27","28",
];
const LOWER_TEETH = [
  "48","47","46","45","44","43","42","41",
  "31","32","33","34","35","36","37","38",
];
const VET_AREAS = ["Left Scruff", "Right Scruff", "Left Ear", "Right Ear", "Teeth / Oral", "Hind Leg", "Skin / Coat", "Abdomen"];

interface ClinicalResponse {
  specialty: "dental" | "vet";
  treatments: Array<{
    id: string;
    patientName: string;
    petName: string | null;
    allergies: string | null;
    doctorName: string;
    treatment_type: string;
    tooth_or_area: string | null;
    symptoms: string | null;
    medication: string | null;
    comments: string | null;
    treated_on: string;
  }>;
  patients: Array<{ id: string; name: string; patient_code: string; pet_name: string | null; allergies: string | null }>;
  doctors: Array<{ id: string; name: string }>;
  procedures: Array<{ id: string; name: string }>;
}

function ClinicClinicalInner() {
  const niche = useSearchParams().get("niche");
  const qs = niche ? `?niche=${niche}` : "";
  const [data, setData] = useState<ClinicalResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [selectedTooth, setSelectedTooth] = useState("36");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [patientId, setPatientId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [treatmentType, setTreatmentType] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [medication, setMedication] = useState("");
  const [comments, setComments] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/clinic-os/treatments${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Load error");
      setData(json as ClinicalResponse);
      setPatientId((p) => p || json.patients?.[0]?.id || "");
      setDoctorId((d) => d || json.doctors?.[0]?.id || "");
      setTreatmentType((t) => t || json.procedures?.[0]?.name || "");
      if (json.specialty === "vet") setSelectedTooth("Left Scruff");
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  }, [qs]);

  useEffect(() => {
    void load();
  }, [load]);

  const specialty = data?.specialty ?? (niche === "vet" ? "vet" : "dental");
  const isVet = specialty === "vet";
  const labels = getClinicOsLabels(specialty);
  const treatedTeeth = new Set(
    (data?.treatments ?? [])
      .map((t) => (t.tooth_or_area ?? "").replace(/\D/g, ""))
      .filter(Boolean)
  );

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/clinic-os/treatments${qs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patient_id: patientId,
          doctor_id: doctorId || null,
          treatment_type: treatmentType,
          tooth_or_area: selectedTooth || null,
          symptoms: symptoms || null,
          medication: medication || null,
          comments: comments || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Save failed");
      setOpen(false);
      setSymptoms("");
      setMedication("");
      setComments("");
      setMsg({ type: "ok", text: "Clinical record saved!" });
      void load();
    } catch (err) {
      setMsg({ type: "err", text: err instanceof Error ? err.message : "Error" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <LiquidGlass radius={30} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{labels.recordHeading}</h1>
            <p className="text-xs text-slate-600">
              {isVet
                ? "Internal clinical exam notes, vaccine sites & prescriptions (staff only — zero patient OTP)"
                : "Interactive FDI tooth chart (11–48), diagnoses, medication & progress notes (staff only)"}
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
            <Plus className="h-4 w-4" /> Add Clinical Entry
          </button>
        </div>
      </LiquidGlass>

      {/* Interactive FDI Tooth Chart (Dental) or Body Area Quick Picker (Vet) */}
      <LiquidGlass radius={30} className="p-5">
        <h2 className="mb-3 text-sm font-bold text-slate-900">
          {isVet ? "Quick Exam / Vaccine Area Selector" : "Interactive Adult FDI Tooth Chart (Tap any tooth)"}
        </h2>
        {isVet ? (
          <div className="flex flex-wrap gap-2">
            {VET_AREAS.map((area) => (
              <button
                key={area}
                type="button"
                onClick={() => {
                  setSelectedTooth(area);
                  setOpen(true);
                }}
                className={
                  selectedTooth === area
                    ? "min-h-[40px] rounded-full bg-gradient-to-b from-emerald-500 to-teal-600 px-3.5 text-xs font-bold text-white"
                    : "glass-pill min-h-[40px] rounded-full px-3.5 text-xs font-bold text-slate-800"
                }
              >
                {area}
              </button>
            ))}
          </div>
        ) : (
          <div className="no-scrollbar space-y-2 overflow-x-auto pb-1">
            {[
              { label: "Upper Jaw (18–28)", teeth: UPPER_TEETH },
              { label: "Lower Jaw (48–38)", teeth: LOWER_TEETH },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <p className="text-[10px] font-semibold text-slate-500">{row.label}</p>
                <div className="flex min-w-max gap-1.5">
                  {row.teeth.map((t) => {
                    const isTreated = treatedTeeth.has(t);
                    const isSelected = selectedTooth === t;
                    return (
                      <button
                        key={t}
                        type="button"
                        onClick={() => {
                          setSelectedTooth(t);
                          setOpen(true);
                        }}
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border text-xs font-bold transition ${
                          isSelected
                            ? "border-sky-600 bg-sky-600 text-white shadow"
                            : isTreated
                              ? "border-amber-300 bg-amber-100 text-amber-900"
                              : "border-white/90 bg-white/75 text-slate-800 hover:bg-sky-50"
                        }`}
                      >
                        {t}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <p className="pt-1 text-[11px] text-slate-500">
              Amber = previously treated • Tap any tooth number to log a treatment note.
            </p>
          </div>
        )}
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
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {(data?.treatments ?? []).map((t) => (
            <LiquidGlass key={t.id} radius={28} className="space-y-2 p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-bold text-slate-900">
                    {t.patientName}
                    {t.petName ? ` (${t.petName})` : ""}
                  </p>
                  <p className="text-xs font-semibold text-sky-800">{t.treatment_type}</p>
                </div>
                {t.tooth_or_area && (
                  <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                    {isVet ? t.tooth_or_area : `Tooth #${t.tooth_or_area}`}
                  </span>
                )}
              </div>
              {t.allergies && t.allergies !== "None" && (
                <p className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                  <AlertTriangle className="h-3 w-3" /> Allergy: {t.allergies}
                </p>
              )}
              <div className="space-y-1 rounded-2xl border border-white/80 bg-white/50 p-3 text-xs text-slate-700">
                {t.symptoms && <p><strong>Symptoms:</strong> {t.symptoms}</p>}
                {t.medication && <p><strong>Medication:</strong> {t.medication}</p>}
                {t.comments && <p><strong>Notes:</strong> {t.comments}</p>}
              </div>
              <p className="text-[11px] text-slate-500">
                {t.doctorName} • {formatDateIndian(t.treated_on)}
              </p>
            </LiquidGlass>
          ))}
        </div>
      )}

      <GymPortalModal open={open} onClose={() => setOpen(false)} title="Log Treatment / Clinical Note">
        <form onSubmit={save} className="space-y-3">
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
              Treatment Type *
              <select
                required
                value={treatmentType}
                onChange={(e) => setTreatmentType(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              >
                {(data?.procedures ?? []).map((p) => (
                  <option key={p.id} value={p.name}>{p.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              {labels.chartLabel}
              <input
                value={selectedTooth}
                onChange={(e) => setSelectedTooth(e.target.value)}
                placeholder={labels.chartPlaceholder}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
          </div>
          <label className="block text-xs font-semibold text-slate-700">
            Symptoms / Findings
            <input
              value={symptoms}
              onChange={(e) => setSymptoms(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Medication / Vaccine Given
            <input
              value={medication}
              onChange={(e) => setMedication(e.target.value)}
              className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Doctor Progress Comments
            <textarea
              rows={2}
              value={comments}
              onChange={(e) => setComments(e.target.value)}
              className="glass-input mt-1 w-full rounded-2xl p-3 text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            {saving ? "Saving..." : "Save Clinical Entry"}
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}

export default function ClinicClinicalPage() {
  return (
    <Suspense fallback={<div className="glass-shimmer h-64 rounded-[30px]" />}>
      <ClinicClinicalInner />
    </Suspense>
  );
}
