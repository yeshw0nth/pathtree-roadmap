# Product Specification (`docs/SPEC.md`) — PathTree (Structured Roadmap & Goal Planner)

> Single source of truth for Antigravity. Read together with `GEMINI.md`, `docs/TASKS.md`, `docs/DECISIONS.md`, and all 5 skills in `.agent/skills/` before coding.

## 1. Feature Goal & Non-Goals

- **Goal:** Build **PathTree**, a `roadmap.sh`-inspired structured visual tree and roadmap planner where individuals and teams plan daily routines, monthly sprints, or long-term learning/project targets using an automatic central-spine + left/right branch layout, rich node details (notes, links, checklists, deadlines), public read-only sharing (with one-click cloning), and collaborative team editing.
- **Target Users & Roles:**
  - **Owner:** Full CRUD on roadmap, nodes, tasks, links, visibility (`is_public`), and team invite links.
  - **Collaborator (`editor`):** Can add/edit/reorder/delete nodes, update statuses, notes, links, and checklists. Cannot delete the roadmap or change visibility/ownership.
  - **Collaborator (`viewer`) & Public Visitor:** Read-only access to the visual tree and node details drawer (notes, links, checklists). Authenticated visitors viewing a public roadmap can click **Clone to My Maps** to create their own editable copy.
- **Out of Scope (Do Not Build in v1):**
  - Freeform drag-and-drop canvas (`React Flow`, arbitrary `x`/`y` coordinates).
  - Live multiplayer cursors / WebSocket presence.
  - AI roadmap generation or LLM endpoints.
  - File/PDF binary uploads (links only in v1).
  - Email-delivery invite pipelines (use shareable invite links `/join/[token]` instead).

---

## 2. User Flows & URL Structure

### Routes
- `/` — Landing / redirect: authenticated users go to `/dashboard`; unauthenticated users see a clean, flat sign-in / sign-up entry screen (`Email + Password` via Supabase Auth).
- `/login` — Dedicated Auth page (Sign In / Sign Up tabs) with safe relative `?next=` redirect validation.
- `/dashboard` — User's workspace showing **My Roadmaps** and **Shared With Me**, filterable via URL `searchParams` (`?type=all|daily|monthly|target|general&q=...`), plus **Create Roadmap** (Blank or 3 Starter Templates).
- `/roadmaps/[id]` — Main interactive **Structured Auto-Layout Roadmap Editor** (top progress header, legend bar, central milestone spine with left/right branches, node details slide-over drawer, Share & Team Collaborate modal).
- `/r/[shareSlug]` — Public read-only roadmap view (no login required when `is_public = true`; shows **Clone to My Maps** CTA).
- `/join/[token]` — Team invite acceptance page (requires login; redirects via `/login?next=/join/[token]` if signed out; calls `accept_roadmap_invite` RPC and redirects to `/roadmaps/[id]`).

### Primary User Journeys
1. **First-Time Onboarding (Empty State -> First Map):** User signs in -> lands on `/dashboard` -> sees 3 one-click starter templates (*Daily Deep-Work Plan*, *30-Day Skill Sprint*, *Backend Roadmap Mini*) + **Start Blank** -> clicks a template -> Server Action creates roadmap + pre-seeded milestones, branches, tasks, and links atomically -> redirects to `/roadmaps/[id]`.
2. **Structured Auto-Layout Editing:** On `/roadmaps/[id]`, user clicks `+ Add Milestone` to append a center-spine node, or clicks `+ Branch Left` / `+ Branch Right` on any milestone to attach child branch nodes (choosing `solid` or `dotted` connector and `core` / `alternative` / `anytime` priority badge). Layout recalculates automatically with zero overlaps on 375px mobile (stacked clean tree) and 1440px desktop (classic `roadmap.sh` center spine with left/right branching clusters).
3. **Node Details Slide-Over Drawer:** Clicking any milestone or branch opens a right-side Sheet/Drawer displaying:
   - Status segmented toggle (`Pending` | `In Progress` | `Done` | `Skipped`)
   - Priority selector (`Core Recommendation` | `Alternative Option` | `Anytime / Flexible`)
   - Optional Due Date picker
   - Markdown Notes editor (explicit Edit/Save or dirty-state Save button with unsaved-changes guard)
   - Sub-task Checklist (add, toggle complete, delete items; shows mini count e.g. `2/4` on the tree node)
   - Reference Links (title + URL with auto-`https://` normalization, open in new tab, copy link, delete)
   - Reorder controls (Move Up / Move Down) & Delete Node (with confirmation)
