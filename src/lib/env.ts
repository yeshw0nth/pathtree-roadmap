import { z } from "zod";

const trimmedString = (name: string) =>
  z
    .string({ error: `${name} is required.` })
    .min(1, `${name} is required.`)
    .refine((value) => value === value.trim(), {
      message: `${name} has accidental leading or trailing whitespace.`,
    });

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: trimmedString("NEXT_PUBLIC_SUPABASE_URL").url(
    "NEXT_PUBLIC_SUPABASE_URL must be a valid URL.",
  ),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: trimmedString("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  NEXT_PUBLIC_APP_URL: trimmedString("NEXT_PUBLIC_APP_URL")
    .url("NEXT_PUBLIC_APP_URL must be a valid URL.")
    .optional(),
  NEXT_PUBLIC_SENTRY_DSN: trimmedString("NEXT_PUBLIC_SENTRY_DSN")
    .url("NEXT_PUBLIC_SENTRY_DSN must be a valid URL.")
    .optional(),
});

const serverEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: trimmedString(
    "SUPABASE_SERVICE_ROLE_KEY",
  ).optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type ServerEnv = z.infer<typeof serverEnvSchema>;

function isPlaceholderValue(value: string | undefined): boolean {
  if (!value || value !== value.trim()) return false;
  return (
    value.includes("placeholder") ||
    value.includes("your-project-ref") ||
    value.includes("your-anon-key") ||
    value.includes("your-service-role-key")
  );
}

function shouldSkipStrictValidation(source: Record<string, string | undefined>): boolean {
  if (source.SKIP_ENV_VALIDATION === "true") return true;
  return (
    isPlaceholderValue(source.NEXT_PUBLIC_SUPABASE_URL) &&
    isPlaceholderValue(source.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  );
}

function formatEnvIssues(issues: z.core.$ZodIssue[]): string {
  return issues
    .map((issue) => `  - ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
}

function normalizeOptional(value: string | undefined): string | undefined {
  if (value === undefined || value === "") return undefined;
  return value;
}

export function validatePublicEnv(
  source?: Record<string, string | undefined>,
): PublicEnv | null {
  // Next.js / Turbopack ONLY inlines literal static `process.env.NEXT_PUBLIC_*`
  // reads into client bundles — never dynamic `source[key]` lookups.
  const resolved: Record<string, string | undefined> = source ?? {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    SKIP_ENV_VALIDATION: process.env.SKIP_ENV_VALIDATION,
  };

  if (shouldSkipStrictValidation(resolved)) {
    return null;
  }

  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: resolved.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: resolved.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: normalizeOptional(resolved.NEXT_PUBLIC_APP_URL),
    NEXT_PUBLIC_SENTRY_DSN: normalizeOptional(resolved.NEXT_PUBLIC_SENTRY_DSN),
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid public environment configuration:\n${formatEnvIssues(parsed.error.issues)}`,
    );
  }

  return parsed.data;
}

export function validateServerEnv(
  source: NodeJS.ProcessEnv = process.env,
): ServerEnv | null {
  if (typeof window !== "undefined") {
    throw new Error("validateServerEnv() must only run on the server.");
  }

  if (shouldSkipStrictValidation(source)) {
    return null;
  }

  const parsed = serverEnvSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: source.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: source.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: normalizeOptional(source.NEXT_PUBLIC_APP_URL),
    NEXT_PUBLIC_SENTRY_DSN: normalizeOptional(source.NEXT_PUBLIC_SENTRY_DSN),
    SUPABASE_SERVICE_ROLE_KEY: normalizeOptional(
      source.SUPABASE_SERVICE_ROLE_KEY,
    ),
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid server environment configuration:\n${formatEnvIssues(parsed.error.issues)}`,
    );
  }

  return parsed.data;
}
