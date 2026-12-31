import Link from "next/link";
import { redirect } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import { Building2, Camera, Plus, ShieldCheck } from "lucide-react";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { isLocalPreviewMode } from "@/lib/preview";
import LiquidGlass from "@/components/ui/LiquidGlass";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const preview = isLocalPreviewMode();
  try {
    await requireSuperAdmin();
  } catch (err) {
    if (err instanceof AuthError && err.status === 401) {
      redirect("/sign-in");
    }
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <LiquidGlass radius={30} className="max-w-md p-6 text-center">
          <h1 className="text-lg font-bold text-slate-900">
            Super Admin Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            Your Clerk user ID is not listed in{" "}
            <code className="rounded bg-white/70 px-1.5 py-0.5 text-xs">
              SUPER_ADMIN_CLERK_IDS
            </code>
            .
          </p>
          <Link
            href="/desk"
            className="mt-4 inline-flex rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-md"
          >
            Back to Reception Desk
          </Link>
        </LiquidGlass>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 mx-auto max-w-6xl space-y-2 px-3 pt-[calc(0.625rem+env(safe-area-inset-top))] sm:px-4">
        <LiquidGlass
          radius={999}
          bezel={28}
          depth={46}
          zoom={1.1}
          fringe={0.2}
          blur={0.85}
          className="glass-header"
        >
          <div className="flex h-14 items-center justify-between px-4">
            <div className="flex items-center gap-6">
              <Link
                href="/admin"
                className="flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900"
              >
                <ShieldCheck className="h-5 w-5 text-sky-600" />
                Founder Admin
              </Link>

              <nav className="hidden items-center gap-2 text-xs font-bold text-slate-700 sm:flex">
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-white/60 hover:text-slate-900"
                >
                  <Building2 className="h-3.5 w-3.5 text-sky-600" />
                  Clinics &amp; Quotas
                </Link>
                <Link
                  href="/admin/clinics/new"
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-white/60 hover:text-slate-900"
                >
                  <Plus className="h-3.5 w-3.5 text-sky-600" />
                  Add Business
                </Link>
                <Link
                  href="/admin/batch-import"
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 transition hover:bg-white/60 hover:text-slate-900"
                >
                  <Camera className="h-3.5 w-3.5 text-sky-600" />
                  Register OCR Import
                </Link>
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              <Link
                href="/desk"
                className="glass-pill rounded-full px-3 py-1 text-xs font-bold text-slate-800"
              >
                Reception UI
              </Link>
              {preview ? (
                <span className="glass-pill rounded-full border-amber-300/80 bg-amber-50/75 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                  Preview
                </span>
              ) : (
                <UserButton afterSignOutUrl="/" />
              )}
            </div>
          </div>
        </LiquidGlass>
        <div className="flex items-center gap-2 overflow-x-auto pb-0.5 sm:hidden">
          <Link
            href="/admin"
            className="glass-pill inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold text-slate-800"
          >
            <Building2 className="h-3.5 w-3.5 text-sky-600" />
            Clinics
          </Link>
          <Link
            href="/admin/clinics/new"
            className="glass-pill inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold text-slate-800"
          >
            <Plus className="h-3.5 w-3.5 text-sky-600" />
            Add Business
          </Link>
          <Link
            href="/admin/batch-import"
            className="glass-pill inline-flex shrink-0 items-center gap-1 rounded-full px-3.5 py-1.5 text-xs font-bold text-slate-800"
          >
            <Camera className="h-3.5 w-3.5 text-sky-600" />
            OCR Import
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-5 sm:px-4 sm:py-6">{children}</main>
    </div>
  );
}
