import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth";
import { ClinicConfigForm } from "@/components/admin/ClinicConfigForm";
import { getNicheLabels } from "@/lib/templates/niche-labels";
import LiquidGlass from "@/components/ui/LiquidGlass";
import type { Specialty } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_SPECIALTIES = new Set<Specialty>([
  "dental",
  "vet",
  "physio",
  "gym",
  "salon",
  "cafe",
]);

export default async function NewClinicPage({
  searchParams,
}: {
  searchParams: Promise<{ specialty?: string }>;
}) {
  await requireSuperAdmin();
  const resolved = await searchParams;
  const requested = resolved.specialty as Specialty | undefined;
  const defaultSpecialty: Specialty =
    requested && VALID_SPECIALTIES.has(requested) ? requested : "dental";
  const niche = getNicheLabels(defaultSpecialty);

  return (
    <div className="space-y-4">
      <Link
        href="/admin"
        className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Businesses
      </Link>
      <LiquidGlass radius={26} bezel={22} depth={30} className="p-5">
        <h1 className="text-xl font-bold text-slate-900">
          Onboard New {niche.specialtyDisplayName}
        </h1>
        <p className="text-xs text-slate-600">
          Link a Clerk Organization ID to create an isolated tenant with{" "}
          {niche.reviewOnly
            ? "static table QR reviews & instant manager WhatsApp alerts (no desk entry)."
            : "desk number entry, automated 2-hr Google review link, recalls, and consent/waiver PDFs."}
        </p>
      </LiquidGlass>
      <ClinicConfigForm mode="create" defaultSpecialty={defaultSpecialty} />
    </div>
  );
}
