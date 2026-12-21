---
name: nextjs-app-router
description: Enforces Next.js App Router architecture, Server/Client boundaries, hydration safety, Zod-validated Server Actions, and caching discipline.
---

# NEXT.JS APP ROUTER ENGINEERING STANDARDS

## 1. SERVER vs. CLIENT BOUNDARIES
- Default to **React Server Components (RSC)** for all pages, layouts, and data fetching.
- Add `"use client"` ONLY at the lowest leaf component that requires event handlers, React hooks, or browser APIs.
- Pass serializable props from Server Components down to Client Components. Never pass functions, class instances, or raw DB clients across the boundary.

## 2. HYDRATION SAFETY (ZERO SSR MISMATCHES)
- NEVER read `localStorage`, `sessionStorage`, `window`, `document`, `Date.now()`, `Math.random()`, or locale-dependent `toLocaleDateString()` directly during render.
- If a Client Component depends on browser-only state (theme, sidebar state, persisted UI prefs), gate client-only output behind a mounted state or render a stable SSR fallback until hydrated.
- Validate valid HTML nesting (never nest `<button>` inside `<button>`, `<a>` inside `<a>`, or `<div>` inside `<p>`).

## 3. SERVER ACTIONS & ZOD CONTRACT (`ActionResult<T>`)
- Place all mutations in dedicated `actions.ts` files (`"use server"`).
- Every Server Action must follow this 5-step pipeline:
  1. **Auth Check:** Verify session/permissions via server Supabase client first (never trust client-sent `userId`).
  2. **Zod Validation:** Parse raw input with `schema.safeParse(input)`. Return field errors cleanly on failure.
  3. **Execute Mutation:** Run parameterized Supabase query; explicitly check `{ data, error }`.
  4. **Revalidate:** Call `revalidatePath(...)` or `revalidateTag(...)` so Server Components stay in sync.
  5. **Return Discriminated Union:** Import `ActionResult<T>`, `ok`, and `err` from `src/lib/action-result.ts`:
     ```ts
     export type ActionResult<T = void> =
       | { ok: true; data: T }
       | { ok: false; error: string; fieldErrors?: Record<string, string[]> };
     ```
- Never throw raw database errors to the client; log server-side and return a clear, actionable message.

## 4. ROUTING, URL STATE & FORMS
- Store shareable filters, tabs, search queries, and active entity IDs in **URL params / `searchParams`** rather than ephemeral React Context whenever users should be able to reload or share links.
- Use `useTransition` or React `useActionState` to disable submit buttons during mutations and prevent double submissions.
- Always implement route-level `loading.tsx` and `error.tsx` (with `reset()`) for major segments.