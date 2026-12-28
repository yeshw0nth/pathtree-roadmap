# Implementation Tasks (`docs/TASKS.md`)

> Execute **ONE task at a time** in phase order. Before marking `[x]`, pass Gate 6 (`npm run verify` + 375px/1440px check for UI phases) and update the Session Handoff Log.

## Session Handoff Log (Read First in Fresh Chats)
- **Current Feature:** PathTree v4.1 — Inline Node Sub-Tasks, Bi-Directional Status Sync & Audit Fixes (`feat/inline-tasks-audit-fixes`, branched from `ab376aa`)
- **Last Completed Task:** Inline expandable checklists on colored roadmap cards + List View (`InlineNodeChecklist.tsx`), single-source-of-truth bi-directional checklist↔status sync (`src/lib/checklist-sync.ts` + 5 unit tests), outer-channel cross-edge routing (`compile-pathtree.ts`, `SketchEdge.tsx`, `autoTidyCanvasLayout`), flex toolbar layout (zero top-node clipping), `PresenceBar` outside-click/`Escape` dismiss, sticky note `near` row alignment + read-only footer cleanup, subtle resting handle dots, and wider desktop title pill (`npm run verify` PASSED: 0 errors, 82/82 tests, 10/10 routes built)
- **Active Migrations Applied:**
  - `20261221102613_init_pathtree_schema.sql`
  - `20261222063930_fix_rls_insert_returning.sql`
  - `20261222072545_add_canvas_data_jsonb.sql`
- **Known Risks / Next Up:** Note: `ab376aa` (`fix/roadmap-crash-share-url-import`) is NOT yet merged into `origin/main` (`fb51f1d`). Open PR `feat/inline-tasks-audit-fixes` → `main` to bring in v4 + env/URL fixes + inline checklists together. 8 benign upstream ESLint warnings remain inside vendored `src/lib/ink/*` and `src/hooks/use-mark-ink.tsx` (0 errors, 0 new warnings).

---

## v4: Universal AI Import/Export (`pathtree/v1`) + Live Shared Map Sync (`feat/sync-and-ai-exchange`)

### Phase 1: Exchange Standard & Pure Engine
- [x] Publish `docs/PATHTREE_EXCHANGE_STANDARD.md` and `public/schemas/pathtree-v1.schema.json` (JSON Schema draft 2020-12)
- [x] Build `src/lib/exchange/pathtree-schema.ts` (Zod v4, aliases, node/edge caps, `normalizeAndValidateUrl` guard)
- [x] Build `src/lib/exchange/extract-ai-input.ts` (chat prose / fenced JSON extractor + nested Markdown outline fallback)
- [x] Build `src/lib/exchange/compile-pathtree.ts` (spine/branch auto-layout, sticky placement, verified sticker/stamp resolution, handle inference)
- [x] Build `src/lib/exchange/export-pathtree.ts` (`slim`, `full`, and `markdown` exporters)
- [x] Build `src/lib/exchange/merge-pathtree.ts` (Smart Merge preserving local coordinates, sketches, and completed progress)
- [x] Build `src/lib/exchange/ai-prompts.ts` (Generate, Review & Upgrade, Convert Notes prompt builders)
- [x] Add `src/lib/exchange/pathtree-exchange.test.ts` and pass `npm run verify`

### Phase 2: Radix-Free Import/Export & AI Studio Modal
- [x] Build modular Import/Export & AI Studio modal (`@base-ui/react` `Dialog`/`Tabs`) with upload/drop, paste box, live dry-run preview + warnings
- [x] Support 3 import modes (Create New, Smart Merge, Replace with Undo), 3 export modes (`slim`, `full`, `markdown`), and Copy AI prompt buttons
- [x] Wire cleanly into `CanvasToolbar` and Dashboard without bloating `SketchRoadmapWorkspace.tsx` (`<250` lines)
- [x] Pass `npm run verify` for v4 Phase 2

### Phase 3: Live Shared Map Sync (Supabase Realtime)
- [x] Broadcast ping + authorized DAL pull hook with Presence online collaborator pills (`src/lib/actions/sync.ts`, `src/hooks/useRoadmapRealtime.ts`, `src/components/canvas/PresenceBar.tsx`)
- [x] Non-disruptive node-level merge when idle vs. queued review pill when editing + `visibilitychange` refocus check (`src/lib/canvas-sync.ts` + `canvas-sync.test.ts`)
- [x] Toggleable flow-space live teammate cursors (`src/components/canvas/RemoteCursorsOverlay.tsx`) + read-only live updates on `/r/[shareSlug]`
- [x] Pass `npm run verify` + placeholder-env CI build check + push `feat/sync-and-ai-exchange` for PR review

---

## v3: Looseleaf Paper Studio (`feat/looseleaf-studio-v3` — Merged PR #4)

