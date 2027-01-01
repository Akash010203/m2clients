import { AuthError, requireClinicMember } from "@/lib/auth";
import {
  PREVIEW_CLINIC_ID,
  PREVIEW_USER_ID,
  PREVIEW_VET_CLINIC_ID,
  isLocalPreviewMode,
} from "@/lib/preview";
import { getPreviewStore } from "@/lib/preview-store";
import type { ClinicRow } from "@/lib/types";
import type { ClinicOsSpecialty } from "@/lib/clinic-os/types";

export interface ClinicOsContext {
  userId: string;
  clinic: ClinicRow & { specialty: ClinicOsSpecialty };
}

/**
 * Guard for all /clinic pages and /api/clinic-os/* endpoints.
 * Strictly allows ONLY `dental` and `vet` specialties.
 * In local preview mode, optional `requestedNiche` ("dental" | "vet") switches cleanly
 * between SmileCare Dental Bhopal and Paws & Care Vet Clinic.
 */
export async function requireClinicOsContext(
  requestedNiche?: string | null
): Promise<ClinicOsContext> {
  if (isLocalPreviewMode()) {
    const store = getPreviewStore();
    const targetId =
      requestedNiche === "vet" ? PREVIEW_VET_CLINIC_ID : PREVIEW_CLINIC_ID;
    const clinic =
      store.clinics.find(
        (c) => c.id === targetId && (c.specialty === "dental" || c.specialty === "vet")
      ) ??
      store.clinics.find((c) => c.specialty === "dental" || c.specialty === "vet");
    if (!clinic) {
      throw new AuthError(404, "No Dental or Vet clinic configured in preview", "CLINIC_NOT_FOUND");
    }
    if (!clinic.management_enabled) {
      throw new AuthError(
        403,
        "Clinic Management OS is turned OFF for this business. Turn it ON in Founder Admin → Configure.",
        "MANAGEMENT_DISABLED"
      );
    }
    return {
      userId: PREVIEW_USER_ID,
      clinic: clinic as ClinicRow & { specialty: ClinicOsSpecialty },
    };
  }

  const { userId, clinic } = await requireClinicMember();
  if (clinic.specialty !== "dental" && clinic.specialty !== "vet") {
    throw new AuthError(
      403,
      "Clinic Management OS is available for Dental & Veterinary clinics",
      "NOT_DENTAL_OR_VET"
    );
  }
  if (!clinic.management_enabled) {
    throw new AuthError(
      403,
      "Clinic Management OS is turned OFF for this account. Contact your administrator to enable it.",
      "MANAGEMENT_DISABLED"
    );
  }
  return {
    userId,
    clinic: clinic as ClinicRow & { specialty: ClinicOsSpecialty },
  };
}
