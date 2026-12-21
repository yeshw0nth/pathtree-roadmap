# Product Specification (`docs/SPEC.md`)

> Single source of truth for Antigravity. Read together with `GEMINI.md`, `docs/TASKS.md`, and `docs/DECISIONS.md` before coding.

## 1. Feature Goal & Non-Goals (Out of Scope)
- **Goal:** <!-- What user problem this solves and measurable success criteria -->
- **Target Users & Roles:** <!-- e.g., Admin, Member, Public -->
- **Out of Scope (Do Not Build):** <!-- Explicit boundaries to prevent scope creep -->

## 2. User Flows & URL Structure
- **Routes:** <!-- e.g., `/dashboard`, `/projects/[id]` -->
- **Primary Journey:** <!-- Step-by-step flow from entry to completion -->
- **Edge Cases:** <!-- Empty inputs, duplicates, expired sessions, concurrent edits -->

## 3. Data Model & RLS Security Pattern
- **RLS Pattern:** <!-- Personal (`auth.uid()`) | Team/Workspace (`EXISTS` membership) | Public Read / Scoped Write -->
- **Tables, Columns & Constraints:** <!-- UUID PK, `created_at`/`updated_at`, FKs + indexes, `UNIQUE NULLS NOT DISTINCT` where nullable -->
- **RLS Policies:** <!-- Explicit `SELECT` / `INSERT` / `UPDATE` / `DELETE` rules -->

## 4. Server Actions / API & Zod Contracts
- **Actions & Endpoints:** <!-- Name, auth/rate-limit requirement, Zod input schema, `ActionResult<T>` return shape, `revalidatePath`/`revalidateTag` target -->

## 5. UI Component Breakdown & 4 Mandatory States
- **Components (<250 lines each):** <!-- Server vs. Client designation + `@/components/ui/*` primitives used -->
- **4 UI States per Data View:**
  - **Empty:**
  - **Loading (<400ms):**
  - **Error (Recoverable Retry):**
  - **Success:**

## 6. Environment Variables
- <!-- Any new `process.env.*` keys to sync immediately into `.env.example` (zero spaces around `=`) -->
