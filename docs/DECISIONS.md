# Architecture Decision Log (`docs/DECISIONS.md`)

> Record major technical trade-offs, database patterns, auth/billing choices, and incident lessons here so future AI chat sessions never accidentally undo intentional decisions.

## Entry Template

```markdown
## ADR-000: Short Decision Title
- **Date:** YYYY-MM-DD
- **Status:** Accepted | Superseded | Deprecated
- **Context:** What problem or constraint forced this decision?
- **Decision:** What did we choose to do?
- **Consequences:** What trade-offs or follow-up rules should future sessions respect?
```

---

## ADR-001: v2 Enterprise Production Standard Baseline
- **Date:** 2026-12-21
- **Status:** Accepted
- **Context:** Standardizing `vibe-golden-template` for safe, repeatable full-stack shipping with Next.js App Router, React 19, Tailwind v4, shadcn/ui (`base-nova`), and Supabase.
- **Decision:** Enforce the 7-Gate operating system (`GEMINI.md`), typed `ActionResult<T>` mutations (`src/lib/action-result.ts`), Zod-based env checks (`src/lib/env.ts`), Vitest unit testing (`npm test`), `/api/health`, semantic error boundaries, and CI/CD secret scanning + gated migrations.
- **Consequences:** Every feature must pass `npm run verify` (`typecheck` + `lint` + `test` + `build`) and include unit tests for pure logic in `src/lib/`. Keep `tailwind.config.js/ts` absent (Tailwind v4 CSS-first `@theme` only).

## ADR-002: Structured Auto-Layout Instead of Freeform Canvas
- **Date:** 2026-12-21
- **Status:** Accepted
- **Context:** PathTree needs a `roadmap.sh`-style central milestone spine with left/right branches that works cleanly on both 375px mobile and 1440px desktop without brittle drag coordinates or heavy canvas dependencies.
- **Decision:** Store semantic layout columns (`parent_id`, `node_kind`, `branch_side`, `connector_style`, `sort_order`) in Postgres and compute a deterministic 3-column desktop / stacked mobile tree layout in pure TypeScript (`src/lib/roadmap-utils.ts`). No React Flow or arbitrary `x`/`y` coordinates in v1.
- **Consequences:** Zero overlapping cards across viewports, instant mobile responsiveness, and fully unit-testable layout grouping. Reordering is deterministic (`Move Up` / `Move Down`).

## ADR-003: `SECURITY DEFINER` RLS Helper Functions & Composite Integrity Keys
- **Date:** 2026-12-21
- **Status:** Accepted
- **Context:** Hybrid RLS (owner + `roadmap_members` collaborators + `is_public` readers) causes infinite policy recursion if `roadmaps` policies query `roadmap_members` while `roadmap_members` policies query `roadmaps`. Additionally, child tables (`roadmap_node_tasks`, `roadmap_node_links`) carry `roadmap_id` for fast RLS checks, risking cross-roadmap mismatches if unguarded.
- **Decision:** Define two `SECURITY DEFINER` helpers with locked `search_path = public` (`can_read_roadmap(uuid)` and `can_edit_roadmap(uuid)`). Enforce `UNIQUE (id, roadmap_id)` on `roadmap_nodes` and composite foreign keys `(node_id, roadmap_id)` on tasks/links (and `(parent_id, roadmap_id)` on child nodes) so child rows can never reference a parent from a different roadmap.
- **Consequences:** Zero RLS recursion, single-index permission checks, and database-enforced tenant isolation across all child tables. `can_read_roadmap` is granted to `anon` and `authenticated`; `can_edit_roadmap` and write policies are restricted to `authenticated`.

## ADR-004: Invite-Link & Public Clone Atomic Postgres RPCs
- **Date:** 2026-12-21
- **Status:** Accepted
- **Context:** Team collaboration in v1 excludes email-delivery pipelines, and cloning public roadmaps requires remapping `parent_id` UUIDs across multiple tables without leaving partial copies on failure.
- **Decision:** Use shareable token links (`/join/[token]`) redeemed by `public.accept_roadmap_invite(p_token text)` (`SECURITY DEFINER`, `FOR UPDATE` row lock to prevent `max_uses` races, preserves existing `editor` role against downgrade, skips inserting owners as members). Use `public.clone_public_roadmap(p_share_slug text)` (`SECURITY DEFINER`) to duplicate roadmap, nodes (two-pass UUID remapping via `jsonb`), tasks, and links inside one atomic transaction.
- **Consequences:** Zero orphan clones, race-safe invite limits, and both RPCs revoke `PUBLIC`/`anon` execute rights so only authenticated users can invoke them.

