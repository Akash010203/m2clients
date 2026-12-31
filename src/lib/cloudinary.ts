import "server-only";
import { v2 as cloudinary } from "cloudinary";

export type AllowedCloudinaryFolderType = "clinic_logos" | "before_after";

/**
 * Strictly validates that a Cloudinary folder matches ONLY whitelisted clinic folders:
 * `clinic_logos/{clinicId}` or `before_after/{clinicId}`.
 * Guarantees patient PDFs or handwritten register photos are NEVER signed for Cloudinary.
 */
export function buildWhitelistedCloudinaryFolder(
  folderType: AllowedCloudinaryFolderType,
  clinicId: string
): string {
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(clinicId)) {
    throw new Error("Invalid clinicId for Cloudinary upload folder");
  }
  if (folderType !== "clinic_logos" && folderType !== "before_after") {
    throw new Error("Disallowed Cloudinary folder type");
  }
  return `${folderType}/${clinicId}`;
}

export function signCloudinaryUpload(params: {
  folderType: AllowedCloudinaryFolderType;
  clinicId: string;
}) {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error("Cloudinary environment variables are not configured");
  }

  const folder = buildWhitelistedCloudinaryFolder(
    params.folderType,
    params.clinicId
  );
  const timestamp = Math.round(Date.now() / 1000);
  const transformation = "c_limit,w_1280,q_auto:good";

  const signature = cloudinary.utils.api_sign_request(
    {
      folder,
      timestamp,
      transformation,
    },
    apiSecret
  );

  return {
    cloudName,
    apiKey,
    folder,
    timestamp,
    transformation,
    signature,
  };
}
