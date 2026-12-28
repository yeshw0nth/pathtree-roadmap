"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { Check, Copy, Globe, Loader2, Lock, UserPlus } from "lucide-react";
import {
  createInviteLinkAction,
  removeMemberAction,
  toggleRoadmapPublicAction,
} from "@/lib/actions/roadmaps";
import type { RoadmapInviteItem, RoadmapMemberItem, RoadmapRecord } from "@/lib/dal/roadmaps";
import type { MemberRole } from "@/lib/roadmap-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { ShareMembersList } from "@/components/roadmap/ShareMembersList";

interface ShareCollaborateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roadmap: RoadmapRecord;
  members: RoadmapMemberItem[];
  invites: RoadmapInviteItem[];
  appUrl: string;
  onMutated: () => void;
}

export function ShareCollaborateDialog({
  open,
  onOpenChange,
  roadmap,
  members,
  invites,
  appUrl,
  onMutated,
}: ShareCollaborateDialogProps) {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [latestInvite, setLatestInvite] = useState<{ token: string; role: MemberRole } | null>(null);
  const [isPending, startTransition] = useTransition();

  const browserOrigin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin.replace(/\/+$/, ""),
    () => "",
  );
  const resolvedBaseUrl = (browserOrigin || appUrl).replace(/\/+$/, "");
  const publicUrl = `${resolvedBaseUrl}/r/${roadmap.share_slug}`;

  async function copyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      setErrorMessage("Could not copy to clipboard.");
    }
  }

  function handleTogglePublic() {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await toggleRoadmapPublicAction({
        roadmapId: roadmap.id,
        isPublic: !roadmap.is_public,
      });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      onMutated();
    });
  }

  function handleCreateInvite(role: MemberRole) {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await createInviteLinkAction({ roadmapId: roadmap.id, role });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      setLatestInvite({ token: result.data.token, role });
      onMutated();
    });
  }

  function handleRemoveMember(memberUserId: string) {
    setErrorMessage(null);
    startTransition(async () => {
      const result = await removeMemberAction({ roadmapId: roadmap.id, memberUserId });
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      onMutated();
    });
  }

  const inviteUrl = latestInvite ? `${resolvedBaseUrl}/join/${latestInvite.token}` : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Share &amp; Team Collaborate</DialogTitle>
          <DialogDescription>
            Publish a read-only link with cloning, or invite teammates to edit together.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-5">
          {errorMessage && (
            <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {errorMessage}
            </div>
          )}

          <section className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-0.5">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  {roadmap.is_public ? (
                    <Globe className="size-4 text-status-done-fg" />
                  ) : (
                    <Lock className="size-4 text-muted-foreground" />
                  )}
                  Public Read-Only Link
                </h3>
                <p className="text-xs text-muted-foreground">
                  Anyone with the link can view and clone a copy to their account.
                </p>
              </div>
              <Button
                type="button"
                variant={roadmap.is_public ? "outline" : "default"}
                size="sm"
                disabled={isPending}
                onClick={handleTogglePublic}
                className="min-h-9 shrink-0"
              >
                {isPending && <Loader2 className="size-3.5 animate-spin" />}
                {roadmap.is_public ? "Make Private" : "Enable Link"}
              </Button>
            </div>

            {roadmap.is_public && (
              <div className="flex gap-2">
                <Input readOnly value={publicUrl} aria-label="Public roadmap URL" className="font-mono text-xs" />
                <Button type="button" variant="outline" size="icon" aria-label="Copy public link" onClick={() => copyText(publicUrl, "public")}>
                  {copiedKey === "public" ? <Check className="size-4 text-status-done-fg" /> : <Copy className="size-4" />}
                </Button>
              </div>
            )}
          </section>

          <Separator />

          <section className="flex flex-col gap-3">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                <UserPlus className="size-4" />
                Team Invite Links
              </h3>
              <p className="text-xs text-muted-foreground">
                Generate a 7-day invite link (up to 25 uses) for teammates.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={() => handleCreateInvite("editor")} className="min-h-9">
                Generate Editor Link
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={isPending} onClick={() => handleCreateInvite("viewer")} className="min-h-9">
                Generate Viewer Link
              </Button>
            </div>

            {latestInvite && inviteUrl ? (
              <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-muted/40 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-foreground">
                    New {latestInvite.role === "editor" ? "Editor" : "Viewer"} Invite
                  </span>
                  <Badge variant="secondary">{latestInvite.role}</Badge>
                </div>
                <div className="flex gap-2">
                  <Input readOnly value={inviteUrl} aria-label="Team invite URL" className="bg-background font-mono text-xs" />
                  <Button type="button" variant="outline" size="icon" aria-label="Copy invite link" onClick={() => copyText(inviteUrl, latestInvite.token)}>
                    {copiedKey === latestInvite.token ? <Check className="size-4 text-status-done-fg" /> : <Copy className="size-4" />}
                  </Button>
                </div>
              </div>
            ) : invites.length > 0 ? (
              <p className="text-xs text-muted-foreground">
                {invites.length} active invite link{invites.length === 1 ? "" : "s"} created for this roadmap.
              </p>
            ) : null}
          </section>

          <Separator />
          <ShareMembersList members={members} isPending={isPending} onRemoveMember={handleRemoveMember} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