## ADR-005: Optimistic `version` Locking on Collaborative Edits
- **Date:** 2026-12-21
- **Status:** Accepted
- **Context:** Multiple collaborators (`owner` and `editor` members) can edit the same roadmap metadata or node simultaneously without live CRDT/WebSocket syncing.
- **Decision:** Maintain `version integer NOT NULL DEFAULT 1` on `roadmaps` and `roadmap_nodes`. Every update checks `.eq('version', expectedVersion)` and increments `version` atomically, returning a calm conflict `ActionResult` error if 0 rows match.
- **Consequences:** Prevents silent last-write-wins data loss; UI prompts collaborators to reload latest changes before retrying.

## ADR-006: Next.js 16 `src/proxy.ts` for Supabase Session Refresh
- **Date:** 2026-12-21
- **Status:** Accepted
- **Context:** Next.js 16.5.1 replaces the `middleware.ts` file convention with `proxy.ts` (same request interception semantics, zero deprecation warnings).
- **Decision:** Implement Supabase SSR cookie refresh and optimistic UX redirects in `src/proxy.ts` delegating to `src/lib/supabase/proxy.ts`. Never treat `proxy.ts` as the security boundary—every Server Component, Server Action, and Route Handler verifies auth via `src/lib/dal/auth.ts` (`supabase.auth.getUser()`).
- **Consequences:** Clean Next.js 16 build with zero middleware deprecation warnings and defense-in-depth auth enforcement.

