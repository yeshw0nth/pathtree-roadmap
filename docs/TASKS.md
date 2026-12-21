# Implementation Tasks (`docs/TASKS.md`)

> Execute **ONE task at a time** in phase order. Before marking `[x]`, pass Gate 6 (`npm run verify` + 375px/1440px check) and update the Session Handoff Log.

## Session Handoff Log (Read First in Fresh Chats)
- **Current Feature:** Template v2 Enterprise Production Standard
- **Last Completed Task:** Fixed CI `typecheck` on fresh clones (`next typegen && tsc --noEmit`) — `npm run verify` PASSED
- **Active Migrations Applied:** None
- **Known Risks / Next Up:** Commit & push `typecheck` fix to turn GitHub Actions green, then write `docs/SPEC.md` for first feature

---

## Phase 1: DB & Types
- [ ] Write & push Supabase migration (`npx supabase migration new <snake_case_name>`)
- [ ] Regenerate `src/types/supabase.ts` (`npx supabase gen types typescript --linked > src/types/supabase.ts`)

## Phase 2: Server Actions & Validation
- [ ] Define Zod schemas and `ActionResult<T>` Server Actions in `actions.ts`
- [ ] Verify auth (`supabase.auth.getUser()`), ownership, and rate limits server-side

## Phase 3: UI & 4 States
- [ ] Build Server Component routes & modular Client Components (<250 lines)
- [ ] Verify Empty, Loading (<400ms), Error (with Retry), and Success states + semantic Tailwind v4 tokens

## Phase 4: Tests, Self-Audit & Ship
- [ ] Add Vitest unit tests (`*.test.ts`) for pure logic in `src/lib/` + Negative RLS ("User B") test
- [ ] Pass `npm run verify` (`typecheck` + `lint` + `test` + `build`) and check 375px / 1440px layouts
- [ ] Update Session Handoff Log, record trade-offs in `docs/DECISIONS.md`, and open PR
