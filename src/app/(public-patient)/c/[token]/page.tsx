"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import { CheckCircle2, Download, Loader2, ShieldCheck } from "lucide-react";
import type { Language, Specialty } from "@/lib/types";
import { DPDP_CONSENT_NOTICE } from "@/lib/templates/presets";
import { getNicheLabels } from "@/lib/templates/niche-labels";
import { SignaturePad } from "@/components/patient/SignaturePad";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface ConsentPageData {
  clinicName: string;
  clinicCity: string;
  clinicLogoUrl: string | null;
  specialty?: Specialty;
  patientFirstName: string;
  language: Language;
  procedureName: string;
  alreadySigned: boolean;
  receiptUrl: string | null;
}

export default function PublicConsentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [data, setData] = useState<ConsentPageData | null>(null);
  const [lang, setLang] = useState<Language>("en");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // HARD DPDP RULE: Checkboxes MUST start unticked — NEVER pre-ticked
  const [agreedTreatment, setAgreedTreatment] = useState(false);
  const [agreedPhotos, setAgreedPhotos] = useState(false);
  const [signatureDataUrl, setSignatureDataUrl] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    fetch(`/api/public/consent/${token}`)
      .then(async (res) => {
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const json = (await res.json()) as ConsentPageData;
        setData(json);
        setLang(json.language === "hi" ? "hi" : "en");
        if (json.alreadySigned) {
          setDone(true);
          setReceiptUrl(json.receiptUrl);
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!agreedTreatment || !signatureDataUrl) return;

    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/consent/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agreedTreatment: true,
          agreedPhotos,
          signatureDataUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to record consent.");
        return;
      }
      setReceiptUrl(json.receiptUrl ?? null);
      setDone(true);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-teal-700">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <LiquidGlass radius={30} className="p-8 text-center">
        <h1 className="text-lg font-bold text-slate-900">
          Consent Link Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please ask the clinic reception desk for a fresh QR code or link.
        </p>
      </LiquidGlass>
    );
  }

  const copy = DPDP_CONSENT_NOTICE[lang];
  const nicheLabels = getNicheLabels(data.specialty ?? "dental");
  const consentHeading =
    lang === "hi" ? nicheLabels.consentTitleHi : nicheLabels.consentTitleEn;

  return (
    <LiquidGlass
      radius={34}
      bezel={30}
      depth={46}
      zoom={1.09}
      fringe={0.18}
      blur={0.9}
      className="p-5 sm:p-6"
    >
      {/* Header + Bilingual Toggle */}
      <div className="flex items-start justify-between gap-3 border-b border-white/75 pb-4">
        <div className="flex items-center gap-3">
          {data.clinicLogoUrl ? (
            <Image
              src={data.clinicLogoUrl}
              alt={data.clinicName}
              width={44}
              height={44}
              unoptimized={
                !data.clinicLogoUrl.startsWith("https://res.cloudinary.com/")
              }
              className="h-11 w-11 rounded-xl border border-white/80 object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-sm font-bold text-white shadow-sm">
              {data.clinicName.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-base font-bold text-slate-900">
              {data.clinicName}
            </h1>
            <p className="text-xs text-slate-600">{data.clinicCity}</p>
          </div>
        </div>

        <div className="flex shrink-0 rounded-full border border-white/90 bg-white/45 p-0.5 text-xs font-semibold backdrop-blur-md">
          <button
            type="button"
            onClick={() => setLang("hi")}
            className={`rounded-full px-3 py-1 transition ${
              lang === "hi"
                ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-sm"
                : "text-slate-700 hover:text-slate-900"
            }`}
          >
            हिंदी
          </button>
          <button
            type="button"
            onClick={() => setLang("en")}
            className={`rounded-full px-3 py-1 transition ${
              lang === "en"
                ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-sm"
                : "text-slate-700 hover:text-slate-900"
            }`}
          >
            EN
          </button>
        </div>
      </div>

      {done ? (
        <div className="space-y-4 py-8 text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h2 className="text-xl font-bold text-slate-900">
            {lang === "hi"
              ? "आपकी डिजिटल सहमति दर्ज हो गई है!"
              : "Digital Consent Recorded!"}
          </h2>
          <p className="text-sm text-slate-700">
            {lang === "hi"
              ? `${data.patientFirstName} जी, "${data.procedureName}" के लिए आपका सुरक्षित सहमति प्रमाणपत्र तैयार है।`
              : `Thank you, ${data.patientFirstName}. Your DPDP consent certificate for "${data.procedureName}" is ready.`}
          </p>
          {receiptUrl && (
            <a
              href={receiptUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition hover:scale-[1.03] active:scale-[0.97]"
            >
              <Download className="h-4 w-4" />
              {lang === "hi" ? "PDF रसीद डाउनलोड करें" : "Download Consent PDF"}
            </a>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="rounded-2xl border border-sky-200/80 bg-sky-50/70 p-3.5 backdrop-blur-sm">
            <div className="flex items-center gap-2 text-xs font-bold text-sky-900">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>{consentHeading}</span>
            </div>
            <p className="mt-1 text-xs font-medium text-sky-800">
              {copy.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-white/85 bg-white/45 p-3 text-xs backdrop-blur-sm sm:grid-cols-2 sm:gap-3">
            <div>
              <span className="text-slate-600">
                {lang === "hi" ? "मरीज़" : "Patient"}
              </span>
              <p className="font-bold text-slate-900">{data.patientFirstName}</p>
            </div>
            <div>
              <span className="text-slate-600">
                {lang === "hi" ? "उपचार / प्रक्रिया" : "Procedure"}
              </span>
              <p className="font-bold text-slate-900">{data.procedureName}</p>
            </div>
          </div>

          <div className="space-y-1.5 rounded-2xl border border-white/85 bg-white/45 p-3.5 text-xs leading-relaxed text-slate-700 backdrop-blur-sm">
            <p className="font-bold text-slate-900">{copy.purposeHeading}</p>
            <p>{copy.purposeBody}</p>
            <p className="font-semibold text-blue-800">
              {copy.withdrawalNotice}
            </p>
          </div>

          {/* Unticked affirmative checkboxes */}
          <div className="space-y-3">
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/85 bg-white/45 p-3.5 text-sm text-slate-800 backdrop-blur-sm transition hover:bg-white/65">
              <input
                type="checkbox"
                checked={agreedTreatment}
                onChange={(e) => setAgreedTreatment(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-sky-500"
              />
              <span className="text-xs leading-relaxed font-medium">
                {copy.treatmentCheckboxLabel}
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-white/85 bg-white/45 p-3.5 text-sm text-slate-800 backdrop-blur-sm transition hover:bg-white/65">
              <input
                type="checkbox"
                checked={agreedPhotos}
                onChange={(e) => setAgreedPhotos(e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 rounded border-slate-300 text-blue-600 focus:ring-sky-500"
              />
              <span className="text-xs leading-relaxed text-slate-700">
                {copy.photoCheckboxLabel}
              </span>
            </label>
          </div>

          {/* Finger signature pad */}
          <div className="space-y-1.5">
            <p className="text-xs font-bold text-slate-800">
              {copy.signaturePrompt}
            </p>
            <SignaturePad
              onChange={setSignatureDataUrl}
              clearLabel={lang === "hi" ? "साफ़ करें" : "Clear"}
              placeholder={
                lang === "hi"
                  ? "यहाँ उंगली से हस्ताक्षर करें"
                  : "Draw your signature here"
              }
            />
          </div>

          {error && (
            <div className="rounded-2xl border border-red-300/80 bg-red-50/85 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!agreedTreatment || !signatureDataUrl || submitting}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-5 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.02] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              copy.submitLabel
            )}
          </button>
        </form>
      )}
    </LiquidGlass>
  );
}
