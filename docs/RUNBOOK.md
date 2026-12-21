# Operations & Incident Runbook (`docs/RUNBOOK.md`)

> Plain-English checklists for launching safely and recovering quickly when something breaks.

---

## 1. 5-Minute Pre-Launch Gate
Run this checklist right before sharing your app with real users:

- [ ] **Database Backups:** In Supabase Dashboard -> *Project Settings -> Database -> Backups*, confirm automated daily backups (or PITR on Pro) are active.
- [ ] **Spend Caps & Cost Alerts:** Enable spending caps/alerts in Vercel, Supabase, and any AI/LLM provider (OpenAI, Gemini, Anthropic, etc.) so a bug or traffic spike cannot cause a surprise bill.
- [ ] **Preview Deployment Protection:** In Vercel -> *Project Settings -> Deployment Protection*, enable protection on preview URLs so staging environments aren't publicly indexed or abused.
- [ ] **Custom Email DNS:** If sending auth/transactional emails (Resend, Postmark, etc.), verify SPF, DKIM, and DMARC records are green so password resets don't land in spam.
- [ ] **User B Security Test:** Create two test accounts (User A & User B). Prove User B cannot read, edit, or delete User A's records by ID, and logged-out users cannot access private data.
- [ ] **Uptime Monitor:** Point a free monitor (Better Stack, UptimeRobot, etc.) at `https://<your-domain>/api/health` and confirm it alerts you on non-200 responses.
- [ ] **Error Tracking (Sentry):** Set `NEXT_PUBLIC_SENTRY_DSN` in Vercel Production env vars, wire `Sentry.captureException(error)` in `src/app/error.tsx` and `src/app/global-error.tsx`, and trigger one test error to confirm alerts arrive.

---

## 2. 30-Second Vercel Rollback
If a new deploy breaks production:

1. Open **Vercel Dashboard** -> your project -> **Deployments**.
2. Find the most recent **known-good Production** deployment (marked with a green dot).
3. Click the **`⋯`** menu on that deployment -> **Instant Rollback** (or **Promote to Production**).
4. Confirm rollback and immediately open `/api/health` and your core user flow to verify recovery.
5. **Note:** Rollbacks revert app code only—not database migrations. Because all migrations follow expand-and-contract (Gate 2), the previous app version stays compatible with the live schema.

---

## 3. Leaked Key Emergency Rotation
If an API key, token, or secret is accidentally committed to Git or shared publicly:

1. **Rotate First, Clean Later:** Assume any leaked key is already compromised. Immediately generate a new key and revoke the old one:
   - **Supabase:** *Project Settings -> API* (rotate anon/service keys if exposed) and *Database -> Reset database password*.
   - **GitHub / Third-Party APIs (OpenAI, Stripe, Resend, Upstash):** Revoke the exposed key in the provider dashboard and issue a replacement.
2. **Update Environment Variables:** Paste the new key into **Vercel -> Project Settings -> Environment Variables** (Production & Preview) and your local `.env.local`.
3. **Redeploy:** Trigger a fresh Production deployment in Vercel so serverless functions pick up the new key.
4. **Verify & Scan:** Check that Gitleaks passes on your repo and confirm the old key no longer works. Do **not** rely on deleting the commit alone—always revoke the key itself.

---

## 4. Data Recovery / PITR Restore
If data is accidentally deleted or corrupted in production:

1. **Freeze Writes (If Ongoing):** If a bad job or bug is actively corrupting data, roll back the Vercel deploy or disable the offending endpoint immediately.
2. **Pick Recovery Target:**
   - For **soft-deleted rows** (`deleted_at IS NOT NULL`): restore by clearing `deleted_at` via a controlled migration or admin script.
   - For **bulk corruption / hard deletes**: open **Supabase Dashboard -> Project Settings -> Database -> Backups**.
3. **Restore Safely:**
   - On **Pro with PITR**: choose a timestamp **just before** the incident and restore to a **new branch/project first** (safer) or directly if instructed after verifying downtime window.
   - On **Daily Backups**: restore the latest clean snapshot to a separate recovery project, verify the missing rows, and backfill only the affected records.
4. **Reconcile & Prevent:** Verify row counts and app health (`/api/health`), then log the root cause and fix in `docs/DECISIONS.md`.
