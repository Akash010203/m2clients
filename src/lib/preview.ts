// Local preview flag (STRICTLY disabled in production builds).
// Only active when NODE_ENV !== "production" AND LOCAL_PREVIEW_NO_AUTH === "true".

export const PREVIEW_CLINIC_ID = "00000000-0000-4000-8000-000000000001";
export const PREVIEW_VET_CLINIC_ID = "00000000-0000-4000-8000-000000000002";
export const PREVIEW_PHYSIO_CLINIC_ID = "00000000-0000-4000-8000-000000000003";
export const PREVIEW_CAFE_CLINIC_ID = "00000000-0000-4000-8000-000000000004";
export const PREVIEW_GYM_CLINIC_ID = "00000000-0000-4000-8000-000000000005";
export const PREVIEW_CAFE_SLUG = "brew-house-bhopal";
export const PREVIEW_USER_ID = "preview_local_user";
export const PREVIEW_ORG_ID = "org_preview_smilecare_bhopal";
export const PREVIEW_CONSENT_TOKEN = "demo-consent-token-preview";
export const PREVIEW_FEEDBACK_TOKEN = "demo-feedback-token-preview";

export function isLocalPreviewMode(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.LOCAL_PREVIEW_NO_AUTH === "true"
  );
}

export function hasSupabaseClientEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
}

export function hasSupabaseAdminEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function usePreviewDataStore(): boolean {
  return isLocalPreviewMode() && !hasSupabaseAdminEnv();
}

export function usePreviewClientStore(): boolean {
  return isLocalPreviewMode() && !hasSupabaseClientEnv();
}
