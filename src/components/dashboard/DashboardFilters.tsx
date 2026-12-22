"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Search, X } from "lucide-react";
import { TIMEFRAME_LABELS, TIMEFRAME_TYPES, type TimeframeType } from "@/lib/roadmap-utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface DashboardFiltersProps {
  activeType: "all" | TimeframeType;
  activeQuery: string;
}

const FILTER_OPTIONS: { value: "all" | TimeframeType; label: string }[] = [
  { value: "all", label: "All" },
  ...TIMEFRAME_TYPES.map((type) => ({
    value: type,
    label: TIMEFRAME_LABELS[type],
  })),
];

export function DashboardFilters({
  activeType,
  activeQuery,
}: DashboardFiltersProps) {
  const router = useRouter();
  const [query, setQuery] = useState(activeQuery);
  const [, startTransition] = useTransition();

  function updateParams(nextType: "all" | TimeframeType, nextQuery: string) {
    const params = new URLSearchParams();
    if (nextType !== "all") params.set("type", nextType);
    const trimmed = nextQuery.trim();
    if (trimmed) params.set("q", trimmed);

    const qs = params.toString();
    startTransition(() => {
      router.replace(qs ? `/dashboard?${qs}` : "/dashboard");
    });
  }

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateParams(activeType, query);
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div
        role="tablist"
        aria-label="Filter roadmaps by timeframe"
        className="flex flex-wrap gap-1.5"
      >
        {FILTER_OPTIONS.map((option) => {
          const isActive = activeType === option.value;
          return (
            <Button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={isActive}
              size="sm"
              variant={isActive ? "default" : "outline"}
              className="min-h-11 sm:min-h-8"
              onClick={() => updateParams(option.value, query)}
            >
              {option.label}
            </Button>
          );
        })}
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="relative flex w-full items-center gap-2 sm:w-72"
      >
        <Search className="pointer-events-none absolute left-2.5 size-4 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search roadmaps…"
          aria-label="Search roadmaps"
          className="min-h-11 pl-8 pr-8 sm:min-h-8"
        />
        {query && (
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            aria-label="Clear search"
            onClick={() => {
              setQuery("");
              updateParams(activeType, "");
            }}
            className="absolute right-1.5"
          >
            <X className="size-3.5" />
          </Button>
        )}
      </form>
    </div>
  );
}
