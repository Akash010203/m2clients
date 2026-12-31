import { redirect } from "next/navigation";
import { AuthError, requireSuperAdmin } from "@/lib/auth";
import { isLocalPreviewMode } from "@/lib/preview";
import { SamplesHub } from "@/components/samples/SamplesHub";

export const dynamic = "force-dynamic";

export default async function SamplesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  if (!isLocalPreviewMode()) {
    try {
      await requireSuperAdmin();
    } catch (err) {
      if (err instanceof AuthError && err.status === 401) {
        redirect("/sign-in");
      }
      redirect("/desk");
    }
  }

  const sp = await searchParams;
  const rawTab = sp.tab;
  const initialTab =
    rawTab === "cafe" || rawTab === "gym" ? rawTab : "overview";

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return <SamplesHub appUrl={appUrl} initialTab={initialTab} />;
}
