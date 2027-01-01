"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ClipboardPlus,
  Plus,
  Search,
  ShieldCheck,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { GymPortalModal } from "@/components/gym/GymPortalModal";
import { getClinicOsLabels } from "@/lib/clinic-os/validation";

interface EnrichedPatient {
  id: string;
  patient_code: string;
  name: string;
  phone: string;
  email: string | null;
  gender: string | null;
  dob: string | null;
  address: string | null;
  allergies: string | null;
  medical_history: string | null;
  insurance_company: string | null;
  insurance_policy_no: string | null;
  rep_name: string | null;
  rep_phone: string | null;
  rep_relation: string | null;
  pet_name: string | null;
  pet_species: string | null;
  pet_breed: string | null;
  pet_weight_kg: number | null;
  ageYears: number | null;
  isMinor: boolean;
  treatmentCount: number;
}

function ClinicPatientsInner() {
  const niche = useSearchParams().get("niche");
  const qs = niche ? `?niche=${niche}` : "";
  const [specialty, setSpecialty] = useState<"dental" | "vet">(
    niche === "vet" ? "vet" : "dental"
  );
  const [patients, setPatients] = useState<EnrichedPatient[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Form
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [allergies, setAllergies] = useState("");
  const [history, setHistory] = useState("");
  const [insCompany, setInsCompany] = useState("");
  const [insPolicy, setInsPolicy] = useState("");
  const [repName, setRepName] = useState("");
  const [repPhone, setRepPhone] = useState("");
  const [repRelation, setRepRelation] = useState("Mother");
  const [petName, setPetName] = useState("");
  const [petSpecies, setPetSpecies] = useState("Dog");
  const [petBreed, setPetBreed] = useState("");
  const [petWeight, setPetWeight] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (niche) params.set("niche", niche);
      if (query.trim()) params.set("q", query.trim());
      const res = await fetch(`/api/clinic-os/patients?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Load error");
      setSpecialty(json.specialty);
      setPatients(json.patients ?? []);
    } catch (e) {
      setMsg({ type: "err", text: e instanceof Error ? e.message : "Load error" });
    } finally {
      setLoading(false);
    }
  }, [niche, query]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 160);
    return () => clearTimeout(t);
  }, [load]);

  const labels = getClinicOsLabels(specialty);
  const isVet = specialty === "vet";

  const createPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/clinic-os/patients${qs}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          phone,
          dob: dob || null,
          allergies: allergies || null,
          medical_history: history || null,
          insurance_company: insCompany || null,
          insurance_policy_no: insPolicy || null,
          rep_name: repName || null,
          rep_phone: repPhone || null,
          rep_relation: repRelation || null,
          pet_name: petName || null,
          pet_species: isVet ? petSpecies : null,
          pet_breed: petBreed || null,
          pet_weight_kg: petWeight ? Number(petWeight) : null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Save failed");
      setOpen(false);
      setName("");
      setPhone("");
      setDob("");
      setAllergies("");
      setHistory("");
      setInsCompany("");
      setInsPolicy("");
      setRepName("");
      setRepPhone("");
      setPetName("");
      setPetBreed("");
      setPetWeight("");
      setMsg({
        type: "ok",
        text: `Added ${json.patient.name} (${json.patient.patient_code})`,
      });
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
            <h1 className="text-xl font-bold text-slate-900">{labels.patientsLabel}</h1>
            <p className="text-xs text-slate-600">
              {isVet
                ? "Owner profiles, pet species/breed/weight, allergies & pet insurance"
                : "Medical history, allergies, insurance policy & mandatory guardian info for minors (<15 yrs)"}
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
            <Plus className="h-4 w-4" /> Add {labels.patientLabel}
          </button>
        </div>

        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isVet ? "Search owner, pet name, phone, VET-0001..." : "Search patient, phone, or DEN-0001..."}
            className="glass-input min-h-[44px] w-full rounded-full pl-10 pr-4 text-sm"
          />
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

      {loading ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="glass-shimmer h-36 rounded-[28px]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {patients.map((p) => (
            <LiquidGlass key={p.id} interactive radius={28} className="flex flex-col justify-between gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">
                      {p.name}
                      {p.pet_name ? ` • ${p.pet_name}` : ""}
                    </h2>
                    <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {p.patient_code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    +91 {p.phone}
                    {p.ageYears !== null ? ` • ${p.ageYears} yrs` : ""}
                    {isVet && p.pet_species
                      ? ` • ${p.pet_species}${p.pet_breed ? ` (${p.pet_breed})` : ""}${p.pet_weight_kg ? ` • ${p.pet_weight_kg} kg` : ""}`
                      : ""}
                  </p>
                </div>
                {p.isMinor && (
                  <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                    Minor
                  </span>
                )}
              </div>

              <div className="space-y-1.5 rounded-2xl border border-white/80 bg-white/50 p-3 text-xs text-slate-700">
                {p.allergies && p.allergies !== "None" && (
                  <p className="inline-flex items-center gap-1 font-semibold text-rose-700">
                    <AlertTriangle className="h-3.5 w-3.5" /> Allergy: {p.allergies}
                  </p>
                )}
                {p.medical_history && <p>{p.medical_history}</p>}
                {p.rep_name && (
                  <p className="text-amber-800">
                    Guardian: <strong>{p.rep_name}</strong> ({p.rep_relation ?? "Parent"})
                    {p.rep_phone ? ` • ${p.rep_phone}` : ""}
                  </p>
                )}
                {p.insurance_company && (
                  <p className="inline-flex items-center gap-1 text-indigo-700">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {p.insurance_company} {p.insurance_policy_no ? `(#${p.insurance_policy_no})` : ""}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-slate-600">
                  {p.treatmentCount} clinical entries
                </span>
                <Link
                  href={`/clinic/clinical${qs}`}
                  className="glass-pill inline-flex min-h-[36px] items-center gap-1 rounded-full px-3 font-bold text-slate-800"
                >
                  <ClipboardPlus className="h-3.5 w-3.5 text-sky-700" />
                  {isVet ? "Add Exam Note" : "Tooth Chart / Note"}
                </Link>
              </div>
            </LiquidGlass>
          ))}
        </div>
      )}

      <GymPortalModal
        open={open}
        onClose={() => setOpen(false)}
        title={`Add ${labels.patientLabel}`}
        subtitle={
          isVet
            ? "Owner contact + pet medical details"
            : "Includes DCMS minor (<15 yrs) guardian & insurance fields"
        }
      >
        <form onSubmit={createPatient} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              {labels.patientLabel} Name *
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Mobile Number *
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

          {isVet ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-slate-700">
                Pet Name *
                <input
                  required
                  value={petName}
                  onChange={(e) => setPetName(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Species
                <select
                  value={petSpecies}
                  onChange={(e) => setPetSpecies(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                >
                  <option value="Dog">Dog</option>
                  <option value="Cat">Cat</option>
                  <option value="Bird">Bird</option>
                  <option value="Rabbit">Rabbit</option>
                  <option value="Other">Other</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Weight (kg)
                <input
                  type="number"
                  step="0.1"
                  value={petWeight}
                  onChange={(e) => setPetWeight(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-700">
                Date of Birth
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Guardian Name (required if &lt;15 yrs)
                <input
                  value={repName}
                  onChange={(e) => setRepName(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                  placeholder="Parent / Representative"
                />
              </label>
            </div>
          )}

          {!isVet && repName && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-700">
                Guardian Phone
                <input
                  value={repPhone}
                  onChange={(e) => setRepPhone(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                Relation
                <input
                  value={repRelation}
                  onChange={(e) => setRepRelation(e.target.value)}
                  className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                />
              </label>
            </div>
          )}

          {isVet && (
            <label className="block text-xs font-semibold text-slate-700">
              Breed
              <input
                value={petBreed}
                onChange={(e) => setPetBreed(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                placeholder="Labrador, Persian..."
              />
            </label>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-700">
              Allergies
              <input
                value={allergies}
                onChange={(e) => setAllergies(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                placeholder="e.g. Penicillin, Latex, None"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-700">
              Insurance Provider
              <input
                value={insCompany}
                onChange={(e) => setInsCompany(e.target.value)}
                className="glass-input mt-1 min-h-[44px] w-full rounded-2xl px-3 text-sm"
                placeholder="Star Health, HDFC Ergo..."
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-700">
            Medical History / Notes
            <textarea
              rows={2}
              value={history}
              onChange={(e) => setHistory(e.target.value)}
              className="glass-input mt-1 w-full rounded-2xl p-3 text-sm"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-sm font-bold text-white shadow-md"
          >
            {saving ? "Saving..." : `Save ${labels.patientLabel}`}
          </button>
        </form>
      </GymPortalModal>
    </div>
  );
}

export default function ClinicPatientsPage() {
  return (
    <Suspense fallback={<div className="glass-shimmer h-64 rounded-[30px]" />}>
      <ClinicPatientsInner />
    </Suspense>
  );
}
