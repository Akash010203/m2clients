import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { auth } from "@clerk/nextjs/server";

/**
 * Request-scoped Supabase client using Clerk's Native Third-Party Auth token.
 * Enforces PostgreSQL Row Level Security (RLS) for every clinic tenant read/write.
 */
export async function createServerSupabaseClient(): Promise<SupabaseClient> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"
    );
  }

  return createClient(url, publishableKey, {
    async accessToken() {
      const session = await auth();
      return (await session.getToken()) ?? null;
    },
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
