"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Coffee,
  Loader2,
  Phone,
  RefreshCw,
  Star,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface CafeQrReviewItem {
  id: string;
  rating: number;
  comment: string | null;
  routed_to_google: boolean;
  customer_name: string | null;
  customer_phone: string | null;
  table_or_ref: string | null;
  doctor_alerted_at: string | null;
  created_at: string;
}

interface CafeQrReviewStats {
  total: number;
  googleRouted: number;
  managerAlerts: number;
  avgRating: number;
}

interface CafeQrReviewsListProps {
  endpoint: string;
  title?: string;
}

type ReviewFilter = "all" | "alerts" | "google";

function formatIstDateTime(iso: string): string {
  try {
    return (
      new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }).format(new Date(iso)) + " IST"
    );
  } catch {
    return iso;
  }
}

export function CafeQrReviewsList({
  endpoint,
  title = "Table QR Reviews & Manager Alerts",
}: CafeQrReviewsListProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<ReviewFilter>("all");
  const [stats, setStats] = useState<CafeQrReviewStats>({
    total: 0,
    googleRouted: 0,
    managerAlerts: 0,
    avgRating: 0,
  });
  const [reviews, setReviews] = useState<CafeQrReviewItem[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(endpoint);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to load QR reviews.");
        return;
      }
      setStats(
        data.stats ?? {
          total: 0,
          googleRouted: 0,
          managerAlerts: 0,
          avgRating: 0,
        }
      );
      setReviews(data.reviews ?? []);
    } catch {
      setError("Network error while loading QR reviews.");
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = reviews.filter((r) => {
    if (filter === "alerts") return !r.routed_to_google;
    if (filter === "google") return r.routed_to_google;
    return true;
  });

  return (
    <div className="space-y-4">
      <LiquidGlass
        radius={32}
        bezel={26}
        depth={44}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="space-y-4 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600">
              <Coffee className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{title}</h2>
              <p className="text-xs text-slate-600">
                Cafe-only guest ratings collected from your table/counter QR
                standee
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            aria-label="Refresh QR reviews"
            className="glass-pill inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-700"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/85 bg-white/50 p-3 backdrop-blur-sm">
            <p className="text-[11px] font-semibold text-slate-600">
              Total QR Scans
            </p>
            <p className="mt-0.5 text-xl font-bold text-slate-900">
              {stats.total}
            </p>
          </div>
          <div className="rounded-2xl border border-white/85 bg-white/50 p-3 backdrop-blur-sm">
            <p className="text-[11px] font-semibold text-slate-600">
              Avg Rating
            </p>
            <p className="mt-0.5 inline-flex items-center gap-1 text-xl font-bold text-amber-600">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              {stats.total > 0 ? stats.avgRating.toFixed(1) : "—"}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/65 p-3 backdrop-blur-sm">
            <p className="text-[11px] font-semibold text-emerald-800">
              4–5★ Google
            </p>
            <p className="mt-0.5 text-xl font-bold text-emerald-700">
              {stats.googleRouted}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-300/80 bg-amber-50/65 p-3 backdrop-blur-sm">
            <p className="text-[11px] font-semibold text-amber-900">
              1–3★ Alerts
            </p>
            <p className="mt-0.5 text-xl font-bold text-amber-700">
              {stats.managerAlerts}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-full border border-white/85 bg-white/40 p-1 backdrop-blur-sm">
          {(
            [
              { key: "all", label: `All (${stats.total})` },
              { key: "alerts", label: `Alerts (${stats.managerAlerts})` },
              { key: "google", label: `Google (${stats.googleRouted})` },
            ] as const
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setFilter(t.key)}
              className={`min-h-[40px] whitespace-nowrap rounded-full px-2 text-xs font-bold transition ${
                filter === t.key
                  ? "bg-white/90 text-blue-700 shadow-sm"
                  : "text-slate-700 hover:bg-white/40"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </LiquidGlass>

      {error && (
        <div className="rounded-2xl border border-red-300/80 bg-red-50/85 px-4 py-3 text-xs font-semibold text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-10 text-slate-500">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <LiquidGlass radius={26} className="p-8 text-center text-sm text-slate-600">
          No cafe QR reviews match this filter yet.
        </LiquidGlass>
      ) : (
        <div className="space-y-3">
          {filtered.map((item) => (
            <LiquidGlass
              key={item.id}
              interactive
              radius={28}
              bezel={24}
              depth={40}
              zoom={1.08}
              fringe={0.16}
              blur={0.9}
              className="p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      item.routed_to_google
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-amber-50 text-amber-800 border border-amber-300"
                    }`}
                  >
                    <Star
                      className={`h-3.5 w-3.5 ${
                        item.routed_to_google
                          ? "fill-emerald-500 text-emerald-500"
                          : "fill-amber-500 text-amber-500"
                      }`}
                    />
                    {item.rating}/5
                  </span>
                  {item.table_or_ref && (
                    <span className="rounded-full border border-white/90 bg-white/70 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                      {item.table_or_ref}
                    </span>
                  )}
                  <span className="text-sm font-bold text-slate-900">
                    {item.customer_name || "Walk-in Guest"}
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
                  {!item.routed_to_google && (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  )}
                  {item.routed_to_google
                    ? "Routed to Google"
                    : item.doctor_alerted_at
                      ? "Manager Alerted"
                      : "Private Issue"}
                </span>
              </div>

              {item.comment && (
                <p className="mt-2 rounded-2xl border border-white/80 bg-white/50 px-3 py-2 text-sm text-slate-800">
                  “{item.comment}”
                </p>
              )}

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                <span>{formatIstDateTime(item.created_at)}</span>
                {item.customer_phone && (
                  <a
                    href={`tel:+91${item.customer_phone}`}
                    className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    +91 {item.customer_phone}
                  </a>
                )}
              </div>
            </LiquidGlass>
          ))}
        </div>
      )}
    </div>
  );
}
