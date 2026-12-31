"use client";

import { useEffect, useState } from "react";
import {
  Ban,
  Download,
  FileCheck2,
  Loader2,
  Search,
  Star,
} from "lucide-react";
import type { Specialty } from "@/lib/types";
import { formatDateIndian } from "@/lib/templates/presets";
import { CafeQrReviewsList } from "@/components/admin/CafeQrReviewsList";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface HistoryPatient {
  id: string;
  name: string;
  pet_name: string | null;
  phone: string;
  language: string;
  whatsapp_opt_out: boolean;
  visits_and_recalls: Array<{
    id: string;
    treatment_label: string;
    visit_date: string;
    next_due_date: string | null;
    status: string;
  }>;
  consents: Array<{
    id: string;
    method: string;
    procedure_name: string;
    agreed_photos: boolean;
    pdf_storage_path: string | null;
    consented_at: string;
  }>;
  feedback: Array<{
    id: string;
    rating: number;
    comment: string | null;
    routed_to_google: boolean;
    created_at: string;
  }>;
}

export default function HistoryPage() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [specialty, setSpecialty] = useState<Specialty | null>(null);
  const [patients, setPatients] = useState<HistoryPatient[]>([]);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/history?q=${encodeURIComponent(query.trim())}`
        );
        if (!res.ok) return;
        const data = await res.json();
        setSpecialty(data.specialty ?? null);
        setPatients(data.patients ?? []);
      } finally {
        setLoading(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  async function handleDownloadPdf(consentId: string) {
    setDownloadingId(consentId);
    try {
      const res = await fetch(`/api/consents/${consentId}/signed-url`);
      const data = await res.json();
      if (res.ok && data.url) {
        window.open(data.url, "_blank", "noopener,noreferrer");
      } else {
        alert(data.error ?? "Unable to generate PDF download link.");
      }
    } finally {
      setDownloadingId(null);
    }
  }

  if (specialty === "cafe") {
    return <CafeQrReviewsList endpoint="/api/cafe/reviews" />;
  }

  return (
    <div className="space-y-4">
      <LiquidGlass
        radius={32}
        bezel={26}
        depth={44}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="p-4"
      >
        <h1 className="text-lg font-bold text-slate-900">
          Patient History &amp; Consent PDFs
        </h1>
        <p className="text-xs text-slate-600">
          Search by mobile number or name to view visits, ratings, and DPDP
          consent certificates
        </p>

        <div className="relative mt-3">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            placeholder="Search mobile or patient name..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="glass-input min-h-[48px] w-full rounded-full pl-10 pr-4 text-sm text-slate-900"
          />
        </div>
      </LiquidGlass>

      {loading ? (
        <div className="flex justify-center py-12 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : patients.length === 0 ? (
        <LiquidGlass radius={26} className="p-8 text-center text-sm text-slate-600">
          No matching patients found.
        </LiquidGlass>
      ) : (
        <div className="space-y-3">
          {patients.map((p) => (
            <LiquidGlass
              key={p.id}
              interactive
              radius={30}
              bezel={26}
              depth={44}
              zoom={1.09}
              fringe={0.18}
              blur={0.9}
              className="p-4"
            >
              <article>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {p.name}
                      {p.pet_name ? ` (${p.pet_name})` : ""}
                    </h2>
                    <p className="text-xs font-medium text-slate-600">
                      +91 {p.phone} • {p.language === "hi" ? "Hindi" : "English"}
                    </p>
                  </div>
                  {p.whatsapp_opt_out && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50/85 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 backdrop-blur-sm">
                      <Ban className="h-3 w-3" /> Opted Out
                    </span>
                  )}
                </div>

                {/* Recent Visits */}
                {p.visits_and_recalls.length > 0 && (
                  <div className="mt-3 space-y-1.5 border-t border-white/70 pt-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Visits
                    </p>
                    {p.visits_and_recalls.slice(0, 3).map((v) => (
                      <div
                        key={v.id}
                        className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs text-slate-800"
                      >
                        <span className="min-w-0 font-medium">{v.treatment_label}</span>
                        <span className="shrink-0 text-slate-600">
                          {formatDateIndian(v.visit_date)} •{" "}
                          <span className="capitalize">{v.status}</span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Feedback Ratings */}
                {p.feedback.length > 0 && (
                  <div className="mt-3 space-y-1 border-t border-white/70 pt-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      Feedback
                    </p>
                    {p.feedback.slice(0, 2).map((f) => (
                      <div
                        key={f.id}
                        className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs"
                      >
                        <span className="inline-flex min-w-0 flex-wrap items-center gap-1 font-semibold text-amber-600">
                          <Star className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400" />
                          {f.rating}/5
                          {f.comment ? ` — "${f.comment}"` : ""}
                        </span>
                        <span className="shrink-0 text-[11px] text-slate-600">
                          {f.routed_to_google ? "Google Review" : "Doctor Alerted"}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Signed Consent PDFs */}
                {p.consents.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-white/70 pt-2.5">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                      DPDP Consent Certificates
                    </p>
                    {p.consents.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/85 bg-white/45 px-3 py-2 text-xs backdrop-blur-sm"
                      >
                        <div className="flex items-center gap-2">
                          <FileCheck2 className="h-4 w-4 text-sky-700" />
                          <div>
                            <p className="font-semibold text-slate-900">
                              {c.procedure_name}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              {c.method === "web_signature"
                                ? "Finger Signature"
                                : "WhatsApp Quick Reply"}{" "}
                              • {formatDateIndian(c.consented_at.slice(0, 10))}
                            </p>
                          </div>
                        </div>
                        {c.pdf_storage_path && (
                          <button
                            type="button"
                            disabled={downloadingId === c.id}
                            onClick={() => void handleDownloadPdf(c.id)}
                            className="glass-pill inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-blue-700 disabled:opacity-60 sm:min-h-[36px] sm:w-auto"
                          >
                            {downloadingId === c.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            Download Consent PDF
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            </LiquidGlass>
          ))}
        </div>
      )}
    </div>
  );
}
