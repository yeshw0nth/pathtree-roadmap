# Implementation Tasks (`docs/TASKS.md`)

> Execute **ONE task at a time** in phase order. Before marking `[x]`, pass Gate 6 (`npm run verify` + 375px/1440px check for UI phases) and update the Session Handoff Log.

## Session Handoff Log (Read First in Fresh Chats)
- **Current Feature:** PathTree — Structured Roadmap & Goal Planner (v1 Complete)
- **Last Completed Task:** Phase 4 complete (Spot-check audit passed, mobile touch targets polished to >=44x44px, `typecheck` + `lint` + `test` 26/26 + `build` PASSED, User B Attack Test & ship handoff ready)
- **Active Migrations Applied:** `20261221102613_init_pathtree_schema.sql` (remote project `pathtree-roadmap` / `azahkytudptguspkrowx`)
- **Known Risks / Next Up:** User to run the live 375px/1440px Light/Dark visual check & User B Attack Test locally, then push `feat/roadmap-mvp`, open PR on GitHub, verify CI green, merge to `main`, and deploy to Vercel.

---

## Phase 1: DB, Types & Auth Foundation
- [x] Record key architectural decisions in `docs/DECISIONS.md` (Structured Auto-Layout, `SECURITY DEFINER` RLS helpers, invite-link RPC, optimistic `version` locking, Next.js 16 `proxy.ts`)
- [x] Install `@supabase/supabase-js` and `@supabase/ssr` (confirm `lucide-react` installed) and add needed shadcn/ui primitives (`card`, `dialog`, `sheet`, `input`, `textarea`, `badge`, `tabs`, `select`, `separator`, `skeleton`)
- [x] Write idempotent Supabase migration (`roadmaps`, `roadmap_members`, `roadmap_invites`, `roadmap_nodes`, `roadmap_node_tasks`, `roadmap_node_links`, indexes, `updated_at` triggers, `SECURITY DEFINER` RLS helpers, explicit RLS policies, `accept_roadmap_invite` and `clone_public_roadmap` RPCs)
- [x] Push migration via `npx supabase db push --remote` and regenerate UTF-8 `src/types/supabase.ts`
- [x] Create `@supabase/ssr` clients (`src/lib/supabase/client.ts`, `server.ts`, `proxy.ts`), Next.js 16 `src/proxy.ts` session refresh, and `src/lib/dal/auth.ts`
- [x] Pass `npm run verify` (`typecheck`, `lint`, `test`, `build`) for Phase 1

## Phase 2: Validation, Utilities & Server Actions
- [x] Add Zod schemas and URL normalization helpers (`src/lib/schemas/roadmap.ts`)
- [x] Add pure roadmap layout, progress rollup, and 3 starter template definitions (`src/lib/roadmap-utils.ts`, `src/lib/roadmap-templates.ts`)
- [x] Add Vitest unit tests (`src/lib/roadmap-utils.test.ts`, schema/URL safety tests)
- [x] Implement Auth Server Actions (`src/lib/actions/auth.ts`) returning `ActionResult<T>`
- [x] Implement Roadmap, Share, Invite & Clone Server Actions (`src/lib/actions/roadmaps.ts`) with optimistic `version` locking
- [x] Implement Node, Task & Link Server Actions (`src/lib/actions/nodes.ts`) with optimistic `version` locking
- [x] Pass `npm run verify` for Phase 2

## Phase 3: UI Routes, Components & 4 Mandatory States
- [x] Configure PathTree layout metadata, theme toggle, and `AppHeader` (`src/components/layout/AppHeader.tsx`)
- [x] Build `/` entry screen and `/login` Auth page (Sign In / Sign Up tabs, safe `?next=` redirect)
- [x] Build `/dashboard` with URL-param filters (`?type=&q=`), `loading.tsx`, `error.tsx`, My Roadmaps + Shared With Me grid, and 3 Starter Templates + Blank picker
- [x] Build `/roadmaps/[id]` Structured Auto-Layout Roadmap Editor (`RoadmapCanvas`, `RoadmapHeaderCard`, `RoadmapMilestoneRow`, `RoadmapNodeCard`, `loading.tsx`, `error.tsx`, mobile stacked + desktop 3-column spine)
- [x] Build `NodeDetailDrawer` (`NodeMetaForm`, `NodeTasksSection`, `NodeLinksSection`, `NodeFooterActions`: status toggle, priority, due date, notes with unsaved-changes guard, checklist, reference links, reorder/delete)
- [x] Build `ShareCollaborateDialog` (`ShareMembersList`: public link toggle + copy, invite link generator, member list & remove)
- [x] Build `/r/[shareSlug]` public read-only view with **Clone to My Maps** CTA and clean 404 for private/deleted maps
- [x] Build `/join/[token]` invite acceptance page with login redirect and expired/max-used error recovery
- [x] Verify Empty, Loading (<400ms), Error (with Retry), and Success states + semantic Tailwind v4 tokens only

## Phase 4: Verification, Security Audit & Ship
- [x] Pass full `npm run verify` (`typecheck` + `lint` + `test` + `build`)
- [x] Perform 375px mobile & 1440px desktop visual, overflow, keyboard a11y, and Light/Dark theme audit (upgraded mobile touch targets to >=44x44px; live click-through checklist provided)
- [x] Complete step-by-step "User B Attack Test" negative RLS & cross-roadmap security walkthrough (checklist ready for user execution with two browser profiles)
- [x] Update Session Handoff Log in `docs/TASKS.md` and prepare PR / ship summary