4. **Public Sharing & Cloning:** Owner opens **Share & Team** modal -> toggles **Public Read-Only Link** -> copies `/r/[shareSlug]`. Any visitor can inspect nodes read-only; logged-in users can click **Clone to My Maps** (clones roadmap, nodes, tasks, and links into their own account via atomic Postgres RPC).
5. **Team Collaboration:** Owner clicks **Generate Editor Invite Link** (or **Viewer Invite Link**) -> copies `/join/[token]` -> teammate opens link -> joins `roadmap_members` -> can now edit nodes. If two collaborators edit the same node simultaneously, optimistic `version` locking catches the conflict and prompts a reload instead of silently overwriting.

### Edge Cases
- Unauthenticated user visiting `/dashboard` or `/roadmaps/[id]` -> redirected to `/login?next=<encodedPath>`.
- Unauthenticated or non-member visiting a private `/r/[shareSlug]` or deleted roadmap -> clean 404 / Not Found state (never leaks whether the ID exists).
- Expired or max-used `/join/[token]` -> clear recoverable error card with link back to `/dashboard`.
- URL entered without `https://` (e.g., `developer.mozilla.org`) -> normalized to `https://developer.mozilla.org`; `javascript:` / `data:` URLs strictly rejected by Zod.
- Dirty notes in Node Drawer when closing or switching nodes -> unsaved-changes warning confirmation.
- Optimistic lock conflict on node save -> non-blaming inline warning: *"Someone else updated this node. Reload latest changes before saving."*

---

## 3. Data Model & Security (Supabase)

### RLS Pattern
- **Hybrid Pattern (Personal + Team/Workspace + Public Read):**
  - Every table has `ALTER TABLE public.<name> ENABLE ROW LEVEL SECURITY;`.
  - To prevent RLS circular recursion between `roadmaps` and `roadmap_members`, create two `SECURITY DEFINER` helper functions (`SET search_path = public`):
    - `public.can_read_roadmap(p_roadmap_id uuid) RETURNS boolean`: returns `true` if `roadmaps.deleted_at IS NULL` AND (`owner_id = auth.uid()` OR `is_public = true` OR `EXISTS (SELECT 1 FROM public.roadmap_members WHERE roadmap_id = p_roadmap_id AND user_id = auth.uid())`).
    - `public.can_edit_roadmap(p_roadmap_id uuid) RETURNS boolean`: returns `true` if `roadmaps.deleted_at IS NULL` AND (`owner_id = auth.uid()` OR `EXISTS (SELECT 1 FROM public.roadmap_members WHERE roadmap_id = p_roadmap_id AND user_id = auth.uid() AND role = 'editor')`).

### Tables, Columns & Constraints
1. **`public.roadmaps`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
   - `title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120)`
   - `description text NOT NULL DEFAULT ''`
   - `timeframe_type text NOT NULL DEFAULT 'target' CHECK (timeframe_type IN ('daily', 'monthly', 'target', 'general'))`
   - `target_date date` (nullable)
   - `is_public boolean NOT NULL DEFAULT false`
   - `share_slug text UNIQUE NOT NULL` (short URL-safe random slug, e.g., 10 chars)
   - `version integer NOT NULL DEFAULT 1`
   - `deleted_at timestamptz` (nullable soft delete)
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
   - Indexes: `(owner_id, deleted_at)`, `(share_slug)` where `is_public = true`.

2. **`public.roadmap_members`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE`
   - `user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
   - `role text NOT NULL CHECK (role IN ('editor', 'viewer'))`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - Constraint: `UNIQUE (roadmap_id, user_id)`
   - Indexes: `(roadmap_id)`, `(user_id)`.

