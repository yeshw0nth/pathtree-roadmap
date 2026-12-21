---
name: testing-and-verification
description: Enforces automated Vitest unit tests, negative RLS cross-account security checks, and Playwright E2E smoke tests.
---

# TESTING & VERIFICATION STANDARDS

## 1. UNIT TESTS (VITEST) — REQUIRED FOR BUSINESS LOGIC
- Every pure calculation, permission check, Zod validation schema, parser, or date/money formatter in `src/lib/` MUST have a sibling `*.test.ts` file.
- Test the happy path, empty/boundary inputs, and invalid inputs.
- Run via `npm test` (`vitest run`). Never mock away the core logic being tested.

## 2. NEGATIVE RLS & PERMISSION VERIFICATION (MANDATORY FOR AUTH APPS)
- Never assume `ENABLE ROW LEVEL SECURITY` works without proving it.
- For every user-owned or workspace-scoped table, verify the **User B Attack Test**:
  1. Authenticated as **User A**, create a record and capture its `id`.
  2. Authenticated as **User B** (different user/workspace), attempt `SELECT`, `UPDATE`, and `DELETE` using User A's `id`.
  3. Assert that `SELECT` returns `0` rows and `UPDATE`/`DELETE` affect `0` rows (or fail with permission denied).
  4. Verify unauthenticated (`anon`) requests cannot read/write private tables.

## 3. E2E SMOKE TESTS (PLAYWRIGHT)
- Maintain lightweight Playwright smoke tests covering the app's 3–5 critical journeys:
  - Auth flow (unauthenticated redirect → login → logout).
  - Core Create → Reload page (prove DB persistence) → Edit → Delete flow.
  - Responsive sanity check at `375x812` (mobile) and `1440x900` (desktop) with zero console errors or uncaught page exceptions.

## 4. ANTI-HALLUCINATION PACKAGE RULE
- Before installing any new npm package, verify it is actively maintained, compatible with Next.js App Router + React 19, and has a permissive license (MIT/Apache-2.0/BSD). Never install packages just for trivial 10-line utilities.