### Phase 1: Research, Safe Registry Setup & Blueprint
- [x] Sync `main` (`origin/main` @ `31f6785`, includes PRs #1–#3) and branch `feat/looseleaf-studio-v3`
- [x] Fetch and audit live `https://kevintngo.github.io/looseleaf/r/registry.json` (213 items, 15 Stubby poses, stickers, doodles, icons, `rdeps` Radix audit)
- [x] Register `@looseleaf` registry in `components.json` without modifying any `@base-ui/react` primitive
- [x] Record `ADR-008` in `docs/DECISIONS.md` and plan atomic Phases 2–4 in `docs/TASKS.md`

### Phase 2: Safe Looseleaf Core + Schema Extensions + Pure Helpers
- [x] Install verified zero-Radix Looseleaf core/art items (`ink`, `ink-art`, `ink-doodles`, `ink-mascots`, `ink-stickers`, `ink-paper`, `ink-paper-textures`, `ink-grain-textures`, `ink-recipes`, `ink-icons`, `mascot`, `stamp`, `sticker`, `sticky-note`, `tape`, `doodle`, `sketch-export`, `menu-styles`, `use-paper-object`, `use-live-motion`) — verify zero overwrites to `src/components/ui/*` and `src/lib/utils.ts`
- [x] Wire Kevin Sans 3-role font (`font-hand`, `font-script`, `font-type`, self-hosted `.woff2` preferred or non-blocking CSS) and `InkProvider` wrapper cleanly with Next.js 16 SSR/hydration
- [x] Bridge `--ll-*` tokens explicitly onto BOTH `:root` (warm cream `#FCFBF4`) and `.dark` (chalkboard `#1D1C22`) in `src/app/globals.css` with WCAG AA contrast checks
- [x] Extend `src/lib/schemas/canvas.ts` backwards-compatibly (`kind`, `stickyNote`, `sketchCard` bounded strokes, `sticker` + node `stampKey`, `rotationDeg`, edge `label`, `meta.preTidyPositions`)
- [x] Update `src/lib/canvas-utils.ts` (`calculateCanvasProgress` counts only `milestone`/`branch`, `tidyWithSnapshot`, `untidyFromSnapshot`, `promoteStickyToNode`, artifact factory helpers) + Vitest unit tests
- [x] Pass `npm run verify` for v3 Phase 2

### Phase 3: Interaction Redesign & New Paper Artifacts
- [x] Build Radix-free Looseleaf **Paper Context Menus** (Node, Sticky Note, Empty Canvas, Edge) using `menu-styles` + keyboard nav + mobile long-press `Sheet`
- [x] Refine click model: single left-click selects + floating mini-bar + 4-direction `+` sprout handles (no instant drawer hijack); double-click inline rename / canvas quick-create sticky or node / edge wire label editing
- [x] Add **Sticky Notes** node type (seeded tilt, pin straight, pastel washes, **Promote to Roadmap Node**)
- [x] Add **Stickers & Stamps** node type + picker inside `@base-ui/react` `Sheet`/`Dialog` + optional `stampKey` corner stamp on roadmap nodes
- [x] Add **Sketchpad Mini-Cards** (bounded freehand SVG stroke pad, zero Radix, color/thickness/clear, works smoothly in Light & Dark)
- [x] Add **Tidy <-> Untidy** toggle persisting `meta.preTidyPositions` in `canvas_data` without losing edits or newly added nodes
- [x] Add **Focus / Zen Mode** toggle (hide chrome/toolbar clutter) + **Due Soon** strip on editor
- [x] Keep all components `<250 lines`, zero hardcoded colors, pass `npm run verify` for v3 Phase 3

### Phase 4: App-Wide Looseleaf Polish, Audit & Ship
- [x] Add **Stubby** poses across app states: empty dashboard (`sketch`/`search`), blank canvas (`write`), 100% complete (`celebrate`), `/login` & `/` (`point`/`wave`), `error.tsx` (`oops`/`unplug`), `not-found.tsx` (`search`), `/join/[token]` (`carry`/`halt`)
- [x] Polish `/dashboard`, `/login`, `/r/[shareSlug]`, and `/join/[token]` with subtle paper/tape/stamp accents + optional PNG/SVG full-roadmap poster export (`src/lib/poster-export.ts` + tests)
- [x] Pass full `npm run verify` (`typecheck` + `lint` + `test` + `build`) and placeholder-env CI build simulation
- [x] Perform `375px` mobile & `1440px` desktop class audit + record vendored Looseleaf patch log in `docs/DECISIONS.md`
- [x] Update Session Handoff Log in `docs/TASKS.md` and present PR handoff commands

---

## Completed Baseline History
- [x] v1 Phase 1–4: Auth, RLS, Server Actions, 3-column UI & security audit
- [x] v2 Sketch Canvas (`feat/sketch-canvas-v2` + `fix/canvas-blank-render`): `canvas_data jsonb`, `save_roadmap_canvas` RPC, `@xyflow/react` v13 + `roughjs`, `dub1` region, `measured` visibility fix (merged in PRs #1–#3)
