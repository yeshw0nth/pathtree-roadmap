"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Plus } from "lucide-react";
import { createRoadmapAction } from "@/lib/actions/roadmaps";
import type { FieldErrors } from "@/lib/action-result";
import { ROADMAP_TEMPLATES } from "@/lib/roadmap-templates";
import {
  TIMEFRAME_LABELS,
  TIMEFRAME_TYPES,
  type TemplateId,
  type TimeframeType,
} from "@/lib/roadmap-utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

interface TemplatePickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTemplateId?: TemplateId;
}

export function TemplatePickerModal({
  open,
  onOpenChange,
  defaultTemplateId = "blank",
}: TemplatePickerModalProps) {
  const router = useRouter();
  const [templateId, setTemplateId] = useState<TemplateId>(defaultTemplateId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [timeframeType, setTimeframeType] = useState<TimeframeType>("target");
  const [targetDate, setTargetDate] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [isPending, startTransition] = useTransition();

  function selectTemplate(nextId: TemplateId) {
    setTemplateId(nextId);
    const matched = ROADMAP_TEMPLATES.find((t) => t.id === nextId);
    if (matched && matched.id !== "blank") {
      setTitle(matched.name);
      setDescription(matched.description);
      setTimeframeType(matched.timeframeType);
    } else if (nextId === "blank") {
      setTitle("");
      setDescription("");
    }
    setErrorMessage(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);
    setFieldErrors({});

    startTransition(async () => {
      const result = await createRoadmapAction({
        title,
        description,
        timeframeType,
        targetDate: targetDate || null,
        templateId,
      });

      if (!result.ok) {
        setErrorMessage(result.error);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }

      onOpenChange(false);
      router.push(`/roadmaps/${result.data.id}`);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create a new roadmap</DialogTitle>
          <DialogDescription>
            Choose a structured starter template or start from a blank spine.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ROADMAP_TEMPLATES.map((template) => {
              const selected = templateId === template.id;
              return (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => selectTemplate(template.id)}
                  className={`flex min-h-11 flex-col items-start gap-1 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selected
                      ? "border-primary bg-muted"
                      : "border-border bg-card hover:bg-muted/60"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-medium text-foreground">
                      {template.name}
                    </span>
                    <Badge variant={selected ? "default" : "outline"}>
                      {template.id === "blank"
                        ? "Blank"
                        : TIMEFRAME_LABELS[template.timeframeType]}
                    </Badge>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {template.tagline}
                  </span>
                </button>
              );
            })}
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
            >
              {errorMessage}
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="roadmap-title" className="text-sm font-medium">
              Roadmap title
            </label>
            <Input
              id="roadmap-title"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q1 Backend Mastery"
              className="min-h-11 sm:min-h-9"
              aria-invalid={Boolean(fieldErrors.title)}
            />
            {fieldErrors.title?.[0] && (
              <p className="text-xs text-destructive">{fieldErrors.title[0]}</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="roadmap-timeframe" className="text-sm font-medium">
                Timeframe
              </label>
              <Select
                value={timeframeType}
                onValueChange={(value) => {
                  if (value && TIMEFRAME_TYPES.includes(value as TimeframeType)) {
                    setTimeframeType(value as TimeframeType);
                  }
                }}
              >
                <SelectTrigger
                  id="roadmap-timeframe"
                  className="min-h-11 w-full sm:min-h-9"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIMEFRAME_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {TIMEFRAME_LABELS[type]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="roadmap-target-date" className="text-sm font-medium">
                Target date <span className="text-muted-foreground">(optional)</span>
              </label>
              <Input
                id="roadmap-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="min-h-11 sm:min-h-9"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="roadmap-description" className="text-sm font-medium">
              Description <span className="text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="roadmap-description"
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short goal summary or success criteria…"
              rows={2}
            />
          </div>

          <DialogFooter showCloseButton>
            <Button type="submit" disabled={isPending} className="min-h-11 sm:min-h-9">
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Plus className="size-4" />
              )}
              Create Roadmap
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
