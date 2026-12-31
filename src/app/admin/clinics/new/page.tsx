import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth";
import { ClinicConfigForm } from "@/components/admin/ClinicConfigForm";
import LiquidGlass from "@/components/ui/LiquidGlass";

export const dynamic = "force-dynamic";

export default async function NewClinicPage() {
  await requireSuperAdmin();

  return (
    <div className="space-y-4">
      <Link
        href="/admin"
        className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Clinics
      </Link>
      <LiquidGlass radius={26} bezel={22} depth={30} className="p-5">
        <h1 className="text-xl font-bold text-slate-900">Onboard New Clinic</h1>
        <p className="text-xs text-slate-600">
          Link a Clerk Organization ID to create an isolated clinic tenant.
        </p>
      </LiquidGlass>
      <ClinicConfigForm mode="create" />
    </div>
  );
}
