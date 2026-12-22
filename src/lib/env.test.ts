import { describe, expect, it } from "vitest";
import { validatePublicEnv, validateServerEnv } from "./env";

describe("validatePublicEnv", () => {
  it("parses valid public Supabase configuration", () => {
    const result = validatePublicEnv({
      NODE_ENV: "production",
      NEXT_PUBLIC_SUPABASE_URL: "https://exampleproject.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-value",
      NEXT_PUBLIC_APP_URL: "https://pathtree.app",
      NEXT_PUBLIC_SENTRY_DSN: "",
    });

    expect(result).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: "https://exampleproject.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-value",
      NEXT_PUBLIC_APP_URL: "https://pathtree.app",
      NEXT_PUBLIC_SENTRY_DSN: undefined,
    });
  });

  it("throws when required keys are missing", () => {
    expect(() =>
      validatePublicEnv({
        NODE_ENV: "production",
      }),
    ).toThrow(/Invalid public environment configuration/);
  });

  it("throws when URL is invalid", () => {
    expect(() =>
      validatePublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "not-a-url",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-value",
      }),
    ).toThrow(/must be a valid URL/);
  });

  it("throws when keys have accidental leading or trailing whitespace", () => {
    expect(() =>
      validatePublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: " https://exampleproject.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-value",
      }),
    ).toThrow(/whitespace/);

    expect(() =>
      validatePublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://exampleproject.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-value ",
      }),
    ).toThrow(/whitespace/);

    // Whitespace around placeholder values must still fail strict validation.
    expect(() =>
      validatePublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: " https://placeholder.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-anon-key",
      }),
    ).toThrow(/whitespace/);
  });

  it("returns null for CI placeholder pairs so build/proxy skip strict validation", () => {
    expect(
      validatePublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://placeholder.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-anon-key",
      }),
    ).toBeNull();
  });

  it("returns null when SKIP_ENV_VALIDATION is true", () => {
    expect(
      validatePublicEnv({
        NODE_ENV: "production",
        SKIP_ENV_VALIDATION: "true",
      }),
    ).toBeNull();
  });

  it("does not skip validation when only one of URL/key is a placeholder", () => {
    expect(
      validatePublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://realproject.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-anon-key",
      }),
    ).toEqual({
      NEXT_PUBLIC_SUPABASE_URL: "https://realproject.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-anon-key",
      NEXT_PUBLIC_APP_URL: undefined,
      NEXT_PUBLIC_SENTRY_DSN: undefined,
    });

    expect(() =>
      validatePublicEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://placeholder.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "",
      }),
    ).toThrow(/NEXT_PUBLIC_SUPABASE_ANON_KEY is required/);
  });
});

describe("validateServerEnv", () => {
  it("throws when SUPABASE_SERVICE_ROLE_KEY has accidental whitespace", () => {
    expect(() =>
      validateServerEnv({
        NODE_ENV: "production",
        NEXT_PUBLIC_SUPABASE_URL: "https://exampleproject.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key-value",
        SUPABASE_SERVICE_ROLE_KEY: "service-role-key ",
      }),
    ).toThrow(/whitespace/);
  });
});
