"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Coffee,
  Dumbbell,
  Loader2,
  PawPrint,
  Plus,
  Scissors,
  Sparkles,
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
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [creatingSample, setCreatingSample] = useState<Specialty | null>(null);
  const [sampleError, setSampleError] = useState<string | null>(null);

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

  async function handleCreateSample(specialty: Specialty) {
    setCreatingSample(specialty);
    setSampleError(null);
    try {
      const res = await fetch("/api/admin/clinics/sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ specialty }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSampleError(data.error ?? "Failed to create sample business.");
        return;
      }
      setOpen(false);
      router.refresh();
      if (data.clinic?.id) {
        router.push(`/admin/clinics/${data.clinic.id}`);
      }
    } catch {
      setSampleError("Network error creating sample business.");
    } finally {
      setCreatingSample(null);
    }
  }

  const modal = open ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-business-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !creatingSample) setOpen(false);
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
              Create a real client, or click <strong>Add Sample</strong> to seed
              realistic patients, orders, invoices &amp; reviews in the real app
              (deletable in 1 click).
            </p>
          </div>
          <button
            type="button"
            disabled={Boolean(creatingSample)}
            onClick={() => setOpen(false)}
            aria-label="Close picker"
            className="glass-pill flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {sampleError && (
          <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
            {sampleError}
          </div>
        )}

        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {BUSINESS_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isBusy = creatingSample === opt.specialty;
            return (
              <div
                key={opt.specialty}
                style={{ background: "rgba(255, 255, 255, 0.86)" }}
                className="glass-pill flex flex-col justify-between gap-2.5 rounded-2xl p-3.5 text-left"
              >
                <div className="flex items-center gap-3">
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
                </div>
                <div className="flex items-center gap-1.5">
                  <Link
                    href={`/admin/clinics/new?specialty=${opt.specialty}`}
                    onClick={() => setOpen(false)}
                    className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-3 text-[11px] font-bold text-white shadow-sm"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Create
                  </Link>
                  <button
                    type="button"
                    disabled={Boolean(creatingSample)}
                    onClick={() => handleCreateSample(opt.specialty)}
                    className="glass-pill inline-flex min-h-[34px] items-center justify-center gap-1 rounded-full px-3 text-[11px] font-bold text-amber-800 disabled:opacity-60"
                  >
                    {isBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                    )}
                    {isBusy ? "Seeding..." : "Add Sample"}
                  </button>
                </div>
              </div>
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
