import { AuthError, requireClinicMember } from "@/lib/auth";
import {
  PREVIEW_CAFE_CLINIC_ID,
  PREVIEW_USER_ID,
  isLocalPreviewMode,
} from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import type { ClinicRow } from "@/lib/types";

export type CafeRequiredModule = "any" | "reviews" | "pos" | "cashier";

export interface CafeContext {
  userId: string;
  cafe: ClinicRow;
}

export async function requireCafeContext(
  required: CafeRequiredModule = "any"
): Promise<CafeContext> {
  let userId = PREVIEW_USER_ID;
  let cafe: ClinicRow | undefined;

  if (isLocalPreviewMode()) {
    const store = getPreviewStore();
    cafe =
      store.clinics.find(
        (c) => c.id === PREVIEW_CAFE_CLINIC_ID && c.specialty === "cafe"
      ) ?? store.clinics.find((c) => c.specialty === "cafe");
    if (!cafe) {
      throw new AuthError(404, "No cafe configured in preview mode", "CAFE_NOT_FOUND");
    }
  } else {
    const ctx = await requireClinicMember();
    if (ctx.clinic.specialty !== "cafe") {
      throw new AuthError(
        403,
        "Cafe Suite is only available for Cafe / Restaurant accounts",
        "NOT_A_CAFE"
      );
    }
    userId = ctx.userId;
    cafe = ctx.clinic;
  }

  const reviewsOn = cafe.messaging_enabled !== false;
  const posOn = Boolean(cafe.management_enabled);
  const cashierOn = cafe.cashier_enabled !== false;

  if (required === "reviews" && !reviewsOn) {
    throw new AuthError(
      403,
      "Cafe QR Reviews is turned OFF. Enable it in Founder Admin → Configure.",
      "REVIEWS_DISABLED"
    );
  }
  if (required === "pos" && !posOn) {
    throw new AuthError(
      403,
      "Cafe POS & Kitchen Orders is turned OFF. Enable it in Founder Admin → Configure.",
      "POS_DISABLED"
    );
  }
  if (required === "cashier" && !cashierOn) {
    throw new AuthError(
      403,
      "Cafe Cashier System is turned OFF. Enable it in Founder Admin → Configure.",
      "CASHIER_DISABLED"
    );
  }

  return { userId, cafe };
}
