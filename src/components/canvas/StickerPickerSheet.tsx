"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { Stamp } from "@/components/ui/stamp";
import { Sticker } from "@/components/ui/sticker";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  getStickerCategories,
  isStampPresetKey,
  STAMP_PRESET_KEYS,
} from "@/lib/sticker-catalog";

interface StickerPickerSheetProps {
  open: boolean;
  mode: "sticker" | "stamp";
  currentStampKey?: string;
  onOpenChange: (open: boolean) => void;
  onPick: (key: string | null) => void;
}

export function StickerPickerSheet({
  open,
  mode,
  currentStampKey,
  onOpenChange,
  onPick,
}: StickerPickerSheetProps) {
  const categories = useMemo(() => getStickerCategories(), []);
  const [activeCat, setActiveCat] = useState(categories[0]?.id ?? "badgesStamps");

  const activeCategory = categories.find((c) => c.id === activeCat) ?? categories[0];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-full max-w-sm overflow-y-auto border-sketch-ink/35 bg-popover sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle className="font-hand text-xl font-bold">
            {mode === "stamp" ? "Stamp Node Corner" : "Stickers & Stamps"}
          </SheetTitle>
          <SheetDescription>
            {mode === "stamp"
              ? "Pick a rubber stamp badge for the top-right corner of this milestone."
              : "Tap any hand-drawn sticker or stamp to drop it onto the canvas."}
          </SheetDescription>
        </SheetHeader>

        {mode === "stamp" ? (
          <div className="flex flex-col gap-3 px-4 pb-6">
            <div className="grid grid-cols-2 gap-2.5">
              {STAMP_PRESET_KEYS.map((key) => {
                const isSelected = currentStampKey === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      onPick(key);
                      onOpenChange(false);
                    }}
                    className={`flex min-h-20 flex-col items-center justify-center rounded-xl border p-2 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isSelected
                        ? "border-ring bg-muted ring-2 ring-ring"
                        : "border-sketch-ink/25 bg-card"
                    }`}
                  >
                    <Stamp name={key} w={104} seed={`preview-${key}`} />
                  </button>
                );
              })}
            </div>

            {currentStampKey && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  onPick(null);
                  onOpenChange(false);
                }}
                className="min-h-10 gap-1.5"
              >
                <X className="size-4" />
                Clear Stamp
              </Button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-3 px-4 pb-6">
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCat(cat.id)}
                  className={`min-h-8 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    activeCat === cat.id
                      ? "border-sketch-ink bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {activeCategory && (
              <div className="grid grid-cols-3 gap-2">
                {activeCategory.keys.map((key) => (
                  <button
                    key={key}
                    type="button"
                    aria-label={`Place ${key}`}
                    onClick={() => {
                      onPick(key);
                      onOpenChange(false);
                    }}
                    className="flex min-h-22 flex-col items-center justify-center rounded-xl border border-sketch-ink/20 bg-card p-2 transition-transform hover:scale-105 hover:border-sketch-ink/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {isStampPresetKey(key) ? (
                      <Stamp name={key} w={84} seed={`pick-${key}`} />
                    ) : (
                      <Sticker name={key} size={56} seed={`pick-${key}`} rotate={0} />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