3. **`public.roadmap_invites`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE`
   - `created_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE`
   - `token text UNIQUE NOT NULL`
   - `role text NOT NULL CHECK (role IN ('editor', 'viewer'))`
   - `expires_at timestamptz NOT NULL`
   - `max_uses integer NOT NULL DEFAULT 25`
   - `uses_count integer NOT NULL DEFAULT 0`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - Index: `(roadmap_id)`, `(token)`.

4. **`public.roadmap_nodes`**
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE`
   - `parent_id uuid REFERENCES public.roadmap_nodes(id) ON DELETE CASCADE` (null for center-spine milestones; references a milestone `id` for branches/groups)
   - `node_kind text NOT NULL DEFAULT 'milestone' CHECK (node_kind IN ('milestone', 'branch', 'group'))`
   - `branch_side text NOT NULL DEFAULT 'center' CHECK (branch_side IN ('center', 'left', 'right'))`
   - `connector_style text NOT NULL DEFAULT 'solid' CHECK (connector_style IN ('solid', 'dotted'))`
   - `title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 140)`
   - `status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done', 'skipped'))`
   - `priority text NOT NULL DEFAULT 'core' CHECK (priority IN ('core', 'alternative', 'anytime'))`
   - `due_date date` (nullable)
   - `notes_md text NOT NULL DEFAULT ''`
   - `sort_order integer NOT NULL DEFAULT 0`
   - `version integer NOT NULL DEFAULT 1`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
   - Indexes: `(roadmap_id, sort_order)`, `(parent_id)`.

5. **`public.roadmap_node_tasks`** (Sub-task checklists inside a node)
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `node_id uuid NOT NULL REFERENCES public.roadmap_nodes(id) ON DELETE CASCADE`
   - `roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE`
   - `title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200)`
   - `is_completed boolean NOT NULL DEFAULT false`
   - `sort_order integer NOT NULL DEFAULT 0`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - `updated_at timestamptz NOT NULL DEFAULT now()`
   - Indexes: `(node_id, sort_order)`, `(roadmap_id)`.

