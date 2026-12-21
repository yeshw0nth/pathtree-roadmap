---
name: security-and-ops
description: Enforces defense-in-depth auth, distributed rate limiting, concurrency/idempotency, audit trails, observability, and cost ceilings.
---

# SECURITY, DATA INTEGRITY & OPERATIONS STANDARDS

## 1. AUTHENTICATION, AUTHORIZATION & ZERO IDOR
- Treat `middleware.ts` strictly as an optimistic UX redirect—NEVER as your only security boundary.
- Create one central Data Access Layer helper (e.g., `src/lib/dal/auth.ts`) that resolves the verified user from the server Supabase client (`supabase.auth.getUser()`, never `getSession()` on the server).
- Never trust `userId`, `role`, `tenantId`, or `price` from client payloads. Derive them on the server and verify ownership before reading or mutating.
- Validate any `?next=` or `?redirect=` query param to allow ONLY relative paths starting with `/` (blocking `//evil.com` open redirects).

## 2. RATE LIMITING & ABUSE PROTECTION (SERVERLESS-SAFE)
- NEVER implement rate limiting using an in-memory JS `Map` or object (fails on Vercel Serverless).
- For auth, public forms, and AI/LLM endpoints, use a distributed store or edge layer (e.g., Upstash Ratelimit / Redis / WAF) keyed by `userId` and/or client IP, plus a per-user daily/monthly quota check in Supabase for paid AI calls.
- Always set hard `max_tokens` caps on LLM requests and verify third-party webhook signatures cryptographically before processing.

## 3. DATA INTEGRITY, CONCURRENCY & AUDITABILITY
- **Multi-Table Writes:** Wrap mutations touching 2+ tables inside a PostgreSQL RPC function (single atomic transaction).
- **Prevent Overwrites:** On collaborative/editable business records, include a `version integer NOT NULL DEFAULT 1` column and update with `.eq('version', expectedVersion)`—returning a clear conflict error if 0 rows changed.
- **Idempotency:** Use unique `idempotency_key` / external `event_id` constraints on payments, webhooks, and form submissions to block double-submit duplicates.
- **Money & Dates:** Store money as integer minor units (paise/cents) or Postgres `numeric(12,2)` (never JS floats). Store timestamps in UTC (`timestamptz`).
- **Soft Deletes & Audit Logs:** Use `deleted_at timestamptz` on critical user records and log key mutations to an append-only `audit_logs` table when specified in `docs/SPEC.md`.

## 4. OBSERVABILITY & PII HYGIENE
- Include a lightweight `/api/health` route returning `{ ok: true, timestamp }` (and optional DB ping) for external uptime monitoring.
- Log structured JSON on server errors (`{ event, route, userId, code }`) with PII redaction. NEVER log passwords, JWTs, API keys, cookies, emails, phone numbers, or sensitive personal IDs.
- Wire global error boundaries (`src/app/error.tsx` and `src/app/global-error.tsx`) to report unexpected crashes to Sentry (when `NEXT_PUBLIC_SENTRY_DSN` is configured) while showing users a calm recovery screen.

## 5. FILE UPLOADS & ASYNC JOBS
- Never stream large uploads through Next.js API routes; use signed direct-upload URLs with strict size + MIME-type validation and private buckets by default.
- Never run long jobs (>3s: bulk imports, batch emails, multi-step AI) inside a blocking Server Action—design them for a durable background job queue (Inngest / Trigger.dev) when required.