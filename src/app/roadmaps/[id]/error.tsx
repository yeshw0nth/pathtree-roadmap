"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/ui/mascot";
import { Tape } from "@/components/ui/tape";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function RoadmapError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[roadmap:error]", {
      message: error.message,
      digest: error.digest,
    });
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-lg items-center justify-center px-4 py-12">
      <Card className="relative w-full border border-sketch-ink/30 pt-6 text-center sketch-wobble sketch-shadow">
        <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
          <Tape kind="masking" length={58} height={14} seed="rm-err-tape" />
        </div>
        <CardHeader className="items-center">
          <Mascot pose="oops" size={88} seed="rm-err-stubby" label="Stubby looking surprised" />
          <CardTitle className="font-hand text-2xl font-bold">Could not open this roadmap</CardTitle>
          <CardDescription>
            We hit an unexpected issue loading this tree. Please try again.
          </CardDescription>
          {error.digest && (
            <p className="mt-1 font-mono text-[11px] text-muted-foreground tabular-nums">
              Ref: {error.digest}
            </p>
          )}
        </CardHeader>
        <CardContent className="flex flex-col justify-center gap-2 sm:flex-row">
          <Button type="button" onClick={reset} className="min-h-11 sm:min-h-9">
            Try Again
          </Button>
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted sm:min-h-9"
          >
            Back to Dashboard
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
