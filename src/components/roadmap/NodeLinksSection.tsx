"use client";

import { useState, useTransition } from "react";
import { Check, Copy, ExternalLink, Loader2, Plus, Trash2 } from "lucide-react";
import { addLinkAction, deleteLinkAction } from "@/lib/actions/nodes";
import type { RoadmapLinkItem } from "@/lib/dal/roadmaps";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface NodeLinksSectionProps {
  roadmapId: string;
  nodeId: string;
  links: RoadmapLinkItem[];
  canEdit: boolean;
  onChanged: () => void;
}

export function NodeLinksSection({
  roadmapId,
  nodeId,
  links,
  canEdit,
  onChanged,
}: NodeLinksSectionProps) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isAdding, startAdd] = useTransition();
  const [isDeleting, startDelete] = useTransition();

  function handleAdd(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    startAdd(async () => {
      const result = await addLinkAction({
        roadmapId,
        nodeId,
        title,
        url,
      });

      if (!result.ok) {
        setErrorMessage(
          result.fieldErrors?.url?.[0] ??
            result.fieldErrors?.title?.[0] ??
            result.error,
        );
        return;
      }

      setTitle("");
      setUrl("");
      onChanged();
    });
  }

  function handleDelete(linkId: string) {
    setErrorMessage(null);
    setDeletingId(linkId);
    startDelete(async () => {
      const result = await deleteLinkAction({ linkId, roadmapId });
      setDeletingId(null);
      if (!result.ok) {
        setErrorMessage(result.error);
        return;
      }
      onChanged();
    });
  }

  async function handleCopy(link: RoadmapLinkItem) {
    try {
      await navigator.clipboard.writeText(link.url);
      setCopiedId(link.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === link.id ? null : prev));
      }, 1800);
    } catch {
      setErrorMessage("Could not copy URL to clipboard.");
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold text-foreground">Reference Links</h3>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMessage}
        </div>
      )}

      {links.length === 0 ? (
        <p className="rounded-lg border border-dashed border-border px-3 py-3 text-xs text-muted-foreground">
          No reference links yet.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {links.map((link) => {
            const busy = isDeleting && deletingId === link.id;
            return (
              <li
                key={link.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2"
              >
                <a
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="inline-flex items-center gap-1 truncate text-sm font-medium text-foreground group-hover:underline">
                    <span className="truncate">{link.title}</span>
                    <ExternalLink className="size-3 shrink-0 text-muted-foreground" />
                  </span>
                  <span className="truncate font-mono text-[11px] text-muted-foreground">
                    {link.url}
                  </span>
                </a>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Copy URL for ${link.title}`}
                    onClick={() => handleCopy(link)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {copiedId === link.id ? (
                      <Check className="size-3.5 text-status-done-fg" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </Button>
                  {canEdit && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      disabled={busy}
                      aria-label={`Delete link ${link.title}`}
                      onClick={() => handleDelete(link.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      {busy ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="size-3.5" />
                      )}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {canEdit && (
        <form onSubmit={handleAdd} className="flex flex-col gap-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder="Link title"
              aria-label="Reference link title"
              className="min-h-10 sm:min-h-8"
            />
            <Input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              maxLength={2048}
              placeholder="developer.mozilla.org"
              aria-label="Reference link URL"
              className="min-h-10 sm:min-h-8"
            />
          </div>
          <Button
            type="submit"
            variant="outline"
            disabled={isAdding || !title.trim() || !url.trim()}
            className="min-h-10 self-end sm:min-h-8"
          >
            {isAdding ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <Plus className="size-4" />
            )}
            Add Link
          </Button>
        </form>
      )}
    </section>
  );
}
