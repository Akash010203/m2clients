"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Loader2,
  MessageCircle,
  Phone,
  Sparkles,
  User,
} from "lucide-react";
import type { Language, Specialty, WhatsAppMode } from "@/lib/types";
import {
  TREATMENT_PRESETS,
  addDaysIso,
  todayIstIso,
} from "@/lib/templates/presets";
import { getNicheLabels } from "@/lib/templates/niche-labels";
import { CounterQrModal } from "@/components/reception/CounterQrModal";
import { SheetAutoSenderModal } from "@/components/reception/SheetAutoSenderModal";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface QuickAddFormProps {
  specialty: Specialty;
  whatsappMode: WhatsAppMode;
}

export function QuickAddForm({ specialty, whatsappMode }: QuickAddFormProps) {
  const labels = getNicheLabels(specialty);
  const presets = TREATMENT_PRESETS[specialty];
  const defaultPreset = presets[0] ?? {
    tag: "CUSTOM",
    label: "Experience",
    defaultDays: null,
    defaultConsentRequired: false,
  };

  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [petName, setPetName] = useState("");
  const [language, setLanguage] = useState<Language>("en");
  const [treatmentTag, setTreatmentTag] = useState(defaultPreset.tag);
  const [customLabel, setCustomLabel] = useState("");
  const [nextDueDate, setNextDueDate] = useState(() =>
    defaultPreset.defaultDays
      ? addDaysIso(todayIstIso(), defaultPreset.defaultDays)
      : ""
  );
  const [sendFeedback, setSendFeedback] = useState(true);
  const [consentRequired, setConsentRequired] = useState(
    defaultPreset.defaultConsentRequired
  );

  const [lookupState, setLookupState] = useState<
    "idle" | "loading" | "found" | "opted_out"
  >("idle");
  const [submitting, setSubmitting] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successToast, setSuccessToast] = useState<{
    message: string;
    manualFeedbackWaUrl: string | null;
  } | null>(null);

  const [qrModal, setQrModal] = useState<{
    open: boolean;
    patientName: string;
    treatmentLabel: string;
    consentUrl: string;
    manualConsentWaUrl: string | null;
  }>({
    open: false,
    patientName: "",
    treatmentLabel: "",
    consentUrl: "",
    manualConsentWaUrl: null,
  });

  // Auto-lookup existing patient when 10 digits are entered
  useEffect(() => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length !== 10 || !/^[6-9]\d{9}$/.test(digits)) {
      setLookupState("idle");
      return;
    }

    let cancelled = false;
    setLookupState("loading");

    fetch(`/api/patients/lookup?phone=${encodeURIComponent(digits)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        if (data.found && data.patient) {
          setName(data.patient.name ?? "");
          if (specialty === "vet" && data.patient.pet_name) {
            setPetName(data.patient.pet_name);
          }
          if (data.patient.language === "hi" || data.patient.language === "en") {
            setLanguage(data.patient.language);
          }
          setLookupState(data.patient.whatsapp_opt_out ? "opted_out" : "found");
        } else {
          setLookupState("idle");
        }
      })
      .catch(() => {
        if (!cancelled) setLookupState("idle");
      });

    return () => {
      cancelled = true;
    };
  }, [phone, specialty]);

  function handlePresetChange(newTag: string) {
    setTreatmentTag(newTag);
    const preset = presets.find((p) => p.tag === newTag);
    if (preset) {
      setNextDueDate(
        preset.defaultDays ? addDaysIso(todayIstIso(), preset.defaultDays) : ""
      );
      setConsentRequired(preset.defaultConsentRequired);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessToast(null);

    const preset = presets.find((p) => p.tag === treatmentTag);
    const finalLabel =
      treatmentTag === "CUSTOM"
        ? customLabel.trim() || "Custom Follow-up"
        : preset?.label ?? treatmentTag;

    setSubmitting(true);
    try {
      const res = await fetch("/api/visits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone,
          name,
          petName: specialty === "vet" ? petName : null,
          language,
          treatmentTag,
          treatmentLabel: finalLabel,
          nextDueDate: nextDueDate || null,
          sendFeedback,
          consentRequired,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Could not save visit. Please check inputs.");
        return;
      }

      setSuccessToast({
        message: `Saved ${name} (${finalLabel})`,
        manualFeedbackWaUrl:
          whatsappMode === "manual_link" ? data.manualFeedbackWaUrl : null,
      });

      if (consentRequired && data.consentUrl) {
        setQrModal({
          open: true,
          patientName: name,
          treatmentLabel: finalLabel,
          consentUrl: data.consentUrl,
          manualConsentWaUrl: data.manualConsentWaUrl ?? null,
        });
      }

      // Reset cleanly for next patient (<10s turnaround)
      setPhone("");
      setName("");
      setPetName("");
      setCustomLabel("");
      setLookupState("idle");
      setTreatmentTag(defaultPreset.tag);
      setNextDueDate(
        defaultPreset.defaultDays
          ? addDaysIso(todayIstIso(), defaultPreset.defaultDays)
          : ""
      );
      setConsentRequired(defaultPreset.defaultConsentRequired);
      setSendFeedback(true);
    } catch {
      setError("Network error while saving visit.");
    } finally {
      setSubmitting(false);
    }
  }

  // Cafes operate strictly as review-only QR venues with zero recall entry clutter
  if (labels.reviewOnly) {
    return (
      <LiquidGlass
        radius={34}
        bezel={30}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="space-y-3 p-6 text-center"
      >
        <span className="glass-pill inline-flex rounded-full px-3 py-1 text-xs font-bold text-sky-900">
          {labels.specialtyDisplayName} • Review-Only Mode
        </span>
        <h1 className="text-lg font-bold text-slate-900">
          Zero-Entry Static QR Reviews Active
        </h1>
        <p className="text-sm text-slate-700">
          No patient recalls or staff data entry needed. Print your table/counter
          QR standee from Founder Admin so guests can rate in 5 seconds.
        </p>
      </LiquidGlass>
    );
  }

  return (
    <>
      <LiquidGlass
        radius={34}
        bezel={30}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="p-5 sm:p-6"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              Quick Patient Entry
            </h1>
            <p className="text-xs text-slate-600">
              4 fields • auto-schedules recalls &amp; 2-hr review link
            </p>
          </div>
          <span className="glass-pill rounded-full px-3 py-1 text-xs font-bold capitalize text-sky-900">
            {specialty}
          </span>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-300/80 bg-red-50/85 px-3.5 py-2.5 text-sm font-medium text-red-700 backdrop-blur-md">
            {error}
          </div>
        )}

        {successToast && (
          <div className="flex flex-col gap-2 rounded-2xl border border-emerald-300/80 bg-emerald-50/85 px-3.5 py-3 text-sm text-emerald-900 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successToast.message}</span>
            </div>
            {successToast.manualFeedbackWaUrl && (
              <a
                href={successToast.manualFeedbackWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:scale-[1.03] hover:bg-emerald-700"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Send Feedback WA
              </a>
            )}
          </div>
        )}

        {/* Field 1: 10-digit Phone */}
        <div>
          <label
            htmlFor="patient-phone"
            className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700"
          >
            <span>Mobile Number (10 digits)</span>
            {lookupState === "loading" && (
              <span className="inline-flex items-center gap-1 text-teal-700">
                <Loader2 className="h-3 w-3 animate-spin" /> Checking...
              </span>
            )}
            {lookupState === "found" && (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <Sparkles className="h-3 w-3" /> Returning patient prefilled
              </span>
            )}
            {lookupState === "opted_out" && (
              <span className="text-amber-700">
                Opted out of WhatsApp (STOP)
              </span>
            )}
          </label>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="patient-phone"
              type="tel"
              inputMode="numeric"
              autoComplete="off"
              required
              maxLength={14}
              placeholder="98260 12345"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="glass-input min-h-[48px] w-full rounded-2xl pl-10 pr-4 text-base font-medium text-slate-900 placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Field 2: Patient Name (+ Pet Name for Vet) */}
        <div
          className={
            specialty === "vet" ? "grid grid-cols-1 gap-3 sm:grid-cols-2" : ""
          }
        >
          <div>
            <label
              htmlFor="patient-name"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              {labels.personLabel}
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="patient-name"
                type="text"
                required
                placeholder={labels.personPlaceholder}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="glass-input min-h-[48px] w-full rounded-2xl pl-10 pr-4 text-base text-slate-900 placeholder:text-slate-400"
              />
            </div>
          </div>

          {specialty === "vet" && (
            <div>
              <label
                htmlFor="pet-name"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Pet Name
              </label>
              <input
                id="pet-name"
                type="text"
                placeholder="e.g., Bruno"
                value={petName}
                onChange={(e) => setPetName(e.target.value)}
                className="glass-input min-h-[48px] w-full rounded-2xl px-3.5 text-base text-slate-900 placeholder:text-slate-400"
              />
            </div>
          )}
        </div>

        {/* Field 3: Treatment Preset + Auto-computed Next Due Date */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="treatment-preset"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              {labels.itemLabel}
            </label>
            <select
              id="treatment-preset"
              value={treatmentTag}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="glass-input min-h-[48px] w-full rounded-2xl px-3.5 text-sm font-medium text-slate-900"
            >
              {presets.map((p) => (
                <option key={p.tag} value={p.tag}>
                  {p.label} {p.defaultDays ? `(+${p.defaultDays}d)` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="next-due-date"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Next Due Date
            </label>
            <input
              id="next-due-date"
              type="date"
              value={nextDueDate}
              onChange={(e) => setNextDueDate(e.target.value)}
              className="glass-input min-h-[48px] w-full rounded-2xl px-3.5 text-sm font-medium text-slate-900"
            />
          </div>
        </div>

        {treatmentTag === "CUSTOM" && (
          <div>
            <label
              htmlFor="custom-label"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              {labels.customItemLabel}
            </label>
            <input
              id="custom-label"
              type="text"
              required
              placeholder={labels.customItemPlaceholder}
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              className="glass-input min-h-[46px] w-full rounded-2xl px-3.5 text-sm text-slate-900"
            />
          </div>
        )}

        {/* Field 4: Language Toggle */}
        <div>
          <span className="mb-1 block text-xs font-semibold text-slate-700">
            Patient Language
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { value: "hi", label: "हिंदी / Hinglish" },
                { value: "en", label: "English" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setLanguage(opt.value)}
                className={`min-h-[44px] rounded-full text-sm font-bold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.03] active:scale-[0.97] ${
                  language === opt.value
                    ? "border border-sky-400/70 bg-white/80 text-blue-700 shadow-[inset_1.5px_1.5px_1px_rgba(255,255,255,0.98),0_6px_16px_rgba(56,189,248,0.2)]"
                    : "glass-pill text-slate-700"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 2 Checkboxes */}
        <div className="space-y-2.5 rounded-2xl border border-white/85 bg-white/40 p-3.5 shadow-[inset_1px_1px_1px_rgba(255,255,255,0.9)] backdrop-blur-md">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={sendFeedback}
              onChange={(e) => setSendFeedback(e.target.checked)}
              className="h-5 w-5 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-sky-500"
            />
            <span>Send 2-hr smart 5★ feedback link</span>
          </label>

          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={consentRequired}
              onChange={(e) => setConsentRequired(e.target.checked)}
              className="h-5 w-5 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-sky-500"
            />
            <span>{labels.consentCheckboxLabel}</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-5 text-base font-bold text-white shadow-lg shadow-blue-500/25 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.02] hover:brightness-105 active:scale-[0.97] disabled:opacity-60"
        >
          {submitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              Saving...
            </>
          ) : (
            "Save Visit & Schedule Recall"
          )}
        </button>

        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="glass-pill flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-bold text-slate-800"
        >
          Bulk Auto-Send from Excel / CSV / PDF Sheet →
        </button>
        </form>
      </LiquidGlass>

      <SheetAutoSenderModal open={sheetOpen} onClose={() => setSheetOpen(false)} />
      <CounterQrModal
        open={qrModal.open}
        onClose={() => setQrModal((prev) => ({ ...prev, open: false }))}
        patientName={qrModal.patientName}
        treatmentLabel={qrModal.treatmentLabel}
        consentUrl={qrModal.consentUrl}
        manualConsentWaUrl={qrModal.manualConsentWaUrl}
      />
    </>
  );
}
