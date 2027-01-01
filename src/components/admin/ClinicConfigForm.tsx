"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, RotateCcw, Save, Send } from "lucide-react";
import type { ClinicRow, Specialty, WhatsAppMode } from "@/lib/types";
import { slugifyBusinessName } from "@/lib/validation";
import { CloudinaryLogoUploader } from "@/components/admin/CloudinaryLogoUploader";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface ClinicConfigFormProps {
  mode: "create" | "edit";
  initialClinic?: ClinicRow;
  defaultSpecialty?: Specialty;
}

export function ClinicConfigForm({
  mode,
  initialClinic,
  defaultSpecialty = "dental",
}: ClinicConfigFormProps) {
  const router = useRouter();

  const [clerkOrgId, setClerkOrgId] = useState(
    initialClinic?.clerk_org_id ?? ""
  );
  const [name, setName] = useState(initialClinic?.name ?? "");
  const [slug, setSlug] = useState(initialClinic?.slug ?? "");
  const [specialty, setSpecialty] = useState<Specialty>(
    initialClinic?.specialty ?? defaultSpecialty
  );
  const [city, setCity] = useState(initialClinic?.city ?? "Bhopal");
  const [logoUrl, setLogoUrl] = useState(initialClinic?.logo_url ?? "");
  const [doctorName, setDoctorName] = useState(
    initialClinic?.doctor_name ?? ""
  );
  const [doctorWhatsapp, setDoctorWhatsapp] = useState(
    initialClinic?.doctor_whatsapp ?? ""
  );
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    initialClinic?.google_review_url ?? ""
  );
  const [timings, setTimings] = useState(
    initialClinic?.clinic_timings_text ?? ""
  );
  const [address, setAddress] = useState(
    initialClinic?.clinic_address_text ?? ""
  );
  const [whatsappMode, setWhatsappMode] = useState<WhatsAppMode>(
    initialClinic?.whatsapp_mode ?? "manual_link"
  );
  const [aiAutoReply, setAiAutoReply] = useState(
    initialClinic?.ai_auto_reply_enabled ?? false
  );
  const [phoneNumberId, setPhoneNumberId] = useState(
    initialClinic?.fast2sms_phone_number_id ?? ""
  );
  const [tplRecallId, setTplRecallId] = useState(
    initialClinic?.tpl_recall_id ?? ""
  );
  const [tplFeedbackId, setTplFeedbackId] = useState(
    initialClinic?.tpl_feedback_id ?? ""
  );
  const [tplConsentId, setTplConsentId] = useState(
    initialClinic?.tpl_consent_id ?? ""
  );
  const [tplDoctorAlertId, setTplDoctorAlertId] = useState(
    initialClinic?.tpl_doctor_alert_id ?? ""
  );
  const [tplWeeklyDigestId, setTplWeeklyDigestId] = useState(
    initialClinic?.tpl_weekly_digest_id ?? ""
  );
  const [monthlyMsgCap, setMonthlyMsgCap] = useState(
    String(initialClinic?.monthly_msg_cap ?? 1500)
  );
  const [messagingEnabled, setMessagingEnabled] = useState(
    initialClinic ? initialClinic.messaging_enabled !== false : true
  );
  const [managementEnabled, setManagementEnabled] = useState(
    initialClinic
      ? Boolean(initialClinic.management_enabled)
      : defaultSpecialty === "dental" ||
          defaultSpecialty === "vet" ||
          defaultSpecialty === "gym" ||
          defaultSpecialty === "cafe"
  );
  const [cashierEnabled, setCashierEnabled] = useState(
    initialClinic
      ? Boolean(initialClinic.cashier_enabled)
      : defaultSpecialty === "cafe"
  );
  const [isActive, setIsActive] = useState(initialClinic?.is_active ?? true);

  const hasManagementModule =
    specialty === "dental" ||
    specialty === "vet" ||
    specialty === "gym" ||
    specialty === "cafe";

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const currentSnapshot = {
    name,
    slug,
    specialty,
    city,
    logoUrl,
    doctorName,
    doctorWhatsapp,
    googleReviewUrl,
    timings,
    address,
    whatsappMode,
    aiAutoReply,
    phoneNumberId,
    tplRecallId,
    tplFeedbackId,
    tplConsentId,
    tplDoctorAlertId,
    tplWeeklyDigestId,
    monthlyMsgCap,
    messagingEnabled,
    managementEnabled,
    cashierEnabled,
    isActive,
  };

  type ConfigSnapshot = typeof currentSnapshot;

  const [savedSnapshot, setSavedSnapshot] = useState<ConfigSnapshot>(() => ({
    name,
    slug,
    specialty,
    city,
    logoUrl,
    doctorName,
    doctorWhatsapp,
    googleReviewUrl,
    timings,
    address,
    whatsappMode,
    aiAutoReply,
    phoneNumberId,
    tplRecallId,
    tplFeedbackId,
    tplConsentId,
    tplDoctorAlertId,
    tplWeeklyDigestId,
    monthlyMsgCap,
    messagingEnabled,
    managementEnabled,
    cashierEnabled,
    isActive,
  }));
  const [previousSnapshot, setPreviousSnapshot] =
    useState<ConfigSnapshot | null>(null);

  const isDirty =
    mode === "edit" &&
    JSON.stringify(currentSnapshot) !== JSON.stringify(savedSnapshot);

  function applySnapshot(snap: ConfigSnapshot) {
    setName(snap.name);
    setSlug(snap.slug);
    setSpecialty(snap.specialty);
    setCity(snap.city);
    setLogoUrl(snap.logoUrl);
    setDoctorName(snap.doctorName);
    setDoctorWhatsapp(snap.doctorWhatsapp);
    setGoogleReviewUrl(snap.googleReviewUrl);
    setTimings(snap.timings);
    setAddress(snap.address);
    setWhatsappMode(snap.whatsappMode);
    setAiAutoReply(snap.aiAutoReply);
    setPhoneNumberId(snap.phoneNumberId);
    setTplRecallId(snap.tplRecallId);
    setTplFeedbackId(snap.tplFeedbackId);
    setTplConsentId(snap.tplConsentId);
    setTplDoctorAlertId(snap.tplDoctorAlertId);
    setTplWeeklyDigestId(snap.tplWeeklyDigestId);
    setMonthlyMsgCap(snap.monthlyMsgCap);
    setMessagingEnabled(snap.messagingEnabled);
    setManagementEnabled(snap.managementEnabled);
    setCashierEnabled(snap.cashierEnabled);
    setIsActive(snap.isActive);
  }

  function handleUndoUnsaved() {
    applySnapshot(savedSnapshot);
    setError(null);
    setSavedMsg("Reverted unsaved changes.");
  }

  function buildPayloadFromSnapshot(snap: ConfigSnapshot) {
    const snapHasMgmt =
      snap.specialty === "dental" ||
      snap.specialty === "vet" ||
      snap.specialty === "gym" ||
      snap.specialty === "cafe";
    return {
      ...(mode === "create" ? { clerk_org_id: clerkOrgId.trim() } : {}),
      ...(snap.specialty === "cafe"
        ? { slug: snap.slug.trim().toLowerCase() || null }
        : mode === "create"
          ? { slug: null }
          : {}),
      name: snap.name.trim(),
      specialty: snap.specialty,
      city: snap.city.trim(),
      logo_url: snap.logoUrl.trim() || null,
      doctor_name: snap.doctorName.trim(),
      doctor_whatsapp: snap.doctorWhatsapp.trim(),
      google_review_url: snap.googleReviewUrl.trim() || null,
      clinic_timings_text: snap.timings.trim() || null,
      clinic_address_text: snap.address.trim() || null,
      whatsapp_mode: snap.whatsappMode,
      ai_auto_reply_enabled: snap.aiAutoReply,
      fast2sms_phone_number_id: snap.phoneNumberId.trim() || null,
      tpl_recall_id: snap.tplRecallId.trim() || null,
      tpl_feedback_id: snap.tplFeedbackId.trim() || null,
      tpl_consent_id: snap.tplConsentId.trim() || null,
      tpl_doctor_alert_id: snap.tplDoctorAlertId.trim() || null,
      tpl_weekly_digest_id: snap.tplWeeklyDigestId.trim() || null,
      monthly_msg_cap: Number(snap.monthlyMsgCap) || 1500,
      messaging_enabled: snap.messagingEnabled,
      management_enabled: snapHasMgmt ? snap.managementEnabled : false,
      cashier_enabled: snap.specialty === "cafe" ? snap.cashierEnabled : false,
      is_active: snap.isActive,
    };
  }

  async function persistSnapshot(
    snap: ConfigSnapshot,
    options?: { isUndoLastSave?: boolean }
  ) {
    setSaving(true);
    setError(null);
    setSavedMsg(null);
    const payload = buildPayloadFromSnapshot(snap);

    try {
      const endpoint =
        mode === "create"
          ? "/api/admin/clinics"
          : `/api/admin/clinics/${initialClinic?.id}`;
      const res = await fetch(endpoint, {
        method: mode === "create" ? "POST" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const fieldErrors = data.details?.fieldErrors as
          | Record<string, string[] | undefined>
          | undefined;
        const firstFieldErr = fieldErrors
          ? Object.values(fieldErrors).flat().find(Boolean)
          : null;
        setError(firstFieldErr || data.error || "Failed to save business.");
        return;
      }

      if (mode === "create" && data.clinic?.id) {
        router.push(`/admin/clinics/${data.clinic.id}`);
        router.refresh();
      } else {
        if (options?.isUndoLastSave) {
          applySnapshot(snap);
          setSavedSnapshot(snap);
          setPreviousSnapshot(null);
          setSavedMsg("Last save undone — previous configuration restored.");
        } else {
          setPreviousSnapshot(savedSnapshot);
          setSavedSnapshot(snap);
          setSavedMsg("Clinic configuration saved.");
        }
        router.refresh();
      }
    } catch {
      setError("Network error saving clinic.");
    } finally {
      setSaving(false);
    }
  }

  // Live Fast2SMS Test State
  const [testPhone, setTestPhone] = useState(
    initialClinic?.doctor_whatsapp ?? ""
  );
  const [testTemplateField, setTestTemplateField] = useState<
    | "tpl_recall_id"
    | "tpl_feedback_id"
    | "tpl_consent_id"
    | "tpl_doctor_alert_id"
    | "tpl_weekly_digest_id"
  >("tpl_recall_id");
  const [testingWa, setTestingWa] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await persistSnapshot(currentSnapshot);
  }

  async function handleUndoLastSave() {
    if (!previousSnapshot) return;
    await persistSnapshot(previousSnapshot, { isUndoLastSave: true });
  }

  async function handleTestWhatsApp() {
    if (!initialClinic?.id) return;
    setTestingWa(true);
    setTestResult(null);
    try {
      const res = await fetch(
        `/api/admin/clinics/${initialClinic.id}/test-whatsapp`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            toPhone: testPhone,
            templateField: testTemplateField,
          }),
        }
      );
      const data = await res.json();
      setTestResult(JSON.stringify(data, null, 2));
    } catch {
      setTestResult("Network error running Fast2SMS test.");
    } finally {
      setTestingWa(false);
    }
  }

  const inputCls =
    "glass-input min-h-[42px] w-full rounded-2xl px-3.5 text-sm text-slate-900";

  return (
    <div className="space-y-6">
      <LiquidGlass
        radius={34}
        bezel={30}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="p-5 sm:p-6"
      >
        <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {error}
          </div>
        )}
        {savedMsg && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              {savedMsg}
            </span>
            {previousSnapshot && !isDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleUndoLastSave()}
                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-emerald-300 bg-white px-3 text-xs font-bold text-emerald-800 shadow-sm transition hover:bg-emerald-100 disabled:opacity-60"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Undo Last Save
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Clerk Organization ID (org_...)
            </label>
            <input
              type="text"
              required
              disabled={mode === "edit"}
              value={clerkOrgId}
              onChange={(e) => setClerkOrgId(e.target.value)}
              placeholder="org_2abc123..."
              className={`${inputCls} disabled:bg-slate-100`}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Clinic Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="SmileCare Dental Bhopal"
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Specialty / Business Niche
            </label>
            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value as Specialty)}
              className={inputCls}
            >
              <option value="dental">Dental Clinic</option>
              <option value="vet">Pet / Veterinary Clinic</option>
              <option value="physio">Physiotherapy Center</option>
              <option value="gym">Gym / Fitness</option>
              <option value="salon">Salon / Studio</option>
              <option value="cafe">Cafe / Restaurant (QR Reviews Only)</option>
            </select>
          </div>

          {specialty === "cafe" && (
            <div>
              <label className="mb-1 flex items-center justify-between text-xs font-semibold text-slate-700">
                <span>
                  Public Table QR Slug (/r/[slug]){" "}
                  <span className="text-red-600">*</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSlug(slugifyBusinessName(name))}
                  className="font-bold text-sky-700 hover:underline"
                >
                  Auto-generate
                </button>
              </label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value.toLowerCase())}
                placeholder="e.g., brew-house-bhopal"
                className={`${inputCls} font-mono`}
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              City
            </label>
            <input
              type="text"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {specialty === "cafe" ? "Owner / Manager Name" : "Doctor Name"}
            </label>
            <input
              type="text"
              required
              value={doctorName}
              onChange={(e) => setDoctorName(e.target.value)}
              placeholder={
                specialty === "cafe"
                  ? "e.g., Kabir Malhotra"
                  : "Dr. Ananya Verma"
              }
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              {specialty === "cafe" ? (
                <>
                  Owner / Manager WhatsApp (10 digits — alerts &amp; digest){" "}
                  <span className="text-red-600">*</span>
                </>
              ) : (
                "Doctor WhatsApp (10 digits — alerts & weekly digest)"
              )}
            </label>
            <input
              type="tel"
              required
              value={doctorWhatsapp}
              onChange={(e) => setDoctorWhatsapp(e.target.value)}
              placeholder="9826012345"
              className={inputCls}
            />
          </div>
        </div>

        {/* Logo uploader + URL */}
        <div className="space-y-2 rounded-2xl border border-white/85 bg-white/40 p-4 backdrop-blur-sm">
          <p className="text-xs font-bold text-slate-700">Clinic Logo</p>
          <CloudinaryLogoUploader
            clinicId={initialClinic?.id}
            currentUrl={logoUrl}
            onUploaded={setLogoUrl}
          />
          <input
            type="url"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            placeholder="https://res.cloudinary.com/..."
            className={inputCls}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Google Review Direct URL (https://g.page/r/.../review){" "}
              {specialty === "cafe" && <span className="text-red-600">*</span>}
            </label>
            <input
              type="url"
              required={specialty === "cafe"}
              value={googleReviewUrl}
              onChange={(e) => setGoogleReviewUrl(e.target.value)}
              placeholder="https://g.page/r/your-business/review"
              className={inputCls}
            />
            {specialty === "cafe" && (
              <p className="mt-1 text-[11px] font-medium text-amber-800">
                Compulsory for cafes: Owner WhatsApp, Google Review URL, and QR
                Slug are all required so table QR routing and 1–3★ alerts work.
              </p>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Clinic Timings (used by Groq FAQ replies)
            </label>
            <input
              type="text"
              value={timings}
              onChange={(e) => setTimings(e.target.value)}
              placeholder="Mon-Sat 10 AM - 8 PM, Sun Closed"
              className={inputCls}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Clinic Address
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="E-4 Arera Colony, Bhopal"
              className={inputCls}
            />
          </div>
        </div>

        {/* Independent Module Switches: Messaging Only / Management Only / Both */}
        <div className="space-y-3 rounded-2xl border border-sky-200/90 bg-sky-50/55 p-4 backdrop-blur-sm">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Enabled Modules (Turn ON / OFF Manually)
              </h2>
              <p className="text-[11px] text-slate-600">
                Sell Messaging Only, Management System Only, or Both together per business.
              </p>
            </div>
            {hasManagementModule && (
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMessagingEnabled(true);
                    setManagementEnabled(false);
                  }}
                  className={`min-h-[32px] rounded-full px-3 text-[11px] font-bold transition ${
                    messagingEnabled && !managementEnabled
                      ? "bg-slate-900 text-white"
                      : "glass-pill text-slate-700"
                  }`}
                >
                  Messaging Only
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessagingEnabled(false);
                    setManagementEnabled(true);
                  }}
                  className={`min-h-[32px] rounded-full px-3 text-[11px] font-bold transition ${
                    !messagingEnabled && managementEnabled
                      ? "bg-slate-900 text-white"
                      : "glass-pill text-slate-700"
                  }`}
                >
                  Management Only
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMessagingEnabled(true);
                    setManagementEnabled(true);
                  }}
                  className={`min-h-[32px] rounded-full px-3 text-[11px] font-bold transition ${
                    messagingEnabled && managementEnabled
                      ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-sm"
                      : "glass-pill text-slate-700"
                  }`}
                >
                  Both Active
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/90 bg-white/75 p-3">
              <input
                type="checkbox"
                checked={messagingEnabled}
                onChange={(e) => setMessagingEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600"
              />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  {specialty === "cafe"
                    ? "Cafe Table QR Reviews (/r/[slug] & /cafe)"
                    : "Messaging & Reviews OS (/desk, /due, /history)"}
                </p>
                <p className="text-[11px] text-slate-600">
                  {specialty === "cafe"
                    ? "Static table QR, A5 standee PNGs, Google routing & 1–3★ manager alerts."
                    : "Recalls, 2-hr Google review router, zero-OTP consents & Fast2SMS / wa.me reminders."}
                </p>
              </div>
            </label>

            {hasManagementModule ? (
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/90 bg-white/75 p-3">
                <input
                  type="checkbox"
                  checked={managementEnabled}
                  onChange={(e) => setManagementEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600"
                />
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    {specialty === "gym"
                      ? "Gym Management OS (/gym)"
                      : specialty === "cafe"
                        ? "2. Cafe POS & Kitchen (/cafe/pos)"
                        : specialty === "vet"
                          ? "Vet Clinic Management OS (/clinic)"
                          : "Dental Clinic Management OS (/clinic)"}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {specialty === "gym"
                      ? "Members, plans, attendance, leads CRM, billing, expenses & staff."
                      : specialty === "cafe"
                        ? "Menu, tables, dine-in/takeaway POS, KDS kitchen display & loyalty points."
                        : "Patients/pets, appointments, tooth/exam chart, split insurance billing & staff."}
                  </p>
                </div>
              </label>
            ) : (
              <div className="rounded-2xl border border-white/70 bg-white/40 p-3 text-[11px] text-slate-500">
                <p className="font-bold text-slate-700">Management System OS</p>
                <p className="mt-0.5">
                  Separate full management OS is currently available for Dental, Vet, Gym, and Cafe accounts.
                </p>
              </div>
            )}

            {specialty === "cafe" && (
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/90 bg-white/75 p-3 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={cashierEnabled}
                  onChange={(e) => setCashierEnabled(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    3. Cashier System, Cash Drawer &amp; Receipts (/cafe/cashier)
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Open/close shifts (Z-Report), cash-in/cash-out, change calculator, split UPI/Cash/Card payments, refunds &amp; thermal GST receipts.
                  </p>
                </div>
              </label>
            )}
          </div>

          {!messagingEnabled && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
              Messaging &amp; Reviews is turned OFF — automated WhatsApp crons and /desk recalls are paused for this business.
            </p>
          )}
        </div>

        {/* Fast2SMS & AI Configuration */}
        <div
          className={`space-y-4 border-t border-white/75 pt-5 transition ${
            messagingEnabled ? "" : "opacity-55"
          }`}
        >
          <h2 className="text-sm font-bold text-slate-900">
            WhatsApp (Fast2SMS) &amp; Quota Configuration
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                WhatsApp Mode
              </label>
              <select
                value={whatsappMode}
                onChange={(e) =>
                  setWhatsappMode(e.target.value as WhatsAppMode)
                }
                className={inputCls}
              >
                <option value="manual_link">₹0 Manual wa.me Mode</option>
                <option value="fast2sms">Automated Fast2SMS WABA</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Monthly Msg Cap
              </label>
              <input
                type="number"
                min={50}
                max={50000}
                value={monthlyMsgCap}
                onChange={(e) => setMonthlyMsgCap(e.target.value)}
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Fast2SMS Phone Number ID
              </label>
              <input
                type="text"
                value={phoneNumberId}
                onChange={(e) => setPhoneNumberId(e.target.value)}
                placeholder="e.g., 123456789012345"
                className={inputCls}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Recall Template ID
              </label>
              <input
                type="text"
                value={tplRecallId}
                onChange={(e) => setTplRecallId(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Feedback Template ID
              </label>
              <input
                type="text"
                value={tplFeedbackId}
                onChange={(e) => setTplFeedbackId(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Consent Template ID
              </label>
              <input
                type="text"
                value={tplConsentId}
                onChange={(e) => setTplConsentId(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Doctor Alert Template ID
              </label>
              <input
                type="text"
                value={tplDoctorAlertId}
                onChange={(e) => setTplDoctorAlertId(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Weekly Digest Template ID
              </label>
              <input
                type="text"
                value={tplWeeklyDigestId}
                onChange={(e) => setTplWeeklyDigestId(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={aiAutoReply}
                onChange={(e) => setAiAutoReply(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              Enable Groq 24-hr Hinglish Auto-Reply
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-700"
              />
              Clinic Active
            </label>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition active:scale-[0.97] disabled:opacity-60 sm:w-auto"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {mode === "create" ? "Create Clinic" : "Save Changes"}
          </button>

          {mode === "edit" && (
            <button
              type="button"
              disabled={saving || (!isDirty && !previousSnapshot)}
              onClick={() => {
                if (isDirty) handleUndoUnsaved();
                else if (previousSnapshot) void handleUndoLastSave();
              }}
              className="glass-pill inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-bold text-slate-800 disabled:opacity-45 sm:w-auto"
            >
              <RotateCcw className="h-4 w-4 text-sky-700" />
              {isDirty
                ? "Undo Changes"
                : previousSnapshot
                  ? "Undo Last Save"
                  : "Undo"}
            </button>
          )}
        </div>
        </form>
      </LiquidGlass>

      {/* Sticky floating Save & Undo bar when any setting has unsaved edits */}
      {mounted &&
        isDirty &&
        createPortal(
          <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-2 pointer-events-none">
            <div
              className="pointer-events-auto mx-auto flex max-w-3xl flex-col gap-2 rounded-[26px] border border-white/95 px-4 py-3 shadow-2xl sm:flex-row sm:items-center sm:justify-between"
              style={{
                background: "rgba(255, 255, 255, 0.9)",
                backdropFilter: "blur(22px) saturate(1.85)",
                WebkitBackdropFilter: "blur(22px) saturate(1.85)",
                boxShadow:
                  "inset 1.5px 1.5px 1px rgba(255,255,255,0.98), 0 18px 46px rgba(15,23,42,0.2)",
              }}
            >
              <span className="text-xs font-bold text-slate-800">
                You have unsaved configuration changes
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleUndoUnsaved}
                  className="glass-pill inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-bold text-slate-800 sm:flex-none"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-sky-700" />
                  Undo
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void persistSnapshot(currentSnapshot)}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-5 text-xs font-bold text-white shadow-md shadow-blue-500/25 disabled:opacity-60 sm:flex-none"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Save Changes
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Live Fast2SMS Test Utility (Edit mode only) */}
      {mode === "edit" && initialClinic && (
        <LiquidGlass
          radius={32}
          bezel={26}
          depth={44}
          zoom={1.09}
          fringe={0.18}
          blur={0.9}
          className="space-y-3 p-5 sm:p-6"
        >
          <h2 className="text-sm font-bold text-slate-900">
            Live Fast2SMS Onboarding Verification
          </h2>
          <p className="text-xs text-slate-600">
            Save your Phone Number ID and Recall Template ID above first, then
            send a live test message to verify Fast2SMS delivery.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={testTemplateField}
              onChange={(e) =>
                setTestTemplateField(
                  e.target.value as typeof testTemplateField
                )
              }
              className={inputCls}
            >
              <option value="tpl_recall_id">Recall Template</option>
              <option value="tpl_feedback_id">Feedback Template</option>
              <option value="tpl_consent_id">Consent Template</option>
              <option value="tpl_doctor_alert_id">Doctor Alert Template</option>
              <option value="tpl_weekly_digest_id">Weekly Digest Template</option>
            </select>
            <input
              type="tel"
              value={testPhone}
              onChange={(e) => setTestPhone(e.target.value)}
              placeholder="10-digit test mobile"
              className={inputCls}
            />
            <button
              type="button"
              disabled={testingWa}
              onClick={() => void handleTestWhatsApp()}
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-full bg-slate-900/90 px-5 text-xs font-bold text-white shadow-md transition hover:scale-[1.03] active:scale-[0.97] disabled:opacity-60"
            >
              {testingWa ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Send Live Test
            </button>
          </div>
          {testResult && (
            <pre className="overflow-x-auto rounded-2xl bg-slate-900/90 p-3 text-xs text-emerald-300 backdrop-blur-md">
              {testResult}
            </pre>
          )}
        </LiquidGlass>
      )}
    </div>
  );
}
