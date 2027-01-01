import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { CalendarCheck2, ShieldCheck, Star, ArrowRight } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import { isCurrentUserSuperAdmin } from "@/lib/auth";
import {
  PREVIEW_CAFE_SLUG,
  PREVIEW_CONSENT_TOKEN,
  PREVIEW_FEEDBACK_TOKEN,
  isLocalPreviewMode,
} from "@/lib/preview";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const preview = isLocalPreviewMode();

  if (!preview) {
    const { userId } = await auth();
    if (userId) {
      const superAdmin = await isCurrentUserSuperAdmin();
      redirect(superAdmin ? "/admin" : "/desk");
    }
  }

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center px-3 py-8 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(2rem+env(safe-area-inset-top))] sm:px-4 sm:py-12">
      <LiquidGlass
        radius={36}
        bezel={30}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="w-full max-w-xl p-6 sm:p-8"
      >
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/55 px-3 py-1 text-xs font-semibold text-sky-900 shadow-sm">
          Dental • Veterinary • Physiotherapy
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Clinic Recall &amp; Consent OS
        </h1>
        <p className="mt-2 text-sm text-slate-700">
          Zero-friction post-visit recalls, DPDP zero-OTP digital consent PDFs,
          and smart 5-star Google review routing built for clinic receptionists.
        </p>

        <div className="mt-6 space-y-3">
          <LiquidGlass
            interactive
            radius={26}
            bezel={22}
            depth={38}
            zoom={1.08}
            fringe={0.16}
            blur={0.85}
            className="p-3.5"
          >
            <div className="flex items-start gap-3">
              <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" />
              <div className="text-sm">
                <p className="font-semibold text-slate-900">
                  10-Second Reception Entry
                </p>
                <p className="text-slate-700">
                  Automated 7d / 2d / Day-0 / +3d WhatsApp recalls for crowns,
                  vaccines, and physio sessions.
                </p>
              </div>
            </div>
          </LiquidGlass>

          <LiquidGlass
            interactive
            radius={26}
            bezel={22}
            depth={38}
            zoom={1.08}
            fringe={0.16}
            blur={0.85}
            className="p-3.5"
          >
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
              <div className="text-sm">
                <p className="font-semibold text-slate-900">
                  Zero-OTP Digital Consent PDFs
                </p>
                <p className="text-slate-700">
                  Counter QR finger-signature or 1-tap WhatsApp Quick Reply —
                  never asks patients for OTPs.
                </p>
              </div>
            </div>
          </LiquidGlass>

          <LiquidGlass
            interactive
            radius={26}
            bezel={22}
            depth={38}
            zoom={1.08}
            fringe={0.16}
            blur={0.85}
            className="p-3.5"
          >
            <div className="flex items-start gap-3">
              <Star className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
              <div className="text-sm">
                <p className="font-semibold text-slate-900">
                  Smart 5-Star Review Router
                </p>
                <p className="text-slate-700">
                  4–5★ routed to Google Reviews; 1–3★ alerts the doctor
                  privately on WhatsApp.
                </p>
              </div>
            </div>
          </LiquidGlass>
        </div>

        {preview ? (
          <div className="mt-8 space-y-3">
            <div className="rounded-2xl border border-amber-300/80 bg-amber-50/75 px-3.5 py-2 text-xs font-semibold text-amber-900 backdrop-blur-md">
              Local Preview Mode — Login switched off so you can inspect every
              frontend &amp; backend screen.
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Link
                href="/samples"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:scale-[1.03] active:scale-[0.97] sm:col-span-2"
              >
                Live Samples &amp; How It Works
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/samples?tab=cafe"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-amber-800"
              >
                Cafe Sample + Standee QR
              </Link>
              <Link
                href="/samples?tab=gym"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-blue-800"
              >
                Gym OS Sample Walkthrough
              </Link>
              <Link
                href="/desk"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full px-4 text-xs font-bold text-slate-800"
              >
                Open Reception Desk
              </Link>
              <Link
                href="/admin"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-slate-900/90 px-4 text-xs font-bold text-white shadow-lg shadow-slate-900/20 backdrop-blur-md transition hover:scale-[1.03] active:scale-[0.97]"
              >
                Open Founder Admin
              </Link>
              <Link
                href="/due"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-slate-800"
              >
                Due Today Queue
              </Link>
              <Link
                href="/history"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-slate-800"
              >
                History &amp; Consent PDFs
              </Link>
              <Link
                href="/admin/batch-import"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-slate-800"
              >
                OCR Batch Import
              </Link>
              <Link
                href={`/c/${PREVIEW_CONSENT_TOKEN}`}
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-slate-800"
              >
                Zero-OTP Consent Page
              </Link>
              <Link
                href={`/f/${PREVIEW_FEEDBACK_TOKEN}`}
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-slate-800"
              >
                5-Star Feedback Router
              </Link>
              <Link
                href={`/r/${PREVIEW_CAFE_SLUG}`}
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-sky-900"
              >
                Cafe Static QR (/r/slug)
              </Link>
              <Link
                href="/gym"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-blue-800"
              >
                Gym Management OS (/gym)
              </Link>
              <Link
                href="/clinic?niche=dental"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-sky-800"
              >
                Dental Clinic OS (/clinic)
              </Link>
              <Link
                href="/clinic?niche=vet"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-emerald-800"
              >
                Vet Clinic OS (/clinic?niche=vet)
              </Link>
              <a
                href="/api/health"
                target="_blank"
                rel="noopener noreferrer"
                className="glass-pill inline-flex min-h-[44px] items-center justify-center rounded-full px-4 text-xs font-bold text-teal-800"
              >
                Backend /api/health
              </a>
            </div>
          </div>
        ) : (
          <div className="mt-8 space-y-3">
            <Link
              href="/demo"
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition hover:scale-[1.02] active:scale-[0.98]"
            >
              Open Live Pitch Demo (No Login)
              <ArrowRight className="h-4 w-4" />
            </Link>
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <Link
                href="/sign-in"
                className="glass-pill inline-flex min-h-[46px] flex-1 items-center justify-center rounded-full px-5 text-sm font-semibold text-slate-800"
              >
                Staff / Founder Sign In
              </Link>
              <Link
                href="/sign-up"
                className="glass-pill inline-flex min-h-[46px] flex-1 items-center justify-center rounded-full px-5 text-sm font-semibold text-slate-800"
              >
                Create Account
              </Link>
            </div>
          </div>
        )}
      </LiquidGlass>
    </main>
  );
}
