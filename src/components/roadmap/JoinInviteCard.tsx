"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Loader2, Users } from "lucide-react";
import { acceptInviteAction } from "@/lib/actions/roadmaps";
import { Button } from "@/components/ui/button";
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
    <Card className="w-full max-w-md text-center">
      <CardHeader className="items-center">
        <div
          className={`mb-1 flex size-10 items-center justify-center rounded-lg ${
            errorMessage
              ? "bg-destructive/10 text-destructive"
              : "bg-muted text-foreground"
          }`}
        >
          {errorMessage ? (
            <AlertCircle className="size-5" />
          ) : (
            <Users className="size-5" />
          )}
        </div>
        <CardTitle>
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
