"use client";

import { use, useEffect, useState } from "react";
import Image from "next/image";
import { Loader2 } from "lucide-react";
import type { Language, Specialty } from "@/lib/types";
import { StaticQrRatingCard } from "@/components/patient/StaticQrRatingCard";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface StaticQrBusinessData {
  name: string;
  logoUrl: string | null;
  specialty: Specialty;
  city: string;
  googleReviewUrl: string | null;
}

export default function StaticQrReviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const [data, setData] = useState<StaticQrBusinessData | null>(null);
  const [lang, setLang] = useState<Language>("en");
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`/api/public/qr-feedback/${encodeURIComponent(slug)}`)
      .then(async (res) => {
        if (!res.ok) {
          setNotFound(true);
          return;
        }
        const json = (await res.json()) as StaticQrBusinessData;
        setData(json);
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return (
      <div className="flex justify-center py-20 text-sky-700">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <LiquidGlass radius={30} className="p-8 text-center">
        <h1 className="text-lg font-bold text-slate-900">
          Review Page Not Found
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Please check the QR code or ask the staff for assistance.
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
      className="p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {data.logoUrl ? (
            <Image
              src={data.logoUrl}
              alt={data.name}
              width={48}
              height={48}
              unoptimized={
                !data.logoUrl.startsWith("https://res.cloudinary.com/")
              }
              className="h-12 w-12 shrink-0 rounded-2xl border border-white/85 object-cover shadow-sm"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-sm font-bold text-white shadow-sm">
              {data.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
              {data.name}
            </h1>
            <p className="text-xs font-medium text-slate-600">{data.city}</p>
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

      <div className="mt-6 space-y-5 text-center">
        <div>
          <h2 className="text-xl font-bold text-slate-900">
            {lang === "hi"
              ? "आपका अनुभव कैसा रहा?"
              : "How was your experience?"}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {lang === "hi"
              ? "नीचे एक स्टार चुनें — केवल 5 सेकंड लगेंगे"
              : "Tap a star below — takes just 5 seconds"}
          </p>
        </div>

        <StaticQrRatingCard
          slug={slug}
          businessName={data.name}
          specialty={data.specialty}
          language={lang}
          googleReviewUrl={data.googleReviewUrl}
        />
      </div>
    </LiquidGlass>
  );
}