6. **`public.roadmap_node_links`** (Reference URLs inside a node)
   - `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
   - `node_id uuid NOT NULL REFERENCES public.roadmap_nodes(id) ON DELETE CASCADE`
   - `roadmap_id uuid NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE`
   - `title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 120)`
   - `url text NOT NULL CHECK (url ~* '^https?://')`
   - `created_at timestamptz NOT NULL DEFAULT now()`
   - Indexes: `(node_id)`, `(roadmap_id)`.

### Explicit RLS Policies
- **`roadmaps`:**
  - `SELECT`: `public.can_read_roadmap(id)`
  - `INSERT`: `auth.uid() = owner_id`
  - `UPDATE`: `owner_id = auth.uid()` (owner manages title/timeframe/visibility/soft-delete)
  - `DELETE`: `owner_id = auth.uid()`
- **`roadmap_members`:**
  - `SELECT`: `user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.roadmaps r WHERE r.id = roadmap_id AND r.owner_id = auth.uid())`
  - `INSERT` / `UPDATE` / `DELETE`: owner only via `EXISTS (SELECT 1 FROM public.roadmaps r WHERE r.id = roadmap_id AND r.owner_id = auth.uid())` (plus `accept_roadmap_invite` `SECURITY DEFINER` RPC for invite acceptance, and member self-leave `DELETE` where `user_id = auth.uid()`).
- **`roadmap_invites`:**
  - `SELECT` / `INSERT` / `DELETE`: owner only via `EXISTS (SELECT 1 FROM public.roadmaps r WHERE r.id = roadmap_id AND r.owner_id = auth.uid())`.
- **`roadmap_nodes`, `roadmap_node_tasks`, `roadmap_node_links`:**
  - `SELECT`: `public.can_read_roadmap(roadmap_id)`
  - `INSERT`: `public.can_edit_roadmap(roadmap_id)`
  - `UPDATE`: `public.can_edit_roadmap(roadmap_id)`
  - `DELETE`: `public.can_edit_roadmap(roadmap_id)`

### Atomic Postgres RPC Functions
1. `public.accept_roadmap_invite(p_token text) RETURNS uuid`: Validates `auth.uid() IS NOT NULL`, checks token exists, not expired, `uses_count < max_uses`, increments `uses_count`, upserts `(roadmap_id, auth.uid(), role)` into `roadmap_members` (skipping if already owner), and returns `roadmap_id`.
2. `public.clone_public_roadmap(p_share_slug text) RETURNS uuid`: Validates `auth.uid() IS NOT NULL`, verifies source roadmap has `is_public = true AND deleted_at IS NULL`, atomically duplicates the roadmap (owned by `auth.uid()`, `is_public = false`, fresh `share_slug`), remaps `parent_id` UUIDs for all cloned `roadmap_nodes`, duplicates `roadmap_node_tasks` and `roadmap_node_links`, and returns the new `roadmap_id`.

---

## 4. Server Actions, API & Zod Contracts

All mutations live in `src/lib/actions/` (`"use server"`), authenticate via `src/lib/dal/auth.ts` (`supabase.auth.getUser()`), validate with Zod schemas in `src/lib/schemas/roadmap.ts`, return `ActionResult<T>` from `src/lib/action-result.ts`, and call `revalidatePath`.

### Auth Actions (`src/lib/actions/auth.ts`)
- `signInAction({ email, password, next? })` -> `ActionResult<{ redirectTo: string }>` (validates `next` starts with single `/` only).
- `signUpAction({ email, password })` -> `ActionResult<{ needsEmailConfirmation: boolean }>`.
- `signOutAction()` -> signs out and redirects to `/login`.

### Roadmap Actions (`src/lib/actions/roadmaps.ts`)
- `createRoadmapAction({ title, description?, timeframeType, targetDate?, templateId? })` -> `ActionResult<{ id: string }>` (supports `'blank' | 'daily-deep-work' | 'monthly-sprint' | 'backend-mini'`; seeds template nodes/tasks/links cleanly).
- `updateRoadmapMetaAction({ roadmapId, title, description, timeframeType, targetDate, expectedVersion })` -> `ActionResult<{ version: number }>` (owner-only; checks `.eq('version', expectedVersion)` and increments `version`).
- `toggleRoadmapPublicAction({ roadmapId, isPublic })` -> `ActionResult<{ isPublic: boolean; shareSlug: string }>`.
- `softDeleteRoadmapAction({ roadmapId })` -> `ActionResult<void>` (sets `deleted_at = now()`).
- `createInviteLinkAction({ roadmapId, role })` -> `ActionResult<{ token: string; expiresAt: string }>`.
- `acceptInviteAction({ token })` -> `ActionResult<{ roadmapId: string }>` (calls `accept_roadmap_invite` RPC).
- `removeMemberAction({ roadmapId, memberUserId })` -> `ActionResult<void>`.
- `cloneRoadmapAction({ shareSlug })` -> `ActionResult<{ id: string }>` (calls `clone_public_roadmap` RPC).

### Node, Task & Link Actions (`src/lib/actions/nodes.ts`)
- `createNodeAction({ roadmapId, parentId?, nodeKind, branchSide, connectorStyle, title, priority, dueDate? })` -> `ActionResult<{ id: string }>`.
- `updateNodeAction({ nodeId, roadmapId, title, status, priority, dueDate?, connectorStyle, branchSide, notesMd, expectedVersion })` -> `ActionResult<{ version: number }>` (optimistic lock: updates only when `version = expectedVersion`; returns clear conflict error if 0 rows updated).
- `quickToggleNodeStatusAction({ nodeId, roadmapId, status, expectedVersion })` -> `ActionResult<{ version: number }>`.
- `reorderNodeAction({ nodeId, roadmapId, direction: 'up' | 'down' })` -> `ActionResult<void>`.
- `deleteNodeAction({ nodeId, roadmapId })` -> `ActionResult<void>`.
- `addTaskAction({ nodeId, roadmapId, title })` / `toggleTaskAction({ taskId, roadmapId, isCompleted })` / `deleteTaskAction({ taskId, roadmapId })`.
- `addLinkAction({ nodeId, roadmapId, title, url })` (normalizes `https://`, rejects non-http/https schemes) / `deleteLinkAction({ linkId, roadmapId })`.

---

## 5. UI Component Breakdown & 4 Mandatory States

