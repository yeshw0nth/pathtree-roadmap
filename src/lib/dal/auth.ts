import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const CONTROL_CHAR_REGEX = /[\u0000-\u001f\u007f]/;

/**
 * Validates that a post-auth redirect target is strictly a relative app path
 * starting with a single `/`. Blocks open redirects such as `//evil.com`,
 * `/\evil.com`, `https://evil.com`, or `javascript:...`.
 */
export function getSafeRedirectPath(
  raw: string | null | undefined,
  fallback = "/dashboard",
): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.includes("\\") ||
    CONTROL_CHAR_REGEX.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

/**
 * Resolves the verified authenticated user from Supabase Auth (via getUser(),
 * never getSession()) and deduplicates within a single Server Component render.
 */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return null;
  }

  return user;
});

/**
 * Requires an authenticated user inside Server Components/Pages.
 * Redirects unauthenticated visitors to `/login?next=<safePath>`.
 */
export async function requireUser(redirectPath = "/dashboard"): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    const safeNext = getSafeRedirectPath(redirectPath, "/dashboard");
    redirect(`/login?next=${encodeURIComponent(safeNext)}`);
  }
  return user;
}
