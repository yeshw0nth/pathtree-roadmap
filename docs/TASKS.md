# Implementation Tasks (`docs/TASKS.md`)

> Execute **ONE task at a time** in phase order. Before marking `[x]`, pass Gate 6 (`npm run verify` + 375px/1440px check for UI phases) and update the Session Handoff Log.

## Session Handoff Log (Read First in Fresh Chats)
- **Current Feature:** PathTree v3 — Looseleaf Paper Studio (`feat/looseleaf-studio-v3`)
- **Last Completed Task:** v3 Phase 4 complete (Stubby mascot poses across `/`, `/login`, `/dashboard`, blank canvas, 100% celebrate badge, `/join/[token]`, `error.tsx`, and `not-found.tsx`; Looseleaf paper/tape/stamp polish across all routes; self-contained SVG + PNG full-roadmap poster export with XML escaping & 4 unit tests; vendored Looseleaf patch log recorded in `docs/DECISIONS.md`; all 32 custom files <250 lines, 0 hardcoded colors in `.tsx`, `npm run verify` PASSED: 0 errors, 58/58 tests, 10/10 routes built)
- **Active Migrations Applied:**
  - `20261221102613_init_pathtree_schema.sql`
  - `20261222063930_fix_rls_insert_returning.sql`
  - `20261222072545_add_canvas_data_jsonb.sql`
- **Known Risks / Next Up:** Ready to commit/push `feat/looseleaf-studio-v3`, open PR, confirm green CI, and run the 2-minute live Vercel preview check (Light/Dark Stubby contrast, 375px tap targets, read-only viewer/public gating, and `"Internship"` roadmap regression). Note: 8 benign upstream ESLint warnings remain inside vendored `src/lib/ink/*` and `src/hooks/use-mark-ink.tsx` (`npm run lint` runs plain `eslint` without `--max-warnings 0`, so CI passes cleanly).

---

## v3: Looseleaf Paper Studio (`feat/looseleaf-studio-v3`)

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
