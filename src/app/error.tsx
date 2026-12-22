"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/ui/mascot";
import { Tape } from "@/components/ui/tape";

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
    console.error("[app:error]", { digest });
  }, [error, digest]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6 text-foreground">
      <div className="relative w-full max-w-md rounded-xl border border-sketch-ink/30 bg-card p-6 pt-8 text-center text-card-foreground sketch-wobble sketch-shadow">
        <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
          <Tape kind="masking" length={58} height={14} seed="app-err-tape" />
        </div>
        <div className="mb-2 flex justify-center">
          <Mascot pose="oops" size={88} seed="app-err-stubby" label="Stubby apologizing for error" />
        </div>
        <h1 className="font-hand text-2xl font-bold tracking-tight">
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
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button type="button" className="min-h-11 px-5" onClick={() => reset()}>
            Try Again
          </Button>
        </div>
      </div>
    </main>
  );
}
