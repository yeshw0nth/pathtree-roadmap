"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

function getErrorDigest(error: unknown): string | undefined {
  if (error instanceof Error && "digest" in error) {
    const digest = (error as Error & { digest?: unknown }).digest;
    return typeof digest === "string" ? digest : undefined;
  }
  return undefined;
}

export default function ErrorBoundary({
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
    console.error("[app:error]", { digest });
  }, [error, digest]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 text-card-foreground">
        <h1 className="text-xl font-semibold tracking-tight">
          Something went wrong
        </h1>
        <p className="mt-2 max-w-prose text-sm text-muted-foreground">
          An unexpected error interrupted this view. Try again to recover your
          session safely.
        </p>
        {digest ? (
          <p className="mt-3 font-mono text-xs text-muted-foreground tabular-nums">
            Reference ID: {digest}
          </p>
        ) : null}
        <div className="mt-6 flex items-center gap-3">
          <Button type="button" className="min-h-11 px-5" onClick={() => reset()}>
            Try Again
          </Button>
        </div>
      </div>
    </main>
  );
}
