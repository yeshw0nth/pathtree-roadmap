"use client";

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

export default function DashboardError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-lg items-center justify-center px-4 py-12">
      <Card className="relative w-full border border-sketch-ink/30 pt-6 text-center sketch-wobble sketch-shadow">
        <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
          <Tape kind="masking" length={58} height={14} seed="dash-err-tape" />
        </div>
        <CardHeader className="items-center">
          <Mascot pose="unplug" size={88} seed="dash-err-stubby" label="Stubby with unplugged cable" />
          <CardTitle className="font-hand text-2xl font-bold">Could not load your roadmaps</CardTitle>
          <CardDescription>
            Something interrupted loading your workspace. Your saved roadmaps are safe.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col justify-center gap-2 sm:flex-row">
          <Button type="button" onClick={reset} className="min-h-11 sm:min-h-9">
            Try Again
          </Button>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted sm:min-h-9"
          >
            Back Home
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
