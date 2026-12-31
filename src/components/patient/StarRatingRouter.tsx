"use client";

import { useState } from "react";
import { CheckCircle2, ExternalLink, Loader2, Star } from "lucide-react";
import type { Language } from "@/lib/types";

interface StarRatingRouterProps {
  token: string;
  clinicName: string;
  language: Language;
  initialGoogleReviewUrl: string | null;
}

export function StarRatingRouter({
  token,
  clinicName,
  language,
  initialGoogleReviewUrl,
}: StarRatingRouterProps) {
  const [selected, setSelected] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<
    | null
    | { kind: "google"; url: string | null }
    | { kind: "private_apology" }
  >(null);

  async function submitRating(rating: number, textComment?: string) {
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`/api/public/feedback/${token}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rating,
          comment: textComment?.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to submit feedback.");
        return;
      }

      if (data.routedToGoogle) {
        const rawUrl = data.googleReviewUrl || initialGoogleReviewUrl || null;
        const safeTargetUrl =
          typeof rawUrl === "string" &&
          (rawUrl.startsWith("https://") || rawUrl.startsWith("http://"))
            ? rawUrl
            : null;
        setOutcome({ kind: "google", url: safeTargetUrl });
        if (safeTargetUrl) {
          window.location.href = safeTargetUrl;
        }
      } else {
        setOutcome({ kind: "private_apology" });
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function handleStarTap(star: number) {
    if (submitting) return;
    setSelected(star);
    setError(null);
    if (star >= 4) {
      void submitRating(star);
    }
  }

  if (outcome?.kind === "google") {
    return (
      <div className="space-y-4 rounded-2xl border border-emerald-300/80 bg-emerald-50/80 p-6 text-center backdrop-blur-md">
        <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
        <h2 className="text-lg font-bold text-slate-900">
          {language === "hi"
            ? "आपके प्यार के लिए धन्यवाद!"
            : "Thank you for your 5-star love!"}
        </h2>
        <p className="text-sm text-slate-700">
          {language === "hi"
            ? `${clinicName} के लिए Google पर अपना छोटा सा रिव्यू लिखने हेतु आपको आगे भेजा जा रहा है।`
            : `Redirecting you to share a quick Google review for ${clinicName}.`}
        </p>
        {outcome.url && (
          <a
            href={outcome.url}
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-teal-700 px-5 text-sm font-bold text-white hover:bg-teal-800"
          >
            <ExternalLink className="h-4 w-4" />
            {language === "hi" ? "Google Review खोलें" : "Open Google Review"}
          </a>
        )}
      </div>
    );
  }

  if (outcome?.kind === "private_apology") {
    return (
      <div className="space-y-3 rounded-2xl border border-amber-300/80 bg-amber-50/80 p-6 text-center backdrop-blur-md">
        <CheckCircle2 className="mx-auto h-10 w-10 text-amber-600" />
        <h2 className="text-lg font-bold text-slate-900">
          {language === "hi"
            ? "असुविधा के लिए हमें खेद है"
            : "We're sorry your visit wasn't 5-star"}
        </h2>
        <p className="text-sm text-slate-700">
          {language === "hi"
            ? "आपकी बात सीधे डॉक्टर साहब तक भेज दी गई है। वे स्वयं आपसे संपर्क करके समस्या का समाधान करेंगे।"
            : "Your feedback has been sent directly to the doctor privately. They will personally reach out to resolve this for you."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div
        className="mx-auto grid max-w-xs grid-cols-5 gap-1.5 sm:max-w-sm sm:gap-3"
        role="radiogroup"
        aria-label="Rate your visit"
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
              className="glass-pill flex aspect-square min-h-[44px] w-full items-center justify-center rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-400"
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
        <div className="flex items-center justify-center gap-2 text-sm font-medium text-teal-700">
          <Loader2 className="h-4 w-4 animate-spin" />
          {language === "hi" ? "आगे भेजा जा रहा है..." : "Redirecting..."}
        </div>
      )}

      {error && (
        <p className="rounded-xl bg-red-50 px-3 py-2 text-center text-sm font-medium text-red-700">
          {error}
        </p>
      )}

      {/* 1-3★ Private Apology Box — NEVER shows Google Review link */}
      {selected >= 1 && selected <= 3 && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitRating(selected, comment);
          }}
          className="space-y-3 rounded-2xl border border-amber-300/80 bg-amber-50/75 p-4 backdrop-blur-md"
        >
          <p className="text-sm font-semibold text-slate-900">
            {language === "hi"
              ? "हमें खेद है! कृपया बताएं कि हम क्या बेहतर कर सकते थे? (यह संदेश सीधे डॉक्टर को जाएगा)"
              : "We're sorry to hear that. Please tell us what went wrong — this goes privately to the doctor."}
          </p>
          <textarea
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={
              language === "hi"
                ? "यहाँ लिखें (वैकल्पिक)..."
                : "Share details privately (optional)..."
            }
            className="glass-input w-full rounded-2xl p-3 text-sm text-slate-900"
          />
          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-slate-900/90 px-4 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] hover:bg-slate-900 active:scale-[0.97] disabled:opacity-60"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : language === "hi" ? (
              "डॉक्टर को निजी संदेश भेजें"
            ) : (
              "Send Private Feedback to Doctor"
            )}
          </button>
        </form>
      )}
    </div>
  );
}
