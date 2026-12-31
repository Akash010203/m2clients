import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getClinicMonthlyOutboundCount } from "@/lib/whatsapp/dispatcher";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import { isUuid } from "@/lib/validation";
import { CafeQrReviewsList } from "@/components/admin/CafeQrReviewsList";
import { ClinicConfigForm } from "@/components/admin/ClinicConfigForm";
import { PrintableQrGenerator } from "@/components/admin/PrintableQrGenerator";
import { QuotaMeter } from "@/components/admin/QuotaMeter";
import LiquidGlass from "@/components/ui/LiquidGlass";
import type { ClinicRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function EditClinicPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireSuperAdmin();
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }

  let clinicRow: ClinicRow | null = null;
  let used = 0;

  if (usePreviewDataStore()) {
    const store = getPreviewStore();
    clinicRow = store.clinics.find((c) => c.id === id) ?? null;
    if (!clinicRow) notFound();
    used = store.clinicUsage[clinicRow.id] ?? 0;
  } else {
    const admin = getSupabaseAdmin();
    const { data: clinic } = await admin
      .from("clinics")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!clinic) {
      notFound();
    }

    clinicRow = clinic as ClinicRow;
    used = (await getClinicMonthlyOutboundCount(clinicRow.id)) ?? 0;
  }

  return (
    <div className="space-y-5">
      <Link
        href="/admin"
        className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold text-slate-800"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Clinics
      </Link>

      <LiquidGlass radius={26} bezel={22} depth={30} className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{clinicRow.name}</h1>
            <p className="text-xs text-slate-600">
              Clerk Org: <code>{clinicRow.clerk_org_id}</code>
            </p>
          </div>
          <div className="w-full max-w-xs">
            <QuotaMeter used={used} cap={clinicRow.monthly_msg_cap} />
          </div>
        </div>
      </LiquidGlass>

      <ClinicConfigForm mode="edit" initialClinic={clinicRow} />

      {clinicRow.specialty === "cafe" && (
        <>
          <PrintableQrGenerator
            slug={clinicRow.slug}
            businessName={clinicRow.name}
            city={clinicRow.city}
            logoUrl={clinicRow.logo_url}
            appUrl={
              process.env.NEXT_PUBLIC_APP_URL ||
              process.env.URL ||
              "http://localhost:3000"
            }
          />
          <CafeQrReviewsList
            endpoint={`/api/admin/clinics/${clinicRow.id}/qr-reviews`}
          />
        </>
      )}
    </div>
  );
}
