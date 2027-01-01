import { auth } from "@clerk/nextjs/server";
import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { Building2, ShieldAlert } from "lucide-react";
import {
  AuthError,
  getSuperAdminIdSet,
  requireClinicMember,
} from "@/lib/auth";
import { isLocalPreviewMode } from "@/lib/preview";
import { BottomNav } from "@/components/reception/BottomNav";
import LiquidGlass from "@/components/ui/LiquidGlass";

export const dynamic = "force-dynamic";

export default async function ClinicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const preview = isLocalPreviewMode();
  let isSuperAdmin = preview;

  if (!preview) {
    const { userId } = await auth();
    if (!userId) {
      redirect("/sign-in");
    }
    isSuperAdmin = getSuperAdminIdSet().has(userId);
  }

  let clinicContext = null;
  let authErr: AuthError | null = null;

  try {
    clinicContext = await requireClinicMember();
  } catch (err) {
    if (err instanceof AuthError) {
      authErr = err;
    } else {
      throw err;
    }
  }

  if (!clinicContext) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <LiquidGlass
          radius={28}
          bezel={24}
          depth={30}
          className="w-full max-w-md p-6 text-center"
        >
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/15 text-amber-700">
            {authErr?.code === "NO_ORG_SELECTED" ? (
              <Building2 className="h-6 w-6" />
            ) : (
              <ShieldAlert className="h-6 w-6" />
            )}
          </div>
          <h1 className="text-lg font-bold text-slate-900">
            {authErr?.code === "NO_ORG_SELECTED"
              ? "Select Your Clinic"
              : "Clinic Setup Pending"}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {authErr?.message ??
              "Please choose your clinic organization to open the reception desk."}
          </p>
          <div className="mt-5 flex justify-center">
            <OrganizationSwitcher
              hidePersonal
              afterSelectOrganizationUrl="/desk"
              afterCreateOrganizationUrl="/desk"
            />
          </div>
          <div className="mt-6 flex items-center justify-center gap-4 border-t border-white/70 pt-4 text-xs text-slate-600">
            <UserButton afterSignOutUrl="/" />
            {isSuperAdmin && (
              <Link
                href="/admin"
                className="font-semibold text-blue-700 hover:underline"
              >
                Open Founder Admin →
              </Link>
            )}
          </div>
        </LiquidGlass>
      </div>
    );
  }

  const { clinic } = clinicContext;

  if (!preview && clinic.messaging_enabled === false) {
    const mgmtHref =
      clinic.specialty === "gym"
        ? "/gym"
        : clinic.specialty === "dental" || clinic.specialty === "vet"
          ? "/clinic"
          : null;
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-4">
        <LiquidGlass radius={30} className="max-w-md p-6 text-center">
          <h1 className="text-lg font-bold text-slate-900">
            Messaging &amp; Reviews Turned OFF
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            This business is currently on Management System Only mode. Enable Messaging &amp; Reviews in Founder Admin to use /desk recalls.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {clinic.management_enabled && mgmtHref && (
              <Link
                href={mgmtHref}
                className="inline-flex min-h-[42px] items-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md"
              >
                Open Management OS
              </Link>
            )}
            {isSuperAdmin && (
              <Link
                href={`/admin/clinics/${clinic.id}`}
                className="glass-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-xs font-bold text-slate-800"
              >
                Manage Switches
              </Link>
            )}
          </div>
        </LiquidGlass>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] pb-[calc(6.75rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 mx-auto max-w-3xl px-3 pt-[calc(0.625rem+env(safe-area-inset-top))] sm:px-4">
        <LiquidGlass
          radius={999}
          bezel={28}
          depth={46}
          zoom={1.1}
          fringe={0.2}
          blur={0.85}
          className="glass-header"
        >
          <div className="flex h-14 items-center justify-between gap-2 px-3 sm:px-4">
            <div className="flex min-w-0 items-center gap-2">
              {clinic.logo_url ? (
                <Image
                  src={clinic.logo_url}
                  alt={clinic.name}
                  width={34}
                  height={34}
                  unoptimized={
                    !clinic.logo_url.startsWith("https://res.cloudinary.com/")
                  }
                  className="h-8 w-8 shrink-0 rounded-xl border border-white/80 object-cover shadow-sm"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-xs font-bold text-white shadow-sm">
                  {clinic.name.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-slate-900 sm:text-sm">
                  {clinic.name}
                </p>
                <p className="truncate text-[10.5px] font-medium text-blue-700 sm:text-[11px]">
                  {clinic.whatsapp_mode === "fast2sms"
                    ? "Auto WhatsApp Active"
                    : "Manual WA • Hindi & EN"}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {isSuperAdmin && (
                <Link
                  href="/admin"
                  className="glass-pill whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold text-slate-800 sm:px-3 sm:text-xs"
                >
                  Admin
                </Link>
              )}
              {preview ? (
                <span className="glass-pill whitespace-nowrap rounded-full border-amber-300/80 bg-amber-50/75 px-2 py-1 text-[10.5px] font-bold text-amber-800 sm:px-2.5 sm:text-[11px]">
                  Preview
                </span>
              ) : (
                <>
                  <div className="hidden sm:block">
                    <OrganizationSwitcher
                      hidePersonal
                      afterSelectOrganizationUrl="/desk"
                    />
                  </div>
                  <UserButton afterSignOutUrl="/" />
                </>
              )}
            </div>
          </div>
        </LiquidGlass>
      </header>

      <main className="mx-auto max-w-3xl px-3 py-4 sm:px-4 sm:py-6">
        {children}
      </main>

      <BottomNav />
    </div>
  );
}
