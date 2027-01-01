import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError, isCurrentUserSuperAdmin } from "@/lib/auth";
import { requireCafeContext } from "@/lib/cafe/auth";
import { isLocalPreviewMode } from "@/lib/preview";
import { CafeShell } from "@/components/cafe/CafeShell";
import LiquidGlass from "@/components/ui/LiquidGlass";

export const dynamic = "force-dynamic";

export default async function CafeLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const preview = isLocalPreviewMode();
  const isSuperAdmin = await isCurrentUserSuperAdmin();

  try {
    const { cafe } = await requireCafeContext("any");
    const reviewsEnabled = cafe.messaging_enabled !== false;
    const posEnabled = Boolean(cafe.management_enabled);
    const cashierEnabled = cafe.cashier_enabled !== false;

    return (
      <CafeShell
        cafeName={cafe.name}
        city={cafe.city}
        slug={cafe.slug}
        reviewsEnabled={reviewsEnabled}
        posEnabled={posEnabled}
        cashierEnabled={cashierEnabled}
        isSuperAdmin={isSuperAdmin}
        preview={preview}
      >
        {children}
      </CafeShell>
    );
  } catch (err) {
    if (err instanceof AuthError && err.status === 401) {
      redirect("/sign-in");
    }
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-4">
        <LiquidGlass radius={30} className="max-w-md p-6 text-center">
          <h1 className="text-lg font-bold text-slate-900">Cafe Suite Unavailable</h1>
          <p className="mt-2 text-sm text-slate-700">
            {err instanceof Error ? err.message : "Switch to a Cafe organization."}
          </p>
          {isSuperAdmin && (
            <div className="mt-4 flex justify-center gap-2">
              <Link
                href="/admin"
                className="inline-flex min-h-[42px] items-center rounded-full bg-gradient-to-b from-amber-500 to-orange-500 px-4 text-xs font-bold text-white shadow-md"
              >
                Founder Admin
              </Link>
            </div>
          )}
        </LiquidGlass>
      </div>
    );
  }
}
