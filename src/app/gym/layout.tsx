import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthError, isCurrentUserSuperAdmin } from "@/lib/auth";
import { requireGymContext } from "@/lib/gym/auth";
import { isLocalPreviewMode } from "@/lib/preview";
import { GymShell } from "@/components/gym/GymShell";
import LiquidGlass from "@/components/ui/LiquidGlass";

export const dynamic = "force-dynamic";

export default async function GymLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const preview = isLocalPreviewMode();
  const isSuperAdmin = await isCurrentUserSuperAdmin();

  let gymName = "Gym OS";
  let city = "Bhopal";

  try {
    const ctx = await requireGymContext();
    gymName = ctx.gym.name;
    city = ctx.gym.city;
  } catch (err) {
    if (err instanceof AuthError && err.status === 401) {
      redirect("/sign-in");
    }
    return (
      <div className="flex min-h-[100dvh] items-center justify-center px-4">
        <LiquidGlass radius={30} className="max-w-md p-6 text-center">
          <h1 className="text-lg font-bold text-slate-900">
            Gym OS Unavailable
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            {err instanceof Error
              ? err.message
              : "Switch to a Gym / Fitness organization to access Gym Management OS."}
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <Link
              href="/desk"
              className="glass-pill inline-flex min-h-[42px] items-center rounded-full px-4 text-xs font-bold text-slate-800"
            >
              Reception Desk
            </Link>
            {isSuperAdmin && (
              <Link
                href="/admin"
                className="inline-flex min-h-[42px] items-center rounded-full bg-gradient-to-b from-sky-500 to-blue-600 px-4 text-xs font-bold text-white shadow-md"
              >
                Founder Admin
              </Link>
            )}
          </div>
        </LiquidGlass>
      </div>
    );
  }

  return (
    <GymShell
      gymName={gymName}
      city={city}
      isSuperAdmin={isSuperAdmin}
      preview={preview}
    >
      {children}
    </GymShell>
  );
}
