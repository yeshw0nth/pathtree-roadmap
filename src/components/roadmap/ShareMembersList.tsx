"use client";

import { Trash2 } from "lucide-react";
import type { RoadmapMemberItem } from "@/lib/dal/roadmaps";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface ShareMembersListProps {
  members: RoadmapMemberItem[];
  isPending: boolean;
  onRemoveMember: (memberUserId: string) => void;
}

export function ShareMembersList({
  members,
  isPending,
  onRemoveMember,
}: ShareMembersListProps) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold text-foreground">
        Collaborators{" "}
        <span className="font-normal tabular-nums text-muted-foreground">
          ({members.length})
        </span>
      </h3>
      {members.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No teammates have joined yet. Share an invite link above.
        </p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-xs"
            >
              <span className="truncate font-mono text-muted-foreground">
                User {member.user_id.slice(0, 8)}…
              </span>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{member.role}</Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  disabled={isPending}
                  aria-label="Remove collaborator"
                  onClick={() => onRemoveMember(member.user_id)}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
