"use client";

import { createBrowserClient } from "@supabase/ssr";
import { validatePublicEnv } from "@/lib/env";
import type { Database } from "@/types/supabase";

export function createClient() {
  const env = validatePublicEnv();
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
