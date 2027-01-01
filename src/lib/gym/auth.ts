import { AuthError, requireClinicMember } from "@/lib/auth";
import {
  PREVIEW_GYM_CLINIC_ID,
  PREVIEW_USER_ID,
  isLocalPreviewMode,
} from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import type { ClinicRow } from "@/lib/types";

export interface GymContext {
  userId: string;
  gym: ClinicRow;
}

/**
 * Guard for all /gym pages and /api/gym/* endpoints.
 * In real mode: verifies Clerk Org membership AND specialty === "gym".
 * In local preview mode: binds cleanly to seeded IronPeak Fitness Bhopal.
 */
export async function requireGymContext(): Promise<GymContext> {
  if (isLocalPreviewMode()) {
    const store = getPreviewStore();
    const gym =
      store.clinics.find(
        (c) => c.id === PREVIEW_GYM_CLINIC_ID && c.specialty === "gym"
      ) ?? store.clinics.find((c) => c.specialty === "gym");
    if (!gym) {
      throw new AuthError(404, "No gym configured in preview mode", "GYM_NOT_FOUND");
    }
    if (!gym.management_enabled) {
      throw new AuthError(
        403,
        "Gym Management OS is turned OFF for this business. Turn it ON in Founder Admin → Configure.",
        "MANAGEMENT_DISABLED"
      );
    }
    return { userId: PREVIEW_USER_ID, gym };
  }

  const { userId, clinic } = await requireClinicMember();
  if (clinic.specialty !== "gym") {
    throw new AuthError(
      403,
      "Gym Management OS is only available for Gym / Fitness accounts",
      "NOT_A_GYM"
    );
  }
  if (!clinic.management_enabled) {
    throw new AuthError(
      403,
      "Gym Management OS is turned OFF for this account. Contact your administrator to enable it.",
      "MANAGEMENT_DISABLED"
    );
  }
  return { userId, gym: clinic };
}
