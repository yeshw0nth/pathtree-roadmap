"use client";

import { useEffect } from "react";
import "./globals.css";

function getErrorDigest(error: unknown): string | undefined {
  if (error instanceof Error && "digest" in error) {
    const digest = (error as Error & { digest?: unknown }).digest;
    return typeof digest === "string" ? digest : undefined;
  }
  return undefined;
}

export default function GlobalError({
  error,
  reset,
}: {
  error: unknown;
  reset: () => void;
}) {
  const digest = getErrorDigest(error);

  useEffect(() => {
    // Sentry reporting hook:
    // if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
    //   Sentry.captureException(error);
    // }
    console.error("[app:global-error]", { digest });
  }, [error, digest]);

  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-background p-6 font-sans text-foreground antialiased">
        <title>Something went wrong</title>
        <main className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground">
          <h1 className="text-xl font-semibold tracking-tight">
            Something went wrong
          </h1>
          <p className="mt-2 max-w-prose text-sm text-muted-foreground">
            The application hit an unexpected error. Please try again to reload
            this page.
          </p>
          {digest ? (
            <p className="mt-3 font-mono text-xs text-muted-foreground tabular-nums">
              Reference ID: {digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => reset()}
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors duration-150 ease-in-out hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Try Again
          </button>
        </main>
      </body>
    </html>
  );
}
