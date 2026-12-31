import { requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import { RegisterOcrImporter } from "@/components/admin/RegisterOcrImporter";
import LiquidGlass from "@/components/ui/LiquidGlass";
import type { ClinicRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function BatchImportPage() {
  await requireSuperAdmin();
  let clinics: Pick<ClinicRow, "id" | "name" | "specialty">[] = [];

  if (usePreviewDataStore()) {
    clinics = getPreviewStore()
      .clinics.filter((c) => c.is_active)
      .map((c) => ({ id: c.id, name: c.name, specialty: c.specialty }));
  } else {
    const admin = getSupabaseAdmin();
    const { data } = await admin
      .from("clinics")
      .select("id, name, specialty")
      .eq("is_active", true)
      .order("name", { ascending: true });
    clinics = (data ?? []) as Pick<ClinicRow, "id" | "name" | "specialty">[];
  }

  return (
    <div className="space-y-4">
      <LiquidGlass radius={26} bezel={22} depth={30} className="p-5">
        <h1 className="text-xl font-bold text-slate-900">
          Saturday Register-Photo OCR Batch Importer
        </h1>
        <p className="text-xs text-slate-600">
          Upload a handwritten clinic register photo or paste CSV → verify
          highlighted low-confidence rows → confirm to save.
        </p>
      </LiquidGlass>

      <RegisterOcrImporter clinics={clinics} />
    </div>
  );
}
