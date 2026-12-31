"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Send,
  AlertCircle,
} from "lucide-react";
import type { Specialty, WhatsAppMode } from "@/lib/types";
import { CafeQrReviewsList } from "@/components/admin/CafeQrReviewsList";
import {
  DueQueueCard,
  type DueQueueItem,
} from "@/components/reception/DueQueueCard";
import { SheetAutoSenderModal } from "@/components/reception/SheetAutoSenderModal";
import LiquidGlass from "@/components/ui/LiquidGlass";

type QueueTab = "overdue" | "today" | "upcoming7d";

export default function DuePage() {
  const [tab, setTab] = useState<QueueTab>("today");
  const [loading, setLoading] = useState(true);
  const [specialty, setSpecialty] = useState<Specialty | null>(null);
  const [autoSending, setAutoSending] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [whatsappMode, setWhatsappMode] = useState<WhatsAppMode>("manual_link");
  const [overdue, setOverdue] = useState<DueQueueItem[]>([]);
  const [todayItems, setTodayItems] = useState<DueQueueItem[]>([]);
  const [upcoming7d, setUpcoming7d] = useState<DueQueueItem[]>([]);
  const [visitedToast, setVisitedToast] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/recalls/due");
      if (!res.ok) return;
      const data = await res.json();
      setSpecialty(data.specialty ?? null);
      setWhatsappMode(data.whatsappMode ?? "manual_link");
      setOverdue(data.overdue ?? []);
      setTodayItems(data.todayItems ?? []);
      setUpcoming7d(data.upcoming7d ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  function handleActionDone(id: string, action: "visited" | "snooze_7d") {
    setOverdue((prev) => prev.filter((item) => item.id !== id));
    setTodayItems((prev) => prev.filter((item) => item.id !== id));
    setUpcoming7d((prev) => prev.filter((item) => item.id !== id));

    if (action === "visited") {
      setVisitedToast(true);
      setTimeout(() => setVisitedToast(false), 6000);
    } else {
      void loadQueue();
    }
  }

  const activeList =
    tab === "overdue" ? overdue : tab === "today" ? todayItems : upcoming7d;

  async function handleAutoSendAll() {
    if (activeList.length === 0) return;
    setAutoSending(true);
    setStatusBanner(null);
    try {
      const res = await fetch("/api/recalls/auto-send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recallIds: activeList.map((i) => i.id) }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusBanner({
          type: "err",
          text: data.error ?? "Automatic send failed.",
        });
        return;
      }
      setStatusBanner({
        type: "ok",
        text: `Auto-sent ${data.sent} of ${data.requested} WhatsApp recalls via Fast2SMS.`,
      });
    } catch {
      setStatusBanner({
        type: "err",
        text: "Network error while triggering Auto-Send.",
      });
    } finally {
      setAutoSending(false);
    }
  }

  if (specialty === "cafe") {
    return <CafeQrReviewsList endpoint="/api/cafe/reviews" />;
  }

  return (
    <div className="space-y-4">
      <LiquidGlass radius={32} bezel={26} depth={44} zoom={1.09} fringe={0.18} blur={0.9} className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Due Recalls</h1>
            <p className="text-xs text-slate-600">
              Tap Visited once the patient arrives to stop automated reminders
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-white/90 bg-white/70 px-3 text-xs font-bold text-slate-800 shadow-sm hover:bg-white"
            >
              <FileSpreadsheet className="h-3.5 w-3.5 text-blue-600" />
              Excel/PDF
            </button>
            <button
              type="button"
              onClick={() => void loadQueue()}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/90 bg-white/70 text-slate-700 shadow-sm hover:bg-white"
              aria-label="Refresh queue"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {/* 1-Tap Auto-Send Action Bar */}
        {activeList.length > 0 && (
          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            {whatsappMode === "fast2sms" ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleAutoSendAll()}
                  disabled={autoSending}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md shadow-blue-500/25 hover:brightness-105 disabled:opacity-60 sm:w-auto"
                >
                  {autoSending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {autoSending
                    ? "Auto-Sending..."
                    : `Auto-Send All ${activeList.length} via WhatsApp`}
                </button>
                <span className="text-[11px] font-medium text-emerald-700">
                  Fast2SMS Automatic Mode Active
                </span>
              </>
            ) : (
              <span className="text-[11px] font-medium text-slate-600">
                ₹0 Manual Pilot Mode: use the green{" "}
                <strong className="text-emerald-700">Send WhatsApp</strong>{" "}
                button on each card below (enable Fast2SMS in Admin for 1-tap
                auto-send).
              </span>
            )}
          </div>
        )}
      </LiquidGlass>

      {statusBanner && (
        <div
          className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold ${
            statusBanner.type === "ok"
              ? "border-emerald-300/70 bg-emerald-50/90 text-emerald-900"
              : "border-rose-300/70 bg-rose-50/90 text-rose-900"
          }`}
        >
          {statusBanner.type === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
          )}
          <span>{statusBanner.text}</span>
        </div>
      )}

      {visitedToast && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300/70 bg-emerald-50/90 px-4 py-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            Marked visited! Reminders stopped.
          </div>
          <Link
            href="/desk"
            className="shrink-0 rounded-full bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Schedule next visit →
          </Link>
        </div>
      )}

      {/* 3 Sub-tabs */}
      <LiquidGlass
        radius={999}
        bezel={22}
        depth={40}
        zoom={1.09}
        fringe={0.18}
        blur={0.85}
        className="glass-sub p-1.5"
      >
        <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { key: "overdue", label: "Overdue", count: overdue.length },
            { key: "today", label: "Today", count: todayItems.length },
            { key: "upcoming7d", label: "Next 7d", count: upcoming7d.length },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`min-h-[42px] whitespace-nowrap rounded-full px-1.5 text-[11px] font-bold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.96] sm:px-2 sm:text-sm ${
              tab === t.key
                ? "bg-white/85 text-blue-700 shadow-[inset_1.5px_1.5px_1px_rgba(255,255,255,0.98),0_4px_14px_rgba(56,189,248,0.18)]"
                : "text-slate-700 hover:bg-white/35 hover:text-slate-900"
            }`}
          >
            {t.label} ({t.count})
          </button>
        ))}
        </div>
      </LiquidGlass>

      {loading ? (
        <div className="flex justify-center py-12 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : activeList.length === 0 ? (
        <LiquidGlass radius={24} className="p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No patients in this queue.
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Add visits from + Add Patient or upload an Excel/CSV/PDF sheet.
          </p>
        </LiquidGlass>
      ) : (
        <div className="space-y-3">
          {activeList.map((item) => (
            <DueQueueCard
              key={item.id}
              item={item}
              whatsappMode={whatsappMode}
              isOverdue={tab === "overdue"}
              onActionDone={handleActionDone}
            />
          ))}
        </div>
      )}

      <SheetAutoSenderModal
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
      />
    </div>
  );
}
