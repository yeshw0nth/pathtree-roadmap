"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Plus, Sparkles } from "lucide-react";
import { createRoadmapAction } from "@/lib/actions/roadmaps";
import { ROADMAP_TEMPLATES, type RoadmapTemplate } from "@/lib/roadmap-templates";
import { TIMEFRAME_LABELS } from "@/lib/roadmap-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tape } from "@/components/ui/tape";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface StarterTemplateCardsProps {
  onOpenBlankModal?: () => void;
}

export function StarterTemplateCards({
  onOpenBlankModal,
}: StarterTemplateCardsProps) {
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const seededTemplates = ROADMAP_TEMPLATES.filter((t) => t.id !== "blank");

  function handleQuickCreate(template: RoadmapTemplate) {
    setErrorMessage(null);
    setActiveId(template.id);

    startTransition(async () => {
      const result = await createRoadmapAction({
        title: template.name,
        description: template.description,
        timeframeType: template.timeframeType,
        targetDate: null,
        templateId: template.id,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        setActiveId(null);
        return;
      }

      router.push(`/roadmaps/${result.data.id}`);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {errorMessage}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {seededTemplates.map((template) => {
          const isCreatingThis = isPending && activeId === template.id;
          return (
            <Card key={template.id} className="relative flex h-full flex-col border border-sketch-ink/25 pt-4 sketch-shadow-sm">
              <div className="pointer-events-none absolute -top-2 left-1/2 -translate-x-1/2">
                <Tape kind="masking" length={46} height={12} seed={`tpl-tape-${template.id}`} />
              </div>
              <CardHeader>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <Badge variant="secondary">
                    {TIMEFRAME_LABELS[template.timeframeType]}
                  </Badge>
                  <Sparkles className="size-4 text-muted-foreground" />
                </div>
                <CardTitle className="font-hand text-xl font-bold">{template.name}</CardTitle>
                <CardDescription>{template.tagline}</CardDescription>
              </CardHeader>
              <CardContent className="flex-1">
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {template.description}
                </p>
              </CardContent>
              <CardFooter>
                <Button
                  type="button"
                  variant="outline"
                  disabled={isPending}
                  onClick={() => handleQuickCreate(template)}
                  className="min-h-11 w-full justify-between sm:min-h-9"
                >
                  <span>{isCreatingThis ? "Creating…" : "Use Template"}</span>
                  {isCreatingThis ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ArrowRight className="size-4" />
                  )}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <div className="flex justify-center">
        <Button
          type="button"
          disabled={isPending}
          onClick={() => {
            if (onOpenBlankModal) {
              onOpenBlankModal();
            } else {
              handleQuickCreate({
                id: "blank",
                name: "Untitled Roadmap",
                tagline: "Empty Canvas",
                description: "",
                timeframeType: "target",
                nodes: [],
              });
            }
          }}
          className="min-h-11 px-6 sm:min-h-9"
        >
          {isPending && activeId === "blank" ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Plus className="size-4" />
          )}
          Start Blank Roadmap
        </Button>
      </div>
    </div>
  );
}
