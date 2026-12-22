import Link from "next/link";
import { Mascot } from "@/components/ui/mascot";
import { Tape } from "@/components/ui/tape";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function PublicRoadmapNotFound() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md items-center justify-center px-4 py-12">
      <Card className="relative w-full border border-sketch-ink/30 pt-6 text-center sketch-wobble sketch-shadow">
        <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
          <Tape kind="masking" length={58} height={14} seed="nf-tape" />
        </div>
        <CardHeader className="items-center">
          <Mascot pose="search" size={88} seed="nf-stubby" label="Stubby searching for missing roadmap" />
          <CardTitle className="font-hand text-2xl font-bold">Roadmap not found</CardTitle>
          <CardDescription>
            This roadmap may be private, removed, or the share link might be incorrect.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col justify-center gap-2 sm:flex-row">
          <Link
            href="/dashboard"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:min-h-9"
          >
            Back to Dashboard
          </Link>
          <Link
            href="/"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted sm:min-h-9"
          >
            Home
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
