"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Activity,
  Coffee,
  Dumbbell,
  PawPrint,
  Plus,
  Scissors,
  Stethoscope,
  X,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import type { Specialty } from "@/lib/types";

interface BusinessOption {
  specialty: Specialty;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}

const BUSINESS_OPTIONS: BusinessOption[] = [
  {
    specialty: "dental",
    title: "Dental Clinic",
    subtitle: "Desk entry, recalls & 2-hr Google review",
    icon: Stethoscope,
    accent: "text-sky-600 bg-sky-500/15",
  },
  {
    specialty: "vet",
    title: "Vet / Pet Clinic",
    subtitle: "Desk entry, vaccines & 2-hr Google review",
    icon: PawPrint,
    accent: "text-emerald-600 bg-emerald-500/15",
  },
  {
    specialty: "physio",
    title: "Physiotherapy",
    subtitle: "Desk entry, sessions & 2-hr Google review",
    icon: Activity,
    accent: "text-teal-600 bg-teal-500/15",
  },
  {
    specialty: "gym",
    title: "Gym / Fitness",
    subtitle: "Desk entry, plans & 2-hr Google review",
    icon: Dumbbell,
    accent: "text-indigo-600 bg-indigo-500/15",
  },
  {
    specialty: "salon",
    title: "Salon / Studio",
    subtitle: "Desk entry, services & 2-hr Google review",
    icon: Scissors,
    accent: "text-pink-600 bg-pink-500/15",
  },
  {
    specialty: "cafe",
    title: "Cafe / Restaurant",
    subtitle: "Static table QR standee reviews only",
    icon: Coffee,
    accent: "text-amber-600 bg-amber-500/15",
  },
];

export function AddBusinessMenu() {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const modal = open ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-business-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/45 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] pt-[calc(0.75rem+env(safe-area-inset-top))] backdrop-blur-md sm:p-4"
    >
      <LiquidGlass
        radius={34}
        bezel={28}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={1.6}
        style={{ background: "rgba(255, 255, 255, 0.8)" }}
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain p-5 sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="add-business-picker-title"
              className="text-lg font-bold text-slate-900"
            >
              What are you adding?
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Choose a business type to pre-fill presets, labels, and QR review
              settings.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close picker"
            className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {BUSINESS_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            return (
              <Link
                key={opt.specialty}
                href={`/admin/clinics/new?specialty=${opt.specialty}`}
                onClick={() => setOpen(false)}
                style={{ background: "rgba(255, 255, 255, 0.86)" }}
                className="glass-pill flex min-h-[68px] items-center gap-3 rounded-2xl p-3.5 text-left"
              >
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${opt.accent}`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-slate-900">
                    {opt.title}
                  </p>
                  <p className="truncate text-[11px] font-medium text-slate-600">
                    {opt.subtitle}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </LiquidGlass>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md shadow-blue-500/25 transition active:scale-[0.97] sm:flex-none"
      >
        <Plus className="h-4 w-4" />
        Add Business
      </button>

      {mounted && modal ? createPortal(modal, document.body) : null}
    </>
  );
}
