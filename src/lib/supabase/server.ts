import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { auth } from "@clerk/nextjs/server";
import { getFounderSampleClinic } from "@/lib/sample-session";

/**
 * Request-scoped Supabase client using Clerk's Native Third-Party Auth token.
 * Enforces PostgreSQL Row Level Security (RLS) for every clinic tenant read/write.
 * For verified Super Admins actively inspecting a seeded `sample_*` business,
 * routes transparently through the server-only client while callers stay scoped to clinic.id.
 */
export async function createServerSupabaseClient(): Promise<SupabaseClient> {
  const session = await auth();
  const sampleClinic = await getFounderSampleClinic(session.userId);
  if (sampleClinic) {
    const { getSupabaseAdmin } = await import("@/lib/supabase/admin");
    return getSupabaseAdmin();
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
    );
  }

  return createClient(url, publishableKey, {
    async accessToken() {
      return (await session.getToken()) ?? null;
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
