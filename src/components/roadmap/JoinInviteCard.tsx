"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { acceptInviteAction } from "@/lib/actions/roadmaps";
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

interface JoinInviteCardProps {
  token: string;
}

export function JoinInviteCard({ token }: JoinInviteCardProps) {
  const router = useRouter();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleAccept() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await acceptInviteAction({ token });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      router.push(`/roadmaps/${result.data.roadmapId}`);
      router.refresh();
    });
  }

  return (
    <Card className="relative w-full max-w-md border border-sketch-ink/30 pt-6 text-center sketch-wobble sketch-shadow">
      <div className="pointer-events-none absolute -top-2.5 left-1/2 -translate-x-1/2">
        <Tape kind="washi-stripes" length={64} height={14} seed="join-invite-tape" />
      </div>
      <CardHeader className="items-center">
        <Mascot
          pose={errorMessage ? "halt" : "carry"}
          size={84}
          seed={errorMessage ? "join-err-stubby" : "join-stubby"}
          label={errorMessage ? "Stubby holding stop sign" : "Stubby carrying an invite parcel"}
        />
        <CardTitle className="font-hand text-2xl font-bold">
          {errorMessage ? "Could not join roadmap" : "You're invited to collaborate"}
        </CardTitle>
        <CardDescription>
          {errorMessage
            ? errorMessage
            : "Accept this invite link to open the shared roadmap inside your workspace."}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        {!errorMessage ? (
          <Button
            type="button"
            disabled={isPending}
            onClick={handleAccept}
            className="min-h-11 w-full sm:min-h-9"
          >
            {isPending && <Loader2 className="size-4 animate-spin" />}
            Accept Invite &amp; Open Roadmap
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={handleAccept}
            className="min-h-11 w-full sm:min-h-9"
          >
            Try Again
          </Button>
        )}

        <Link
          href="/dashboard"
          className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-border bg-background px-4 text-sm font-medium text-foreground transition-colors hover:bg-muted sm:min-h-9"
        >
          Back to Dashboard
        </Link>
      </CardContent>
    </Card>
  );
}
