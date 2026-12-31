"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import { CheckCircle2, Loader2 } from "lucide-react";
import type { Language } from "@/lib/types";
import { StarRatingRouter } from "@/components/patient/StarRatingRouter";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface FeedbackPageData {
  clinicName: string;
  clinicLogoUrl: string | null;
  patientName: string;
  language: Language;
  treatmentLabel: string;
  alreadySubmitted: boolean;
  existingRating: number | null;
  googleReviewUrl: string | null;
}

export default function PublicFeedbackPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [data, setData] = useState<FeedbackPageData | null>(null);
  const [lang, setLang] = useState<Language>("en");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`/api/public/feedback/${token}`)
      .then(async (res) => {
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const json = (await res.json()) as FeedbackPageData;
        setData(json);
        setLang(json.language === "hi" ? "hi" : "en");
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [token]);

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
          Feedback Link Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          This link may have expired or is invalid.
        </p>
      </LiquidGlass>
    );
  }

  return (
    <LiquidGlass
      radius={34}
      bezel={30}
      depth={46}
      zoom={1.09}
      fringe={0.18}
      blur={0.9}
      className="p-6"
    >
      <div className="flex items-start justify-between gap-3">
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
            <p className="text-xs text-slate-600">{data.treatmentLabel}</p>
          </div>
        </div>

        <div className="flex shrink-0 rounded-full border border-white/90 bg-white/45 p-0.5 text-xs font-semibold backdrop-blur-md">
          <button
            type="button"
            onClick={() => setLang("hi")}
            className={`rounded-full px-3 py-1 transition ${
              lang === "hi"
                ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-sm"
                : "text-slate-700"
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
                : "text-slate-700"
            }`}
          >
            EN
          </button>
        </div>
      </div>

      {data.alreadySubmitted ? (
        <div className="space-y-3 py-8 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <h2 className="text-lg font-bold text-slate-900">
            {lang === "hi"
              ? "आपका फ़ीडबैक पहले ही प्राप्त हो चुका है!"
              : "Feedback Already Received!"}
          </h2>
          <p className="text-sm text-slate-700">
            {lang === "hi"
              ? "अपना समय देने के लिए धन्यवाद।"
              : "Thank you for taking a moment to share your experience."}
          </p>
        </div>
      ) : (
        <div className="mt-6 space-y-5 text-center">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {lang === "hi"
                ? `नमस्ते ${data.patientName} जी, आपकी विज़िट कैसी रही?`
                : `Hi ${data.patientName}, how was your visit?`}
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              {lang === "hi"
                ? "नीचे एक स्टार चुनें"
                : "Tap a star below to rate your experience"}
            </p>
          </div>

          <StarRatingRouter
            token={token}
            clinicName={data.clinicName}
            language={lang}
            initialGoogleReviewUrl={data.googleReviewUrl}
          />
        </div>
      )}
    </LiquidGlass>
  );
}
