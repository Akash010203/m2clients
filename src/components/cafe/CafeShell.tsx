"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton } from "@clerk/nextjs";
import {
  Banknote,
  ChefHat,
  Coffee,
  ExternalLink,
  Gift,
  LayoutGrid,
  ShoppingBag,
  Star,
  UtensilsCrossed,
} from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

interface CafeShellProps {
  cafeName: string;
  city: string;
  slug: string | null;
  reviewsEnabled: boolean;
  posEnabled: boolean;
  cashierEnabled: boolean;
  isSuperAdmin?: boolean;
  preview: boolean;
  children: React.ReactNode;
}

export function CafeShell({
  cafeName,
  city,
  slug,
  reviewsEnabled,
  posEnabled,
  cashierEnabled,
  isSuperAdmin = false,
  preview,
  children,
}: CafeShellProps) {
  const pathname = usePathname();

  const navItems = [
    ...(reviewsEnabled ? [{ href: "/cafe", label: "QR Reviews", icon: Star }] : []),
    ...(posEnabled ? [{ href: "/cafe/pos", label: "POS", icon: ShoppingBag }] : []),
    ...(posEnabled ? [{ href: "/cafe/kitchen", label: "Kitchen", icon: ChefHat }] : []),
    ...(cashierEnabled ? [{ href: "/cafe/cashier", label: "Cashier", icon: Banknote }] : []),
    ...(posEnabled ? [{ href: "/cafe/menu", label: "Menu", icon: UtensilsCrossed }] : []),
    ...(posEnabled ? [{ href: "/cafe/tables", label: "Tables", icon: LayoutGrid }] : []),
    ...(posEnabled ? [{ href: "/cafe/loyalty", label: "Loyalty", icon: Gift }] : []),
  ];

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
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-amber-500 to-orange-600 text-white shadow-md">
                <Coffee className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                  {cafeName}
                </p>
                <p className="truncate text-[11px] font-medium text-amber-700">
                  Cafe Suite • {city}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {slug && reviewsEnabled && (
                <a
                  href={`/r/${slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-gradient-to-b from-amber-500 to-orange-500 px-3 text-xs font-bold text-white shadow-sm"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Guest</span> QR
                </a>
              )}
              {isSuperAdmin && (
                <Link
                  href="/admin"
                  className="glass-pill inline-flex min-h-[36px] items-center rounded-full px-3 text-xs font-bold text-slate-800"
                >
                  Admin
                </Link>
              )}
              {preview ? (
                <span
                  className="glass-pill hidden rounded-full border-amber-300/80 px-2.5 py-1 text-[11px] font-bold text-amber-800 sm:inline-flex"
                  style={{ background: "rgba(255, 251, 235, 0.8)" }}
                >
                  Preview
                </span>
              ) : (
                <UserButton />
              )}
            </div>
          </div>
        </LiquidGlass>

        <nav
          aria-label="Cafe suite modules"
          className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/cafe"
                ? pathname === "/cafe"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={
                  active
                    ? "inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-b from-amber-500 to-orange-600 px-3.5 text-xs font-bold text-white shadow-md shadow-amber-500/25"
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