### Visual & UX Direction (`ui-ux-mastery`)
- **Zero Hardcoded Colors:** Use semantic Tailwind v4 tokens (`bg-background`, `bg-card`, `bg-muted`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`, `text-primary-foreground`, `bg-destructive`) plus clean semantic priority/status badges so Light & Dark modes stay crisp and WCAG AA compliant.
- **Structured `roadmap.sh` Layout (`RoadmapCanvas.tsx`):**
  - Top bar: Roadmap title, timeframe badge (`Daily` / `Monthly` / `Target`), optional target date countdown, live progress bar (`X / Y Done · Z%` using `tabular-nums`), **Legend strip** (`Core` / `Alternative` / `Anytime`), **Share & Team** button, and **+ Add Milestone** primary CTA (Von Restorff: 1 high-contrast primary button).
  - Desktop (`>=768px`): 3-column symmetric auto-layout grid per milestone row (`[Left Branches] --- [Center Milestone Node] --- [Right Branches]`) connected by crisp SVG/CSS solid or dotted connector lines and a continuous vertical spine linking milestones top-to-bottom.
  - Mobile (`375px`): Clean vertical milestone spine with indented branch cards beneath each milestone—zero horizontal overflow, `>=44x44px` tap targets.
- **Modular Components (<250 lines each):**
  - `src/components/layout/AppHeader.tsx` (Server/Client split: brand, Dashboard link, theme toggle, user menu + Sign Out)
  - `src/components/dashboard/RoadmapGrid.tsx` (filter bar synced to URL `searchParams`, My Roadmaps + Shared With Me cards, progress bars)
  - `src/components/dashboard/TemplatePickerModal.tsx` (3 starter templates + Start Blank)
  - `src/components/roadmap/RoadmapCanvas.tsx` (auto-layout spine + left/right branches + inline `+ Milestone` / `+ Branch` triggers)
  - `src/components/roadmap/RoadmapNodeCard.tsx` (priority indicator, status pill, due date badge, checklist counter `2/4`, quick-complete click)
  - `src/components/roadmap/NodeDetailDrawer.tsx` (slide-over drawer: status segmented control, priority, due date, Markdown notes with unsaved-changes guard, checklist manager, reference links manager, reorder/delete)
  - `src/components/roadmap/ShareCollaborateDialog.tsx` (Public link toggle + copy, Team invite link generator + member list with remove button)

### 4 Mandatory UI States (Every Data View)
1. **Empty:**
   - `/dashboard` (zero roadmaps): Welcoming card with **3 one-click Starter Template cards** (*Daily Deep-Work Plan*, *30-Day Skill Sprint*, *Backend Roadmap Mini*) + **Start Blank Roadmap** primary CTA.
   - `/roadmaps/[id]` (blank roadmap): Centered spine start node with clear microcopy and a single **+ Add First Milestone** primary CTA.
   - Node Drawer (empty tasks / empty links): Crisp inline prompt (`No sub-tasks yet` / `No reference links yet`) with immediate inline add input.
2. **Loading (<400ms):**
   - Route-level `loading.tsx` skeletons matching card grid geometry (`/dashboard`) and central spine + branch blocks (`/roadmaps/[id]`).
   - Pending button spinners (`useTransition`) on every mutation to prevent double-clicks.
3. **Error (Recoverable):**
   - Route `error.tsx` with non-blaming message + working **Try Again** (`reset()`) button.
   - Mutation failures (including optimistic lock conflicts) display clear inline alert / toast feedback without wiping user input.
4. **Success:**
   - Clean rendered roadmap with instant visual progress updates, subtle save confirmations (`Saved`), and copy-to-clipboard checkmarks.

### Automated Tests (`testing-and-verification`)
- Unit tests (`src/lib/roadmap-utils.test.ts`): progress percentage & rollup math, URL normalization & `javascript:` rejection, structured auto-layout grouping (center spine + left/right branch sorting), and starter template payload integrity.
- Negative RLS Verification Checklist: Verify User B cannot read/edit User A's private roadmap, CAN read when `is_public = true` (but still cannot edit), and CAN edit only after accepting an `editor` invite.

---

## 6. Environment Variables

Already tracked in `.env.example` (no new secrets required for v1):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_APP_URL` (used to build full copyable `/r/[shareSlug]` and `/join/[token]` links; defaults cleanly to `http://localhost:3000` locally)