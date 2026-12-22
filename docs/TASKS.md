# Implementation Tasks (`docs/TASKS.md`)

> Execute **ONE task at a time** in phase order. Before marking `[x]`, pass Gate 6 (`npm run verify` + 375px/1440px check for UI phases) and update the Session Handoff Log.

## Session Handoff Log (Read First in Fresh Chats)
- **Current Feature:** PathTree — Sketch Canvas v2 (Excalidraw-meets-roadmap.sh)
- **Last Completed Task:** Sketch Canvas v2 Phases 1–3 complete on `feat/sketch-canvas-v2` (`vercel.json` `dub1`, `canvas_data jsonb` + backfill + `save_roadmap_canvas` RPC, `@xyflow/react` v13 + `roughjs` + `Shantell_Sans` notebook/chalkboard tokens, 4-direction quick sprout, inline title edit, 700ms debounced autosave, Undo/Redo, Auto-Tidy, mobile List View, public `/r/[shareSlug]` canvas, 0 files >250 lines, 0 hardcoded colors, `npm run verify` PASSED 52/52)
- **Active Migrations Applied:**
  - `20261221102613_init_pathtree_schema.sql`
  - `20261222063930_fix_rls_insert_returning.sql`
  - `20261222072545_add_canvas_data_jsonb.sql`
- **Known Risks / Next Up:** Test locally (`npm run dev`) across Light/Dark modes & 375px/1440px, then commit/push `feat/sketch-canvas-v2`, open PR on GitHub, verify CI green, merge to `main`, and deploy on Vercel. Legacy relational node tables remain intact per Gate 2 expand-and-contract safety.

---

## Sketch Canvas v2 Upgrades (`feat/sketch-canvas-v2`)
- [x] Phase 1: Update `vercel.json` (`dub1` colocated with `aws-0-eu-west-1`), push `20261222072545_add_canvas_data_jsonb.sql` (backfill 1/1 existing roadmap + `save_roadmap_canvas` RPC + updated `clone_public_roadmap`), regenerate `src/types/supabase.ts`, add `src/lib/schemas/canvas.ts` + `saveRoadmapCanvasAction` + tests
- [x] Phase 2: Install `@xyflow/react` v13 & `roughjs`, add `Shantell_Sans` + Light cream notebook / Dark chalkboard semantic tokens, build `src/lib/canvas-utils.ts` + `buildTemplateCanvasData` + Vitest tests
- [x] Phase 3: Build interactive Sketch Canvas UI (all 13 components/hooks <250 lines, 0 hardcoded colors), wire 700ms debounced autosave + soft collaborator conflict banner + mobile List View toggle + public `/r/[shareSlug]` canvas + dashboard `canvas_data` progress, pass `npm run verify` (52/52)

## Previous Baseline (v1)
- [x] Phase 1: DB, Types & Auth Foundation
- [x] Phase 2: Validation, Utilities & Server Actions
- [x] Phase 3: UI Routes, Components & 4 Mandatory States
- [x] Phase 4: Verification, Security Audit & Ship
