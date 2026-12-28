"use client";

import { createBrowserClient } from "@supabase/ssr";
import { validatePublicEnv } from "@/lib/env";
import type { Database } from "@/types/supabase";

export function createClient() {
  // Explicit literal reads guarantee Next.js / Turbopack inlines these in browser bundles.
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const env = validatePublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    SKIP_ENV_VALIDATION: process.env.SKIP_ENV_VALIDATION,
  });

  if (!env) {
    throw new Error(
      "Supabase environment variables are not configured. Check .env.local.",
    );
  }

  return createBrowserClient<Database>(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
