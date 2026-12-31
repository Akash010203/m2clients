"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PlusCircle, CalendarClock, FileText } from "lucide-react";
import LiquidGlass from "@/components/ui/LiquidGlass";

const TABS = [
  { href: "/desk", label: "+ Add Patient", icon: PlusCircle },
  { href: "/due", label: "Due Today", icon: CalendarClock },
  { href: "/history", label: "History / PDFs", icon: FileText },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <div className="pointer-events-none fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md pb-[env(safe-area-inset-bottom)]">
      <LiquidGlass
        radius={999}
        bezel={28}
        depth={46}
        zoom={1.1}
        fringe={0.2}
        blur={0.85}
        className="glass-bottom pointer-events-auto"
      >
        <nav aria-label="Reception navigation" className="grid grid-cols-3 gap-0.5 px-1.5 py-1.5 sm:gap-1 sm:px-2">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex min-h-[50px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1.5 py-1.5 text-[10.5px] font-bold transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] active:scale-[0.95] sm:min-h-[52px] sm:px-2 sm:text-[11px] ${
                  active
                    ? "bg-white/65 text-blue-700 shadow-[inset_1.5px_1.5px_1px_rgba(255,255,255,0.95),0_4px_14px_rgba(56,189,248,0.18)]"
                    : "text-slate-700 hover:bg-white/35 hover:text-slate-900"
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${active ? "stroke-[2.5]" : "stroke-[1.75]"}`}
                />
                <span className="max-w-full truncate whitespace-nowrap">{label}</span>
              </Link>
            );
          })}
        </nav>
      </LiquidGlass>
    </div>
  );
}
