"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  Dumbbell,
  LayoutDashboard,
  Users,
  CalendarCheck,
  UserPlus,
  ReceiptIndianRupee,
  Layers,
  Wallet,
  Briefcase,
  Settings,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

const GYM_NAV = [
  { href: "/gym", label: "Dashboard", icon: LayoutDashboard },
  { href: "/gym/members", label: "Members", icon: Users },
  { href: "/gym/attendance", label: "Attendance", icon: CalendarCheck },
  { href: "/gym/enquiries", label: "Enquiries", icon: UserPlus },
  { href: "/gym/billing", label: "Billing", icon: ReceiptIndianRupee },
  { href: "/gym/plans", label: "Plans", icon: Layers },
  { href: "/gym/expenses", label: "Expenses", icon: Wallet },
  { href: "/gym/staff", label: "Staff", icon: Briefcase },
  { href: "/gym/settings", label: "Settings", icon: Settings },
] as const;

interface GymShellProps {
  gymName: string;
  city: string;
  isSuperAdmin?: boolean;
  preview: boolean;
  children: React.ReactNode;
}

export function GymShell({
  gymName,
  city,
  isSuperAdmin = false,
  preview,
  children,
}: GymShellProps) {
  const pathname = usePathname();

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
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 text-white shadow-md">
                <Dumbbell className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                  {gymName}
                </p>
                <p className="truncate text-[11px] font-medium text-sky-700">
                  Gym OS • {city}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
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
              {preview ? (
                <span className="glass-pill hidden rounded-full border-amber-300/80 px-2.5 py-1 text-[11px] font-bold text-amber-800 sm:inline-flex" style={{ background: "rgba(255, 251, 235, 0.8)" }}>
                  Preview
                </span>
              ) : (
                <UserButton />
              )}
            </div>
          </div>
        </LiquidGlass>

        <nav
          aria-label="Gym modules"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
        >
          {GYM_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/gym"
                ? pathname === "/gym"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  active
                    ? "inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-3.5 text-xs font-bold text-white shadow-md shadow-blue-500/25"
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
