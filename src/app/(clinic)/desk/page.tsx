import { requireClinicMember } from "@/lib/auth";
import { QuickAddForm } from "@/components/reception/QuickAddForm";

export const dynamic = "force-dynamic";

export default async function DeskPage() {
  const { clinic } = await requireClinicMember();

  return (
    <QuickAddForm
      specialty={clinic.specialty}
      whatsappMode={clinic.whatsapp_mode}
    />
  );
}
