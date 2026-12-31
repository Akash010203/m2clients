import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import {
  AuthError,
  getSuperAdminIdSet,
  handleApiError,
  requireClinicMember,
} from "@/lib/auth";
import { signCloudinaryUpload } from "@/lib/cloudinary";
import { isLocalPreviewMode } from "@/lib/preview";

export const dynamic = "force-dynamic";

const signRequestSchema = z.object({
  folderType: z.enum(["clinic_logos", "before_after"]),
  clinicId: z.string().uuid().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);
    const parsed = signRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid upload sign request", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (isLocalPreviewMode()) {
      let resolvedClinicId = parsed.data.clinicId;
      if (!resolvedClinicId) {
        return NextResponse.json(
          { error: "clinicId is required" },
          { status: 400 }
        );
      }
      const signed = signCloudinaryUpload({
        folderType: parsed.data.folderType,
        clinicId: resolvedClinicId,
      });
      return NextResponse.json(signed);
    }

    const { userId } = await auth();
    if (!userId) {
      throw new AuthError(401, "Authentication required", "UNAUTHENTICATED");
    }

    let resolvedClinicId = parsed.data.clinicId;
    const isSuperAdmin = getSuperAdminIdSet().has(userId);

    // Allow either Super Admin (for any clinicId) or Clinic Member (strictly their own clinicId)
    if (!isSuperAdmin) {
      const { clinic } = await requireClinicMember();
      if (resolvedClinicId && resolvedClinicId !== clinic.id) {
        throw new AuthError(403, "Cannot sign uploads for another clinic");
      }
      resolvedClinicId = clinic.id;
    }

    if (!resolvedClinicId) {
      return NextResponse.json(
        { error: "clinicId is required" },
        { status: 400 }
      );
    }

    const signed = signCloudinaryUpload({
      folderType: parsed.data.folderType,
      clinicId: resolvedClinicId,
    });

    return NextResponse.json(signed);
  } catch (err) {
    return handleApiError(err);
  }
}
