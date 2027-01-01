"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  CalendarClock,
  ClipboardPlus,
  LayoutDashboard,
  PawPrint,
  ReceiptIndianRupee,
  Star,
  Stethoscope,
  Users,
  ListChecks,
  UserCog,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";
import type { ClinicOsSpecialty } from "@/lib/clinic-os/types";

interface ClinicShellProps {
  dentalName: string;
  vetName: string;
  dentalCity: string;
  vetCity: string;
  lockedSpecialty: ClinicOsSpecialty;
  isSuperAdmin?: boolean;
  preview: boolean;
  children: React.ReactNode;
}

function ClinicShellInner({
  dentalName,
  vetName,
  dentalCity,
  vetCity,
  lockedSpecialty,
  isSuperAdmin = false,
  preview,
  children,
}: ClinicShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryNiche = searchParams.get("niche");
  const activeNiche: ClinicOsSpecialty = preview
    ? queryNiche === "vet"
      ? "vet"
      : "dental"
    : lockedSpecialty;

  const isVet = activeNiche === "vet";
  const clinicName = isVet ? vetName : dentalName;
  const city = isVet ? vetCity : dentalCity;
  const qs = preview ? `?niche=${activeNiche}` : "";

  const navItems = [
    { href: "/clinic", label: "Dashboard", icon: LayoutDashboard },
    { href: "/clinic/patients", label: isVet ? "Pets & Owners" : "Patients", icon: Users },
    { href: "/clinic/appointments", label: "Appointments", icon: CalendarClock },
    { href: "/clinic/clinical", label: isVet ? "Exam Notes" : "Tooth Chart", icon: ClipboardPlus },
    { href: "/clinic/billing", label: "Billing & Claims", icon: ReceiptIndianRupee },
    { href: "/clinic/procedures", label: "Fee Codes", icon: ListChecks },
    { href: "/clinic/staff", label: isVet ? "Vets & Staff" : "Doctors & Staff", icon: UserCog },
    { href: "/clinic/reviews", label: "Quality Reviews", icon: Star },
  ];

  const switchNiche = (next: ClinicOsSpecialty) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("niche", next);
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="min-h-[100dvh] pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 mx-auto max-w-6xl space-y-2 px-3 pt-[calc(0.625rem+env(safe-area-inset-top))] sm:px-4 print:hidden">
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
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-md ${
                  isVet
                    ? "bg-gradient-to-b from-emerald-500 to-teal-600"
                    : "bg-gradient-to-b from-sky-500 to-blue-600"
                }`}
              >
                {isVet ? <PawPrint className="h-4 w-4" /> : <Stethoscope className="h-4 w-4" />}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                  {clinicName}
                </p>
                <p
                  className={`truncate text-[11px] font-medium ${
                    isVet ? "text-emerald-700" : "text-sky-700"
                  }`}
                >
                  {isVet ? "Vet Clinic OS" : "Dental Clinic OS"} • {city}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {preview && (
                <div className="flex rounded-full border border-white/90 bg-white/55 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => switchNiche("dental")}
                    className={`min-h-[30px] rounded-full px-2.5 transition ${
                      !isVet
                        ? "bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-sm"
                        : "text-slate-700"
                    }`}
                  >
                    Dental
                  </button>
                  <button
                    type="button"
                    onClick={() => switchNiche("vet")}
                    className={`min-h-[30px] rounded-full px-2.5 transition ${
                      isVet
                        ? "bg-gradient-to-b from-emerald-500 to-teal-600 text-white shadow-sm"
                        : "text-slate-700"
                    }`}
                  >
                    Vet
                  </button>
                </div>
              )}
              <Link
                href="/desk"
                className="glass-pill hidden min-h-[36px] items-center rounded-full px-3 text-xs font-bold text-slate-800 sm:inline-flex"
              >
                Desk
              </Link>
              {isSuperAdmin && (
                <Link
                  href="/admin"
                  className="glass-pill inline-flex min-h-[36px] items-center rounded-full px-3 text-xs font-bold text-slate-800"
                >
                  Admin
                </Link>
              )}
              {!preview && <UserButton />}
            </div>
          </div>
        </LiquidGlass>

        <nav
          aria-label="Clinic OS modules"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/clinic"
                ? pathname === "/clinic"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={`${item.href}${qs}`}
                className={
                  active
                    ? `inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-white shadow-md ${
                        isVet
                          ? "bg-gradient-to-b from-emerald-500 to-teal-600 shadow-emerald-500/25"
                          : "bg-gradient-to-b from-sky-500 to-blue-600 shadow-blue-500/25"
                      }`
                    : "glass-pill inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-bold text-slate-800"
                }
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-4 sm:px-4 sm:py-6">
        {children}
      </main>
    </div>
  );
}

export function ClinicShell(props: ClinicShellProps) {
  return (
    <Suspense fallback={<div className="min-h-[100dvh]" />}>
      <ClinicShellInner {...props} />
    </Suspense>
  );
}
