import Link from "next/link";
import { Camera, Settings2 } from "lucide-react";
import { requireSuperAdmin } from "@/lib/auth";
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { getClinicMonthlyOutboundCount } from "@/lib/whatsapp/dispatcher";
import { usePreviewDataStore } from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import { AddBusinessMenu } from "@/components/admin/AddBusinessMenu";
import { DeleteSampleButton } from "@/components/admin/DeleteSampleButton";
import { QuotaMeter } from "@/components/admin/QuotaMeter";
import LiquidGlass from "@/components/ui/LiquidGlass";
import type { ClinicRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireSuperAdmin();

  let clinicList: ClinicRow[] = [];
  let usageMap = new Map<string, number>();

  if (usePreviewDataStore()) {
    const store = getPreviewStore();
    clinicList = store.clinics;
    usageMap = new Map(
      store.clinics.map((c) => [c.id, store.clinicUsage[c.id] ?? 0])
    );
  } else {
    const admin = getSupabaseAdmin();
    const { data: clinics } = await admin
      .from("clinics")
      .select("*")
      .order("created_at", { ascending: false });

    clinicList = (clinics ?? []) as ClinicRow[];
    const usageEntries = await Promise.all(
      clinicList.map(async (c) => {
        const count = (await getClinicMonthlyOutboundCount(c.id)) ?? 0;
        return [c.id, count] as const;
      })
    );
    usageMap = new Map<string, number>(usageEntries);
  }

  const activeCount = clinicList.filter((c) => c.is_active).length;
  const totalMonthMsgs = Array.from(usageMap.values()).reduce(
    (acc, n) => acc + n,
    0
  );

  return (
    <div className="space-y-6">
      <LiquidGlass
        radius={32}
        bezel={26}
        depth={46}
        zoom={1.09}
        fringe={0.18}
        blur={0.9}
        className="p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Clinic Fleet &amp; Fast2SMS Quota Monitor
            </h1>
            <p className="text-xs text-slate-600">
              Flat ₹2,000/mo plan • 1,500 automated WhatsApp messages/clinic
              included from shared Fast2SMS wallet
            </p>
          </div>

          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Link
              href="/samples"
              className="glass-pill inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-bold text-sky-900 sm:flex-none"
            >
              Live Samples
            </Link>
            <Link
              href="/admin/batch-import"
              className="glass-pill inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-4 text-xs font-bold text-slate-800 sm:flex-none"
            >
              <Camera className="h-4 w-4 text-sky-700" />
              OCR Batch Import
            </Link>
            <AddBusinessMenu />
          </div>
        </div>
      </LiquidGlass>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <LiquidGlass
          interactive
          radius={30}
          bezel={24}
          depth={42}
          zoom={1.09}
          fringe={0.18}
          blur={0.9}
          className="p-5"
        >
          <p className="text-xs font-semibold text-slate-600">Active Businesses</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {activeCount}
          </p>
        </LiquidGlass>
        <LiquidGlass
          interactive
          radius={30}
          bezel={24}
          depth={42}
          zoom={1.09}
          fringe={0.18}
          blur={0.9}
          className="p-5"
        >
          <p className="text-xs font-semibold text-slate-600">
            Estimated MRR (₹2,000/clinic)
          </p>
          <p className="mt-1 text-2xl font-bold text-blue-700">
            ₹{(activeCount * 2000).toLocaleString("en-IN")}
          </p>
        </LiquidGlass>
        <LiquidGlass
          interactive
          radius={30}
          bezel={24}
          depth={42}
          zoom={1.09}
          fringe={0.18}
          blur={0.9}
          className="p-5"
        >
          <p className="text-xs font-semibold text-slate-600">
            Shared Wallet Outbound (This Month)
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {totalMonthMsgs.toLocaleString("en-IN")} msgs
          </p>
        </LiquidGlass>
      </div>

      {/* Clinic Cards */}
      {clinicList.length === 0 ? (
        <LiquidGlass radius={28} className="p-10 text-center">
          <p className="text-sm font-semibold text-slate-700">
            No clinics onboarded yet.
          </p>
          <Link
            href="/admin/clinics/new"
            className="mt-3 inline-flex rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-5 py-2 text-xs font-bold text-white shadow-md"
          >
            Create First Clinic
          </Link>
        </LiquidGlass>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {clinicList.map((clinic) => (
            <LiquidGlass
              key={clinic.id}
              interactive
              radius={32}
              bezel={28}
              depth={46}
              zoom={1.09}
              fringe={0.18}
              blur={0.9}
              className="flex flex-col justify-between gap-4 p-5"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-slate-900">
                      {clinic.name}
                    </h2>
                    <span className="shrink-0 rounded-full border border-white/85 bg-white/60 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-slate-700">
                      {clinic.specialty}
                    </span>
                    {clinic.clerk_org_id?.startsWith("sample_") && (
                      <span className="shrink-0 rounded-full border border-amber-300/80 bg-amber-100/90 px-2.5 py-0.5 text-[10px] font-bold text-amber-800">
                        Sample
                      </span>
                    )}
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        clinic.messaging_enabled !== false && clinic.management_enabled
                          ? "bg-indigo-100 text-indigo-800"
                          : clinic.management_enabled
                            ? "bg-blue-100 text-blue-800"
                            : "bg-emerald-100 text-emerald-800"
                      }`}
                    >
                      {clinic.messaging_enabled !== false && clinic.management_enabled
                        ? "Both Active"
                        : clinic.management_enabled
                          ? "Management Only"
                          : "Messaging Only"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {clinic.doctor_name} • {clinic.city} •{" "}
                    {clinic.messaging_enabled === false
                      ? "Messaging OFF"
                      : clinic.specialty === "cafe"
                        ? "Table QR Only"
                        : clinic.whatsapp_mode === "fast2sms"
                          ? "Fast2SMS Auto • 2-hr Review"
                          : "Manual wa.me • 2-hr Review"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:justify-end">
                  {(() => {
                    const isSample = Boolean(
                      clinic.clerk_org_id?.startsWith("sample_")
                    );
                    const hrefFor = (target: string) =>
                      isSample
                        ? `/api/admin/clinics/${clinic.id}/open-sample?next=${encodeURIComponent(target)}`
                        : target;

                    return (
                      <>
                        {clinic.specialty === "dental" &&
                          clinic.management_enabled && (
                            <Link
                              href={hrefFor("/clinic?niche=dental")}
                              prefetch={false}
                              className="inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-3.5 text-xs font-bold text-white shadow-sm"
                            >
                              Dental OS
                            </Link>
                          )}
                        {clinic.specialty === "vet" &&
                          clinic.management_enabled && (
                            <Link
                              href={hrefFor("/clinic?niche=vet")}
                              prefetch={false}
                              className="inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-b from-emerald-500 to-teal-600 px-3.5 text-xs font-bold text-white shadow-sm"
                            >
                              Vet OS
                            </Link>
                          )}
                        {clinic.specialty === "gym" &&
                          clinic.management_enabled && (
                            <Link
                              href={hrefFor("/gym")}
                              prefetch={false}
                              className="inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-3.5 text-xs font-bold text-white shadow-sm"
                            >
                              Open Gym OS
                            </Link>
                          )}
                        {isSample &&
                          clinic.specialty !== "cafe" &&
                          clinic.messaging_enabled !== false && (
                            <Link
                              href={hrefFor("/desk")}
                              prefetch={false}
                              className="glass-pill inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full px-3.5 text-xs font-bold text-slate-800"
                            >
                              Open Desk
                            </Link>
                          )}
                        {clinic.specialty === "cafe" && (
                          <>
                            {(clinic.messaging_enabled !== false ||
                              clinic.management_enabled ||
                              clinic.cashier_enabled) && (
                              <Link
                                href={hrefFor(
                                  clinic.messaging_enabled !== false
                                    ? "/cafe"
                                    : clinic.management_enabled
                                      ? "/cafe/pos"
                                      : "/cafe/cashier"
                                )}
                                prefetch={false}
                                className="inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full bg-gradient-to-b from-amber-500 to-orange-500 px-3.5 text-xs font-bold text-white shadow-sm"
                              >
                                Open Cafe
                              </Link>
                            )}
                            {clinic.management_enabled && (
                              <Link
                                href={hrefFor("/cafe/pos")}
                                prefetch={false}
                                className="glass-pill inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full px-3.5 text-xs font-bold text-slate-800"
                              >
                                POS
                              </Link>
                            )}
                            {clinic.cashier_enabled && (
                              <Link
                                href={hrefFor("/cafe/cashier")}
                                prefetch={false}
                                className="glass-pill inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full px-3.5 text-xs font-bold text-emerald-800"
                              >
                                Cashier
                              </Link>
                            )}
                            {clinic.slug &&
                              clinic.messaging_enabled !== false && (
                                <a
                                  href={`/r/${clinic.slug}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="glass-pill inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full px-3.5 text-xs font-bold text-amber-800"
                                >
                                  QR Page
                                </a>
                              )}
                          </>
                        )}
                      </>
                    );
                  })()}
                  <Link
                    href={`/admin/clinics/${clinic.id}`}
                    className="glass-pill inline-flex min-h-[38px] items-center justify-center gap-1 whitespace-nowrap rounded-full px-3.5 text-xs font-bold text-slate-800"
                  >
                    <Settings2 className="h-3.5 w-3.5 text-sky-700" />
                    Configure
                  </Link>
                  {clinic.clerk_org_id?.startsWith("sample_") && (
                    <DeleteSampleButton
                      clinicId={clinic.id}
                      clinicName={clinic.name}
                    />
                  )}
                </div>
              </div>

              <QuotaMeter
                used={usageMap.get(clinic.id) ?? 0}
                cap={clinic.monthly_msg_cap}
              />
            </LiquidGlass>
          ))}
        </div>
      )}
    </div>
  );
}
