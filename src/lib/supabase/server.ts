import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { validatePublicEnv } from "@/lib/env";
import type { Database } from "@/types/supabase";

export async function createClient() {
  // IMPORTANT (Next.js 16 Cache Components / Partial Prerendering):
  // Call `await cookies()` BEFORE validating env vars so build-time static
  // shell prerendering stops at this request-time boundary instead of throwing
  // when CI uses placeholder Supabase credentials.
  const cookieStore = await cookies();

  const env = validatePublicEnv();
  if (!env) {
    throw new Error(
      "Supabase environment variables are not configured. Check .env.local.",
    );
  }

  return createServerClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // setAll was called from a Server Component where cookies are read-only.
            // Session refresh is handled by src/proxy.ts.
          }
        },
      },
    },
  );
}
