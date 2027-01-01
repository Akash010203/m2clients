import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError, isCurrentUserSuperAdmin } from "@/lib/auth";
import { requireClinicOsContext } from "@/lib/clinic-os/auth";
import {
  PREVIEW_CLINIC_ID,
  PREVIEW_VET_CLINIC_ID,
  isLocalPreviewMode,
} from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import { ClinicShell } from "@/components/clinic-os/ClinicShell";
import LiquidGlass from "@/components/ui/LiquidGlass";

export const dynamic = "force-dynamic";

export default async function ClinicOsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const preview = isLocalPreviewMode();

  if (preview) {
    const store = getPreviewStore();
    const dental = store.clinics.find((c) => c.id === PREVIEW_CLINIC_ID);
    const vet = store.clinics.find((c) => c.id === PREVIEW_VET_CLINIC_ID);
    return (
      <ClinicShell
        dentalName={dental?.name ?? "SmileCare Dental Bhopal"}
        vetName={vet?.name ?? "Paws & Care Vet Clinic"}
        dentalCity={dental?.city ?? "Bhopal"}
        vetCity={vet?.city ?? "Bhopal"}
        lockedSpecialty="dental"
        isSuperAdmin
        preview
      >
        {children}
      </ClinicShell>
    );
  }

  const isSuperAdmin = await isCurrentUserSuperAdmin();
  let clinicName = "Clinic OS";
  let city = "Bhopal";
  let lockedSpecialty: "dental" | "vet" = "dental";

  try {
    const ctx = await requireClinicOsContext();
    clinicName = ctx.clinic.name;
    city = ctx.clinic.city;
    lockedSpecialty = ctx.clinic.specialty;
  } catch (err) {
    if (err instanceof AuthError && err.status === 401) {
      redirect("/sign-in");
    }
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-4">
        <LiquidGlass radius={30} className="max-w-md p-6 text-center">
          <h1 className="text-lg font-bold text-slate-900">
            Clinic OS Unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            {err instanceof Error
              ? err.message
              : "Switch to a Dental or Veterinary organization to open Clinic OS."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link
              href="/desk"
              className="glass-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-xs font-bold text-slate-800"
            >
              Reception Desk
            </Link>
            {isSuperAdmin && (
              <Link
                href="/admin"
                className="inline-flex min-h-[42px] items-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md"
              >
                Founder Admin
              </Link>
            )}
          </div>
        </LiquidGlass>
      </div>
    );
  }

  return (
    <ClinicShell
      dentalName={clinicName}
      vetName={clinicName}
      dentalCity={city}
      vetCity={city}
      lockedSpecialty={lockedSpecialty}
      isSuperAdmin={isSuperAdmin}
      preview={false}
    >
      {children}
    </ClinicShell>
  );
}
