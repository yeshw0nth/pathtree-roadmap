---
name: ui-ux-mastery
description: Enforces Tailwind v4 semantic tokens, Laws of UI, core Laws of UX, motion safety, and the 4 mandatory UI states across all frontend components.
---

# UI & UX ENGINEERING STANDARDS

## 1. TAILWIND V4 & SEMANTIC TOKEN LOCK (ZERO THEME BREAKAGE)
- This project uses **Tailwind CSS v4** (CSS-first `@theme` in `src/app/globals.css`). NEVER create or modify a legacy `tailwind.config.js/ts` file.
- **Ban Hardcoded Colors:** NEVER write raw palette classes like `bg-white`, `bg-gray-50`, `text-[#171717]`, `border-gray-200`, or `text-indigo-600` inside components.
- ALWAYS use semantic tokens (`bg-background`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-primary-foreground`, `bg-destructive`) so Light, Dark, and custom themes inherit cleanly without manual overrides.
- **Status Colors Only for Semantics:** Reserve green/amber/red tokens strictly for Completed/Warning/Error states—never use rainbow color-coding on navigation or neutral cards.

## 2. LAWS OF UI (VISUAL CRAFT & ANTI-SLOP)
1. **8pt Spatial Grid:** Spacing, padding, and gaps must use multiples of 4px/8px (`p-2`, `p-4`, `p-6`, `gap-4`, `gap-6`). No arbitrary pixel values (`p-[13px]`).
2. **60-30-10 Hierarchy:** 60% neutral canvas (`bg-background`), 30% secondary surfaces (`bg-card`, `bg-muted`, subtle `1px` `border-border`), 10% single high-contrast primary accent strictly for primary CTAs and active states.
3. **Contrast & Typography:** Minimum 4.5:1 WCAG AA contrast in all themes. Max 2 font families (1 Sans for UI/headings, 1 Mono for code/IDs). Cap prose at `max-w-prose` (60–75ch). Apply `tabular-nums` to all metrics, counts, and tables.
4. **Anti-AI-Slop:** No generic purple/indigo gradients, no glassmorphism blur gimmicks, no decorative floating blobs, no heavy drop shadows. Compose primitives from `@/components/ui/*` (shadcn/ui).
5. **Mobile-First:** Design at `375px` first, scaling cleanly to `768px` and `1440px` with zero horizontal overflow.

## 3. CORE LAWS OF UX (TESTABLE RULES)
- **Hick's Law & Progressive Disclosure:** Limit primary choices per screen; move secondary settings into drawers, modals, or accordions.
- **Miller's Law & Chunking:** Group nav items, form fields, and metric cards into chunks of 5–7 max.
- **Von Restorff Effect:** Exactly ONE high-contrast primary CTA per viewport section. Keep destructive actions muted/separated and confirmed.
- **Fitts's Law:** Minimum `44x44px` (`min-h-11 min-w-11`) hit area for interactive touch controls.
- **Doherty Threshold (<400ms):** Every action must show immediate feedback via optimistic updates, pending button states, or skeleton loaders matching the final layout geometry.
- **Postel's Law:** Auto-trim inputs, auto-prepend `https://` on URLs where appropriate, and accept flexible input while storing normalized data.
- **Gestalt & Hierarchy:** Group related fields with proximity/cards; keep active states, breadcrumbs, and structural dividers (`border-border` / `border-foreground/20`) clearly legible.
- **Goal-Gradient & Peak-End:** Show clear progress indicators for multi-step or completion workflows and polite, actionable recovery messages on errors.

## 4. MOTION, ACCESSIBILITY & LAYOUT SAFETY
- Restrict UI transitions to `150ms–200ms` (`ease-in-out`). Respect `prefers-reduced-motion`.
- When animating collapsible panels (e.g., sidebars), wrap inner content in a fixed-width container (`w-[280px] shrink-0`) inside `overflow-hidden` so text never squishes or wraps during collapse, and anchor toggle controls outside the collapsing container so they never move off-screen.
- **Keyboard Accessibility:** All interactive flows must work with `Tab`, `Shift+Tab`, `Enter`, `Space`, and `Escape` (for modals/drawers), with visible focus rings (`focus-visible:ring-2`) and semantic labels (`aria-label` on icon-only buttons).
- **Unsaved-Changes Guard:** Protect dirty forms and inline grids with an explicit unsaved-changes confirmation (`beforeunload` + in-app navigation guard) before discarding edits.

## 5. MANDATORY 4 UI STATES (EVERY DATA VIEW)
1. **Empty:** Clear explanation of what belongs here + a single primary action button.
2. **Loading:** Geometry-matched skeletons or spinners triggered in <400ms.
3. **Error:** Non-blaming error banner/toast explaining what failed + a working "Retry" button.
4. **Success:** Clean rendered data + subtle confirmation feedback on mutations (never silent saves).