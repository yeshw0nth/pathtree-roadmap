"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { MENU_ITEM, MENU_LABEL } from "@/lib/menu-styles";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import {
  buildPaperMenuItems,
  CANVAS_COLOR_META,
  CANVAS_NODE_COLORS,
  type PaperMenuCallbacks,
  type PaperMenuItem,
  type PaperMenuTarget,
} from "@/components/canvas/context-menu-items";

interface PaperContextMenuProps {
  target: PaperMenuTarget | null;
  callbacks: PaperMenuCallbacks;
  onClose: () => void;
}

function getTargetKey(target: PaperMenuTarget | null): string {
  if (!target) return "";
  const idPart =
    target.kind === "canvas"
      ? `${target.flowPos.x}:${target.flowPos.y}`
      : target.kind === "edge"
        ? target.edge.id
        : target.node.id;
  return `${target.kind}:${idPart}:${target.clientX}:${target.clientY}`;
}

export function PaperContextMenu({
  target,
  callbacks,
  onClose,
}: PaperContextMenuProps) {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const targetKey = getTargetKey(target);
  const [cursor, setCursor] = useState<{ key: string; index: number }>({ key: "", index: 0 });
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const items: PaperMenuItem[] = target ? buildPaperMenuItems(target, callbacks) : [];
  const actionable = items.filter((item) => item.type === "action");
  const activeIndex = cursor.key === targetKey ? cursor.index : 0;

  useEffect(() => {
    if (!target || isMobile) return;

    function handlePointerDown(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown" && actionable.length > 0) {
        e.preventDefault();
        setCursor({ key: targetKey, index: (activeIndex + 1) % actionable.length });
      } else if (e.key === "ArrowUp" && actionable.length > 0) {
        e.preventDefault();
        setCursor({
          key: targetKey,
          index: (activeIndex - 1 + actionable.length) % actionable.length,
        });
      } else if (e.key === "Enter" && actionable[activeIndex]) {
        e.preventDefault();
        const chosen = actionable[activeIndex];
        if (chosen.type === "action") {
          chosen.onSelect();
          onClose();
        }
      }
    }

    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [target, targetKey, isMobile, actionable, activeIndex, onClose]);

  if (!target) return null;

  function renderItems(touchMode: boolean) {
    let actionCounter = -1;
    return items.map((item) => {
      if (item.type === "label") {
        return (
          <div key={item.id} className={`${MENU_LABEL} truncate`}>
            {item.label}
          </div>
        );
      }
      if (item.type === "separator") {
        return <div key={item.id} role="separator" className="my-1 border-t border-dashed border-sketch-ink/25" />;
      }
      if (item.type === "colors") {
        return (
          <div key={item.id} className="flex items-center gap-1.5 px-2.5 py-1.5">
            {CANVAS_NODE_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Color ${CANVAS_COLOR_META[color].label}`}
                onClick={() => {
                  item.onPick(color);
                  onClose();
                }}
                className={`${touchMode ? "size-9" : "size-6"} rounded-full border transition-transform hover:scale-110 ${CANVAS_COLOR_META[color].swatchClass} ${
                  item.current === color ? "ring-2 ring-ring ring-offset-1 ring-offset-popover" : ""
                }`}
              />
            ))}
          </div>
        );
      }
      actionCounter += 1;
      const isHighlighted = !touchMode && actionCounter === activeIndex;
      const Icon = item.icon;
      return (
        <button
          key={item.id}
          type="button"
          role="menuitem"
          data-highlighted={isHighlighted ? "" : undefined}
          data-variant={item.destructive ? "destructive" : undefined}
          onMouseEnter={() => {
            if (!touchMode) {
              const idx = actionable.findIndex((a) => a.id === item.id);
              if (idx >= 0) setCursor({ key: targetKey, index: idx });
            }
          }}
          onClick={() => {
            item.onSelect();
            onClose();
          }}
          className={`${MENU_ITEM} cursor-pointer rounded-md text-left ${touchMode ? "min-h-11 py-2 text-base" : ""}`}
        >
          <Icon className="size-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
          {item.active && <Check className="size-3.5 text-status-done-fg" />}
        </button>
      );
    });
  }

  if (isMobile) {
    return (
      <Sheet open={Boolean(target)} onOpenChange={(open) => { if (!open) onClose(); }}>
        <SheetContent side="bottom" className="max-h-[75vh] overflow-y-auto rounded-t-2xl border-sketch-ink/35 bg-popover pb-6">
          <SheetHeader className="pb-1">
            <SheetTitle className="font-hand text-lg">Actions</SheetTitle>
          </SheetHeader>
          <div role="menu" className="flex flex-col px-2">
            {renderItems(true)}
          </div>
        </SheetContent>
      </Sheet>
    );
  }

  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 720;
  const estW = 236;
  const estH = Math.min(460, items.length * 34 + 24);
  const left = Math.max(8, Math.min(target.clientX, vw - estW - 8));
  const top = Math.max(8, Math.min(target.clientY, vh - estH - 8));

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left, top, width: estW }}
      className="fixed z-50 max-h-[min(460px,calc(100vh-16px))] overflow-y-auto rounded-xl border border-sketch-ink/40 bg-popover p-1.5 text-popover-foreground sketch-wobble sketch-shadow"
    >
      {renderItems(false)}
    </div>
  );
}