## ADR-007: Sketch Canvas v2 — Local-First `canvas_data jsonb` & Colocated Region
- **Date:** 2026-12-22
- **Status:** Accepted (supersedes ADR-002's rigid 3-column layout for v2 canvas)
- **Context:** Users want an Excalidraw-meets-roadmap.sh drag-and-drop canvas with instant local edits and debounced autosave (~700ms). Per-click multi-table writes with `revalidatePath` and strict self-colliding `version` checks created noticeable latency and false conflict banners. Additionally, Vercel functions in `eu-west-1` (invalid Vercel region string) were not explicitly colocated via Vercel's `dub1` region code with the Supabase `aws-0-eu-west-1` project.
- **Decision:**
  1. Add `canvas_data jsonb` and `last_edited_by uuid` to `public.roadmaps` (keeping legacy `roadmap_nodes`, `roadmap_node_tasks`, and `roadmap_node_links` intact per Gate 2 expand-and-contract) and backfill existing roadmaps automatically.
  2. Persist the full Zod-validated `canvas_data` snapshot in one roundtrip via the `public.save_roadmap_canvas` `SECURITY DEFINER` RPC (allowing owners + `editor` collaborators to update ONLY `canvas_data`/`last_edited_by`/`updated_at`, skipping `revalidatePath`, and raising a soft `'conflict'` response only when `last_edited_by <> auth.uid()` and `updated_at > expected_updated_at`).
  3. Set `vercel.json` `"regions": ["dub1"]` to match the verified `aws-0-eu-west-1` Supabase database region (easy 1-line swap to `"bom1"` or `"sin1"` if Supabase is ever relocated).
- **Consequences:** Instant drag/sprout/edit interactions with single-query autosave, zero false self-collision banners, and existing roadmaps preserved without data loss. Legacy relational tables remain until a dedicated contract migration after v2 ships cleanly.

## ADR-008: PathTree v3 — Looseleaf Paper Studio Integration & Safe Radix Avoidance
- **Date:** 2026-12-22
- **Status:** Accepted (Phase 1 Planning Complete)
- **Context:** PathTree uses `shadcn/ui` `base-nova` (`@base-ui/react`). Researching the live `kevintngo/looseleaf` registry (`https://kevintngo.github.io/looseleaf/r/registry.json`, 213 items) confirmed 71 dependency-free UI items and 26 pure lib/hook/theme items, alongside 52 Radix UI items (`dialog`, `sheet`, `select`, `tabs`, `badge`, `context-menu`, `popover`, `sketchpad`, etc.). Additionally, `looseleaf-theme` provides only `:root`/light variables (no `.dark` block), `utils` expects `clsx`/`tailwind-merge` (PathTree uses `cn`), and composite blocks (`sticker-picker`, `error-404`, `error-500`) transitively pull `popover`/`button` that would collide with `@base-ui/react`.
- **Decision:**
  1. **Zero Overwrites on `@base-ui/react`:** Register `@looseleaf` in `components.json`, and install **only** verified zero-Radix core/art items (`ink`, `ink-art`, `ink-doodles`, `ink-mascots`, `ink-stickers`, `ink-paper`, `ink-paper-textures`, `ink-grain-textures`, `ink-recipes`, `ink-icons`, `mascot`, `stamp`, `sticker`, `sticky-note`, `tape`, `doodle`, `empty`, `sketch-export`, `menu-styles`, `use-paper-object`, `use-live-motion`). Never overwrite `src/components/ui/{button,dialog,sheet,select,tabs,badge,card,input,textarea,separator,skeleton}.tsx` or `src/lib/utils.ts`.
  2. **Theme & Font Harmony:** Pair Kevin Sans (`font-hand`, `font-script`, `font-type`) with `Geist`/`Geist_Mono` (prefer self-hosted `.woff2` or graceful CSS fallback so CI builds never fail offline). Bridge `--ll-*` tokens explicitly onto BOTH `:root` (warm cream `#FCFBF4`) and `.dark` (chalkboard `#1D1C22`) in `src/app/globals.css` to maintain WCAG AA contrast.
  3. **Radix-Free Adaptations:** Build custom Paper Context Menus using accessible React + `menu-styles.ts` (plus mobile long-press `Sheet`), build the Sticker Picker inside our existing `@base-ui/react` `Sheet`/`Dialog`, build Sketchpad Mini-Cards with a lightweight bounded SVG stroke pad + `sketch-export`, and compose `error-404`/`error-500` directly from `Mascot` + `Paper` + our existing `Button`.
  4. **Backwards-Compatible `canvas_data` Schema Extensions:** All new fields optional with Zod `.default(...)` so existing saved roadmaps (e.g., `"Internship"`) load cleanly with zero data loss:
     - `node.data.kind`: `'milestone' | 'branch' | 'stickyNote' | 'sketchCard' | 'sticker'` (progress bar counts ONLY `'milestone'` and `'branch'`).
     - Sticky note metadata: `color`, `rotationDeg` (deterministic subtle tilt, pinnable straight `0°`), `text` / `title`.
     - Sticker/stamp metadata: `stickerKey` (Looseleaf art key), `scale`, `rotationDeg`, plus optional `stampKey` badge on roadmap nodes.
     - Sketch card metadata: compact bounded stroke array (`max 60` strokes, `max 200` points/stroke) so JSONB stays fast.
     - Edge metadata: optional `label` text + `style` (`'solid' | 'dotted'`).
     - Canvas metadata: `meta.preTidyPositions: Record<string, { x: number; y: number }> | null` enabling lossless **Tidy <-> Untidy** (Untidy restores only matching node `{ x, y }` coordinates without overwriting titles/notes/checklists/statuses, keeping newly added nodes intact).
- **Consequences:** Playful authentic Looseleaf stationery polish across every route with zero `@base-ui/react`/Radix conflicts, full Dark Mode support, zero breaking DB migrations, and bounded JSONB payload sizes.

### Vendored Looseleaf Patch Log (Keep on Future Registry Syncs)
To pass React 19 / Next.js 16 strict ESLint rules with zero global rule suppression, 3 minimal edits were made inside vendored Looseleaf files in v3 Phase 2:
1. `src/components/ui/boil.tsx` — removed redundant synchronous `setFrame(0)` inside `useEffect`.
2. `src/components/ui/paper.tsx` — added targeted `eslint-disable react-hooks/refs` comment around the `hand` spread ref access.
3. `src/lib/ink/react/hooks.ts` — updated `useMergedRef` to use `refsRef` + `setRefValue` helper.
- **Note on upstream warnings:** `npm run lint` runs plain `eslint` (without `--max-warnings 0`). The 8 pre-existing upstream warnings in `src/lib/ink/*` and `src/hooks/use-mark-ink.tsx` exit `0` and do **not** fail GitHub Actions CI.
- **Note on `tsconfig.json`:** `compilerOptions.target` was bumped from `ES2017` to `ES2020` to support the `/s` RegExp dotAll flag used inside vendored `src/lib/ink/paper/faces.ts`.

## ADR-009: v4 Live Shared Map Sync (Supabase Broadcast + Presence + Authorized DAL Pull)
- **Date:** 2026-12-28
- **Status:** Accepted
- **Context:** Collaborators need near-instant shared map updates, online presence chips, and optional live teammate cursors without requiring Postgres Logical Replication tables or leaking raw `canvas_data` over public Broadcast channels.
- **Decision:**
  1. Use Supabase Realtime **Broadcast + Presence** on channel `roadmap:${roadmapId}`. After `saveRoadmapCanvasAction` succeeds, clients emit only a tiny `{ updatedAt, editedBy, senderName }` ping (zero raw `canvas_data`).
  2. Receiving clients fetch authorized state via `getRoadmapSyncSnapshotAction` (RLS-enforced) or `getPublicRoadmapSyncSnapshotAction` (explicitly checks `is_public = true AND deleted_at IS NULL`, no PII).
  3. Apply updates through `mergeRemoteCanvas` (`src/lib/canvas-sync.ts`): wholesale apply when idle, non-destructive node-level merge when editing disjoint nodes, and a calm queued review pill (`Apply`) when the exact same active node collides.
  4. Flow-space teammate cursors (`screenToFlowPosition`) are throttled to `~60ms` (skip `<3px`), expire after `5s`, require authentication, toggle ON/OFF in `PresenceBar`, and stay hidden on coarse-pointer mobile devices and `prefers-reduced-motion`.
- **Consequences:** Zero database migrations needed, strict RLS privacy preserved, non-disruptive collaborative editing, and calm paper UI cues.
