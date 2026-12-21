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
