"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  Ban,
  Loader2,
} from "lucide-react";
import type { Language, RecallStatus, WhatsAppMode } from "@/lib/types";
import { formatDateIndian } from "@/lib/templates/presets";
import LiquidGlass from "@/components/ui/LiquidGlass";

export interface DueQueueItem {
  id: string;
  treatment_tag: string;
  treatment_label: string;
  visit_date: string;
  next_due_date: string;
  status: RecallStatus;
  reschedule_note: string | null;
  patient: {
    id: string;
    name: string;
    pet_name: string | null;
    phone: string;
    language: Language;
    whatsapp_opt_out: boolean;
  };
  manualWaUrl: string;
}

interface DueQueueCardProps {
  item: DueQueueItem;
  whatsappMode: WhatsAppMode;
  isOverdue: boolean;
  onActionDone: (id: string, action: "visited" | "snooze_7d") => void;
}

export function DueQueueCard({
  item,
  whatsappMode,
  isOverdue,
  onActionDone,
}: DueQueueCardProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);

  async function runAction(action: "visited" | "snooze_7d" | "log_manual_wa") {
    setBusyAction(action);
    try {
      const res = await fetch(`/api/recalls/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok && (action === "visited" || action === "snooze_7d")) {
        onActionDone(item.id, action);
      }
    } finally {
      setBusyAction(null);
    }
  }

  const badge =
    item.status === "confirmed"
      ? {
          text: "Confirmed",
          cls: "bg-emerald-50 text-emerald-700 border-emerald-200",
        }
      : item.status === "reschedule_requested"
        ? {
            text: "Wants Reschedule",
            cls: "bg-amber-50 text-amber-800 border-amber-200",
          }
        : {
            text: "Pending",
            cls: "bg-slate-100 text-slate-600 border-slate-200",
          };

  return (
    <LiquidGlass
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
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-slate-900">
              {item.patient.name}
              {item.patient.pet_name ? ` (${item.patient.pet_name})` : ""}
            </h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold backdrop-blur-sm ${badge.cls}`}
            >
              {badge.text}
            </span>
          </div>
          <p className="mt-0.5 text-sm font-semibold text-blue-800">
            {item.treatment_label}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
            <a
              href={`tel:+91${item.patient.phone}`}
              className="inline-flex items-center gap-1 font-medium text-slate-800 hover:underline"
            >
              <Phone className="h-3.5 w-3.5" />
              {item.patient.phone}
            </a>
            <span className={isOverdue ? "font-semibold text-red-600" : ""}>
              Due: {formatDateIndian(item.next_due_date)}
            </span>
          </div>
        </div>
      </div>

      {item.reschedule_note && (
        <p className="mt-2.5 rounded-2xl border border-amber-300/70 bg-amber-50/75 px-3 py-2 text-xs font-medium text-amber-900 backdrop-blur-sm">
          Patient note: “{item.reschedule_note}”
        </p>
      )}

      {item.patient.whatsapp_opt_out && (
        <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
          <Ban className="h-3.5 w-3.5 text-red-500" />
          Patient opted out of WhatsApp (STOP)
        </p>
      )}

      <div className="mt-3.5 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => runAction("visited")}
          className="inline-flex min-h-[44px] min-w-[110px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-sm font-bold text-white shadow-md shadow-blue-500/20 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.97] disabled:opacity-60"
        >
          {busyAction === "visited" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <CheckCircle2 className="h-4 w-4" />
          )}
          Visited
        </button>

        <button
          type="button"
          disabled={busyAction !== null}
          onClick={() => runAction("snooze_7d")}
          className="glass-pill inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-sm font-bold text-slate-800 disabled:opacity-60"
        >
          {busyAction === "snooze_7d" ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Clock className="h-4 w-4" />
          )}
          Snooze +7d
        </button>

        {whatsappMode === "manual_link" && !item.patient.whatsapp_opt_out && (
          <a
            href={item.manualWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => void runAction("log_manual_wa")}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-full bg-emerald-600 px-4 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] hover:scale-[1.03] hover:bg-emerald-700 active:scale-[0.97] sm:w-auto"
          >
            <MessageCircle className="h-4 w-4" />
            Send WhatsApp
          </a>
        )}
      </div>
      </article>
    </LiquidGlass>
  );
}
