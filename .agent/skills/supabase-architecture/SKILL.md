---
name: supabase-architecture
description: Enforces Supabase CLI migrations, RLS security patterns, PostgreSQL gotchas (NULLs, UUIDs, JSONB), and typed bounded queries.
---

# SUPABASE & POSTGRESQL STANDARDS

## 1. MIGRATION & TYPE PIPELINE (ZERO MANUAL SQL)
1. Create migration: `npx supabase migration new <snake_case_description>`
2. Write idempotent SQL (`CREATE TABLE IF NOT EXISTS`, `CREATE INDEX IF NOT EXISTS`, explicit `DROP POLICY IF EXISTS` before `CREATE POLICY` when altering).
3. Include `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `created_at timestamptz NOT NULL DEFAULT now()`, and `updated_at timestamptz NOT NULL DEFAULT now()` on all core tables.
4. Add indexes on every foreign key column and frequently filtered composite columns.
5. Push & regenerate types immediately:
   - `npx supabase db push`
   - `npx supabase gen types typescript --linked > src/types/supabase.ts`

## 2. ROW LEVEL SECURITY (CHOOSE THE RIGHT PATTERN FROM `SPEC.md`)
Every table MUST execute `ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;` with explicit `SELECT`, `INSERT`, `UPDATE`, `DELETE` policies. Never leave a table with RLS disabled or open `USING (true)` writes without explicit spec approval.

Select the pattern specified in `docs/SPEC.md`:
- **Pattern A — Personal / User-Owned:** `auth.uid() = user_id` on all operations.
- **Pattern B — Team / Workspace / Department Shared:** Check membership via a `workspace_members` (or `roles`) table using `EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = <table>.workspace_id AND user_id = auth.uid())`.
- **Pattern C — Public Read / Authenticated Write:** Public `SELECT` (`true`) + scoped `INSERT/UPDATE/DELETE` restricted to authenticated owners/admins.

## 3. POSTGRESQL & SUPABASE CLIENT GOTCHAS (PREVENT 400s & SILENT BUGS)
- **UUID vs. Text Slugs:** Never pass human-readable slugs/codes (e.g., `"c2-s1"`) into a `uuid` column filter. Keep surrogate `id uuid` distinct from domain keys (`slug text` / `node_code text`).
- **NULL Equality Trap:** In PostgREST/SQL, `.eq('col', undefined)` or `.eq('col', null)` breaks queries. ALWAYS branch conditionally: use `.eq('col', val)` when present and `.is('col', null)` when absent.
- **Composite Unique Constraints with Nullable Columns:** In PostgreSQL 15+, use `UNIQUE NULLS NOT DISTINCT (col_a, col_b, nullable_col)` if `NULL` should be treated as equal during `UPSERT` conflict resolution.
- **Parent-Before-Child Upserts:** When inserting child records referencing a parent foreign key that may not exist yet, explicitly `UPSERT` the parent first (`.select('id').single()`) and use the returned UUID.
- **Supavisor vs. Direct Connection Ports:** Use Supavisor transaction pooler port `6543` for serverless app runtime connections (with prepared statements disabled when using direct Postgres drivers) and direct/session port `5432` for CLI migrations, DDL, and type generation.

## 4. RELATIONAL vs. JSONB DISCIPLINE
- Use **normalized relational columns** for anything queried, filtered, sorted, joined, or used in RLS.
- Use **`jsonb`** strictly for genuinely variable/user-defined payloads (e.g., dynamic spreadsheets, form templates, rich-text ASTs), and ALWAYS validate the JSONB shape with Zod before writing.

## 5. CLIENT USAGE & BOUNDED QUERIES
- Use `@supabase/ssr` with separate `createServerClient` (Server Components / Actions / Route Handlers) and `createBrowserClient` (Client Components only when realtime/auth UI requires it).
- Every list query MUST include `.limit(50)` (or `.range(from, to)`) and select explicit columns (`.select('id, title, status')`) instead of unbounded `SELECT *`.