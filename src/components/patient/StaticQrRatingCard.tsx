"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, Star } from "lucide-react";
import type { Language, Specialty } from "@/lib/types";
import { getNicheLabels } from "@/lib/templates/niche-labels";

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

interface StaticQrRatingCardProps {
  slug: string;
  businessName: string;
  specialty: Specialty;
  language: Language;
  googleReviewUrl: string | null;
}

function getSafeGoogleUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith("https://") || url.startsWith("http://") ? url : null;
}

export function StaticQrRatingCard({
  slug,
  businessName,
  specialty,
  language,
  googleReviewUrl,
}: StaticQrRatingCardProps) {
  const storageKey = `last_rated_${slug}`;
  const labels = getNicheLabels(specialty);
  const redirectTimerRef = useRef<number | null>(null);

  const [blockedRepeat, setBlockedRepeat] = useState(false);
  const [selected, setSelected] = useState(0);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [tableOrRef, setTableOrRef] = useState("");
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<
    | null
    | { kind: "google"; url: string | null }
    | { kind: "manager_sent"; url: string | null }
  >(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const ts = Number(saved);
        if (Number.isFinite(ts) && Date.now() - ts < SIX_HOURS_MS) {
          setBlockedRepeat(true);
        }
      }
    } catch {
      // Ignore storage access errors in restricted private browsers
    }

    return () => {
      if (redirectTimerRef.current) {
        window.clearTimeout(redirectTimerRef.current);
      }
    };
  }, [storageKey]);

  function markLocallyRated() {
    try {
      window.localStorage.setItem(storageKey, String(Date.now()));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  async function submitFeedback(rating: number) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/public/qr-feedback/${encodeURIComponent(slug)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            rating,
            comment: comment.trim() || null,
            customerName: customerName.trim() || null,
            customerPhone: customerPhone.trim() || null,
            tableOrRef: tableOrRef.trim() || null,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));

      if (res.status === 429) {
        markLocallyRated();
        setBlockedRepeat(true);
        return;
      }

      if (!res.ok) {
        setError(
          data.error === "Please check your feedback input." &&
            data.details?.fieldErrors?.comment?.[0]
            ? data.details.fieldErrors.comment[0]
            : data.error ??
                (language === "hi"
                  ? "फ़ीडबैक भेजने में समस्या आई।"
                  : "Unable to submit feedback right now.")
        );
        return;
      }

      markLocallyRated();
      const targetUrl = getSafeGoogleUrl(
        data.googleReviewUrl ?? googleReviewUrl
      );

      if (data.routedToGoogle) {
        setOutcome({ kind: "google", url: targetUrl });
        if (targetUrl) {
          redirectTimerRef.current = window.setTimeout(() => {
            window.location.href = targetUrl;
          }, 1500);
        }
      } else {
        setOutcome({ kind: "manager_sent", url: targetUrl });
      }
    } catch {
      setError(
        language === "hi"
          ? "नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।"
          : "Network error. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleStarTap(star: number) {
    if (submitting) return;
    setSelected(star);
    setError(null);
    if (star >= 4) {
      void submitFeedback(star);
    }
  }

  const safeFallbackUrl = getSafeGoogleUrl(googleReviewUrl);

  if (blockedRepeat) {
    return (
      <div className="space-y-3 rounded-2xl border border-emerald-300/80 bg-emerald-50/75 p-6 text-center backdrop-blur-md">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h2 className="text-lg font-bold text-slate-900">
          {language === "hi"
            ? "धन्यवाद, आपका फ़ीडबैक पहले ही दर्ज हो चुका है"
            : "Thank you, your feedback has already been recorded"}
        </h2>
        <p className="text-xs text-slate-700">
          {language === "hi"
            ? `${businessName} को समय देने के लिए आभार।`
            : `We truly appreciate you sharing your thoughts with ${businessName}.`}
        </p>
      </div>
    );
  }

  if (outcome?.kind === "google") {
    return (
      <div className="space-y-4 rounded-2xl border border-emerald-300/80 bg-emerald-50/80 p-6 text-center backdrop-blur-md">
        <CheckCircle2 className="mx-auto h-11 w-11 text-emerald-600" />
        <h2 className="text-xl font-bold text-slate-900">
          {language === "hi"
            ? "आपके प्यार के लिए बहुत धन्यवाद!"
            : "Thank you so much!"}
        </h2>
        <p className="text-sm text-slate-700">
          {language === "hi"
            ? `${businessName} के लिए Google पर अपना छोटा रिव्यू साझा करने हेतु भेजा जा रहा है...`
            : `Taking you to Google Reviews for ${businessName} in a moment...`}
        </p>
        {outcome.url && (
          <a
            href={outcome.url}
            className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-500/25 transition active:scale-[0.97]"
          >
            <ExternalLink className="h-4 w-4" />
            {language === "hi"
              ? "Google Reviews पर साझा करें"
              : "Share on Google Reviews"}
          </a>
        )}
      </div>
    );
  }

  if (outcome?.kind === "manager_sent") {
    return (
      <div className="space-y-3 rounded-2xl border border-amber-300/80 bg-amber-50/80 p-6 text-center backdrop-blur-md">
        <CheckCircle2 className="mx-auto h-10 w-10 text-amber-600" />
        <h2 className="text-lg font-bold text-slate-900">
          {language === "hi"
            ? "असुविधा के लिए हमें खेद है"
            : "We're sorry — our manager is alerted"}
        </h2>
        <p className="text-sm text-slate-700">
          {language === "hi"
            ? `आपका संदेश सीधे ${labels.ownerLabel} तक पहुँचा दिया गया है ताकि इसे तुरंत सुधारा जा सके।`
            : `Your note has been sent directly to the ${labels.ownerLabel.toLowerCase()} so we can fix this right away.`}
        </p>
        {outcome.url && (
          <div className="pt-2">
            <a
              href={outcome.url}
              className="text-[11px] text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-slate-700"
            >
              {language === "hi"
                ? "या Google पर सार्वजनिक रिव्यू लिखें"
                : "Or leave a public Google review"}
            </a>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div
        className="mx-auto grid max-w-xs grid-cols-5 gap-1.5 sm:max-w-sm sm:gap-3"
        role="radiogroup"
        aria-label="Rate your experience"
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const active = star <= selected;
          return (
            <button
              key={star}
              type="button"
              disabled={submitting}
              aria-label={`${star} star${star > 1 ? "s" : ""}`}
              onClick={() => handleStarTap(star)}
              className="glass-pill flex aspect-square min-h-[48px] w-full items-center justify-center rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-400"
            >
              <Star
                className={`h-7 w-7 transition sm:h-8 sm:w-8 ${
                  active
                    ? "fill-amber-400 text-amber-400"
                    : "text-slate-300 hover:text-amber-300"
                }`}
              />
            </button>
          );
        })}
      </div>

      {submitting && selected >= 4 && (
        <div className="flex items-center justify-center gap-2 text-sm font-semibold text-blue-700">
          <Loader2 className="h-4 w-4 animate-spin" />
          {language === "hi" ? "आगे भेजा जा रहा है..." : "Saving your rating..."}
        </div>
      )}

      {error && (
        <p className="rounded-2xl border border-red-300/80 bg-red-50/85 px-3.5 py-2.5 text-center text-xs font-semibold text-red-700">
          {error}
        </p>
      )}

      {/* 1–3★ Tell the Manager Right Now + Google policy-compliant subtle secondary link */}
      {selected >= 1 && selected <= 3 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitFeedback(selected);
          }}
          className="space-y-3 rounded-2xl border border-amber-300/80 bg-amber-50/75 p-4 text-left backdrop-blur-md"
        >
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              {language === "hi"
                ? "अभी सीधे मैनेजर को बताएं"
                : "Tell the Manager Right Now"}
            </h3>
            <p className="mt-0.5 text-xs text-slate-700">
              {language === "hi"
                ? "यह संदेश तुरंत WhatsApp पर भेजा जाएगा ताकि हम आपकी समस्या अभी हल कर सकें।"
                : "Sent directly to our manager on WhatsApp so we can make this right quickly."}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder={
                language === "hi" ? "आपका नाम (वैकल्पिक)" : "Your Name (optional)"
              }
              className="glass-input min-h-[44px] w-full rounded-xl px-3 text-sm text-slate-900"
            />
            <input
              type="tel"
              inputMode="numeric"
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder={
                language === "hi" ? "मोबाइल नंबर (वैकल्पिक)" : "Phone (optional)"
              }
              className="glass-input min-h-[44px] w-full rounded-xl px-3 text-sm text-slate-900"
            />
          </div>

          {labels.showTableRef && (
            <input
              type="text"
              value={tableOrRef}
              onChange={(e) => setTableOrRef(e.target.value)}
              placeholder={
                language === "hi"
                  ? "टेबल / बिल नंबर (वैकल्पिक)"
                  : "Table / Bill # (optional)"
              }
              className="glass-input min-h-[44px] w-full rounded-xl px-3 text-sm text-slate-900"
            />
          )}

          <textarea
            rows={3}
            required
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              language === "hi"
                ? "क्या गलत हुआ? कृपया बताएं... *"
                : "What went wrong? Please tell us... *"
            }
            className="glass-input w-full rounded-xl p-3 text-sm text-slate-900"
          />

          <button
            type="submit"
            disabled={submitting || !comment.trim()}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-slate-900/90 px-4 text-sm font-bold text-white shadow-lg transition active:scale-[0.97] disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : language === "hi" ? (
              "सीधे मैनेजर को भेजें"
            ) : (
              "Send Directly to Manager"
            )}
          </button>

          {safeFallbackUrl && (
            <div className="pt-1 text-center">
              <a
                href={safeFallbackUrl}
                className="text-[11px] text-slate-500 underline decoration-slate-300 underline-offset-2 hover:text-slate-700"
              >
                {language === "hi"
                  ? "या Google पर सार्वजनिक रिव्यू लिखें"
                  : "Or leave a public Google review"}
              </a>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
