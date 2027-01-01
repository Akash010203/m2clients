import Link from "next/link";
import { ExternalLink, Sparkles } from "lucide-react";
import { requireCafeContext } from "@/lib/cafe/auth";
import { isLocalPreviewMode } from "@/lib/preview";
import { CafeQrReviewsList } from "@/components/admin/CafeQrReviewsList";
import { PrintableQrGenerator } from "@/components/admin/PrintableQrGenerator";
import LiquidGlass from "@/components/ui/LiquidGlass";

export const dynamic = "force-dynamic";

export default async function CafeReviewsPage() {
  const preview = isLocalPreviewMode();
  const { cafe } = await requireCafeContext("any");

  if (cafe.messaging_enabled === false) {
    return (
      <LiquidGlass radius={30} className="p-6 text-center">
        <h1 className="text-lg font-bold text-slate-900">
          QR Reviews Turned OFF
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Turn on <strong>Cafe Table QR Reviews</strong> in Founder Admin → Configure to use this module.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {cafe.management_enabled && (
            <Link
              href="/cafe/pos"
              className="inline-flex min-h-[42px] items-center rounded-full bg-gradient-to-b from-amber-500 to-orange-500 px-4 text-xs font-bold text-white shadow-md"
            >
              Open Cafe POS
            </Link>
          )}
          {cafe.cashier_enabled !== false && (
            <Link
              href="/cafe/cashier"
              className="glass-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-xs font-bold text-slate-800"
            >
              Open Cashier Desk
            </Link>
          )}
        </div>
      </LiquidGlass>
    );
  }

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.URL ||
    "http://localhost:3000";

  return (
    <div className="space-y-5">
      <LiquidGlass radius={30} bezel={24} depth={42} zoom={1.09} fringe={0.17} blur={0.9} className="p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              1. Table QR Reviews &amp; Standee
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
                Open /r/{cafe.slug}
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
    </div>
  );
}
