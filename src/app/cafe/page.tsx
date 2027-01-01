import Link from "next/link";
import { redirect } from "next/navigation";
import { Coffee, ExternalLink, Sparkles } from "lucide-react";
import { AuthError, requireClinicMember } from "@/lib/auth";
import { PREVIEW_CAFE_CLINIC_ID, isLocalPreviewMode } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import { CafeQrReviewsList } from "@/components/admin/CafeQrReviewsList";
import { PrintableQrGenerator } from "@/components/admin/PrintableQrGenerator";
import LiquidGlass from "@/components/ui/LiquidGlass";
import type { ClinicRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CafeDashboardPage() {
  const preview = isLocalPreviewMode();
  let cafe: ClinicRow | null = null;

  try {
    if (preview) {
      const store = getPreviewStore();
      cafe =
        store.clinics.find(
          (c) => c.id === PREVIEW_CAFE_CLINIC_ID && c.specialty === "cafe"
        ) ??
        store.clinics.find((c) => c.specialty === "cafe") ??
        null;
      if (!cafe) {
        throw new AuthError(404, "No cafe configured in preview mode", "CAFE_NOT_FOUND");
      }
    } else {
      const ctx = await requireClinicMember();
      if (ctx.clinic.specialty !== "cafe") {
        throw new AuthError(
          403,
          "Cafe Frontend is only available for Cafe / Restaurant accounts",
          "NOT_A_CAFE"
        );
      }
      cafe = ctx.clinic;
    }
    if (cafe.messaging_enabled === false) {
      throw new AuthError(
        403,
        "Cafe QR Reviews is turned OFF for this business. Turn it ON in Founder Admin → Configure.",
        "MESSAGING_DISABLED"
      );
    }
  } catch (err) {
    if (err instanceof AuthError && err.status === 401) {
      redirect("/sign-in");
    }
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-4">
        <LiquidGlass radius={30} className="max-w-md p-6 text-center">
          <h1 className="text-lg font-bold text-slate-900">Cafe Frontend Unavailable</h1>
          <p className="mt-2 text-sm text-slate-700">
            {err instanceof Error
              ? err.message
              : "Switch to a Cafe / Restaurant organization to view this dashboard."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link
              href="/desk"
              className="glass-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-xs font-bold text-slate-800"
            >
              Reception Desk
            </Link>
            <Link
              href="/admin"
              className="inline-flex min-h-[42px] items-center rounded-full bg-gradient-to-b from-amber-500 to-orange-500 px-4 text-xs font-bold text-white shadow-md"
            >
              Founder Admin
            </Link>
          </div>
        </LiquidGlass>
      </div>
    );
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.URL ||
    "http://localhost:3000";

  return (
    <div className="min-h-[100dvh] pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 mx-auto max-w-5xl px-3 pt-[calc(0.625rem+env(safe-area-inset-top))] sm:px-4">
        <LiquidGlass
          radius={999}
          bezel={28}
          depth={46}
          zoom={1.1}
          fringe={0.2}
          blur={0.85}
          className="glass-header"
        >
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-white shadow-md">
                <Coffee className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                  {cafe.name}
                </p>
                <p className="truncate text-[11px] font-medium text-amber-700">
                  Cafe Frontend • {cafe.city}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {cafe.slug && (
                <a
                  href={`/r/${cafe.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-gradient-to-b from-amber-500 to-orange-500 px-3 text-xs font-bold text-white shadow-sm"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Customer</span> QR
                </a>
              )}
              <Link
                href="/admin"
                className="glass-pill inline-flex min-h-[36px] items-center rounded-full px-3 text-xs font-bold text-slate-800"
              >
                Admin
              </Link>
              {preview && (
                <span
                  className="glass-pill hidden rounded-full border-amber-300/80 px-2.5 py-1 text-[11px] font-bold text-amber-800 sm:inline-flex"
                  style={{ background: "rgba(255, 251, 235, 0.8)" }}
                >
                  Preview
                </span>
              )}
            </div>
          </div>
        </LiquidGlass>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-3 py-5 sm:px-4 sm:py-6">
        <LiquidGlass
          radius={30}
          bezel={24}
          depth={42}
          zoom={1.09}
          fringe={0.17}
          blur={0.9}
          className="p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Table QR Reviews &amp; Owner Dashboard
              </h1>
              <p className="mt-0.5 text-xs text-slate-600">
                Zero staff entry • 4–5★ routed to Google Reviews • 1–3★ alerts{" "}
                <strong>{cafe.doctor_name}</strong> (+91 {cafe.doctor_whatsapp})
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {preview && (
                <Link
                  href="/samples?tab=cafe"
                  className="glass-pill inline-flex min-h-[42px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-amber-800"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Try Simulator
                </Link>
              )}
              {cafe.slug && (
                <a
                  href={`/r/${cafe.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-gradient-to-b from-amber-500 to-orange-500 px-4 text-xs font-bold text-white shadow-md"
                >
                  <ExternalLink className="h-4 w-4" />
                  Open Guest Page (/r/{cafe.slug})
                </a>
              )}
            </div>
          </div>
        </LiquidGlass>

        <CafeQrReviewsList
          endpoint="/api/cafe/reviews"
          title="Live Table QR Reviews & Manager Alerts"
        />

        <PrintableQrGenerator
          slug={cafe.slug}
          businessName={cafe.name}
          city={cafe.city}
          logoUrl={cafe.logo_url}
          appUrl={appUrl}
        />
      </main>
    </div>
  );
}
