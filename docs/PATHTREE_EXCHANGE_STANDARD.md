# PathTree Exchange Standard (`pathtree/v1`)

`pathtree/v1` is a compact, human- and LLM-friendly JSON format for importing, exporting, reviewing, and backing up PathTree roadmaps without fragile canvas coordinates.

- **JSON Schema (Draft 2020-12):** `/schemas/pathtree-v1.schema.json` (`public/schemas/pathtree-v1.schema.json`)
- **Format Identifier:** `"format": "pathtree/v1"` (also accepts `"format": "pathtree"` with optional `"version": "1.0"`)
- **Size Caps:** max `250` nodes, max `400` edges per document

---

## 1. Document Structure

```json
{
  "format": "pathtree/v1",
  "title": "Backend Engineer in 12 Weeks",
  "description": "Hands-on path from HTTP fundamentals to deploying a production API.",
  "timeframe": "target",
  "targetDate": "2027-03-31",
  "nodes": [
    {
      "id": "http",
      "kind": "milestone",
      "title": "HTTP & REST Fundamentals",
      "status": "pending",
      "priority": "core",
      "color": "cream",
      "stamp": "new",
      "tasks": [
        "Explain status codes 2xx/4xx/5xx",
        { "text": "Build 3 CRUD endpoints", "done": true }
      ],
      "links": [
        { "title": "MDN HTTP Guide", "url": "developer.mozilla.org/en-US/docs/Web/HTTP" }
      ]
    },
    {
      "id": "http-alt",
      "kind": "branch",
      "parent": "http",
      "side": "right",
      "title": "Explore GraphQL basics",
      "priority": "alternative",
      "color": "butter"
    },
    {
      "id": "tip-1",
      "kind": "sticky",
      "near": "http",
      "text": "Draw request/response lifecycles on paper first.",
      "color": "butter"
    }
  ],
  "edges": [
    { "from": "http", "to": "http-alt", "style": "dotted", "label": "Optional" }
  ]
}
```

---

## 2. Node Kinds & Shorthand Fields

| `kind` | Accepted Aliases | Counted in Progress? | Notes |
| --- | --- | --- | --- |
| `milestone` | `root`, `stage`, `phase`, `spine` | Yes | Placed along the vertical central spine (`x = 0`). |
| `branch` | `topic`, `step`, `subtopic`, `task` | Yes | Fans out `left` or `right` of its `parent`. |
| `sticky` | `stickyNote`, `sticky_note`, `note`, `tip` | No | Freeform taped note placed near `near`/`parent` with subtle seeded tilt. |
| `sticker` | `badge` | No | Standalone Looseleaf sticker/stamp placed near `near`/`parent`. |
| `sketch` | `sketchCard`, `sketch_card`, `drawing` | No | Mini SVG sketch pad card (preserved in `full` backups; omitted in `slim` AI exports). |

### Key Node Properties
- `id`: Optional short unique identifier (letters, digits, `-`, `_`, max 80 chars). Auto-generated if omitted.
- `title` / `text`: Display title (max 140 chars). For `sticky` nodes, multiline `text` splits cleanly into headline + body.
- `parent`: Optional ID of parent node; compiler creates a matching edge automatically.
- `side`: `"left" | "right" | "center"` (aliases: `l`, `r`, `c`).
- `near`: Optional ID of an anchor node for `sticky` / `sticker` / `sketch` placement.
- `status`: `"pending" | "in_progress" | "done" | "skipped"` (aliases: `todo`, `wip`, `doing`, `complete`, `completed`, `skip`).
- `priority`: `"core" | "alternative" | "anytime"` (aliases: `required`, `must`, `alt`, `optional`, `later`).
- `color`: `"cream" | "butter" | "mint" | "sky" | "lavender" | "rose"` (aliases: `yellow`, `green`, `blue`, `purple`, `pink`).
- `dueDate`: Optional `YYYY-MM-DD` date string.
- `notes`: Optional Markdown notes string (max 20,000 chars). Also accepts `text`, `body`, or `content` as aliases so sticky notes and AI drafts never import blank.
- `tasks` (alias: `checklist`): Array of strings OR `{ text/title, done/isCompleted }` objects (max 100 items).
- `links`: Array of `{ title, url }` objects (max 50 items). Missing schemes default to `https://`; unsafe schemes (`javascript:`, `data:`, `vbscript:`, `file:`) are strictly rejected.
- `stamp`: Optional Looseleaf corner stamp key or semantic alias (`approved`, `draft`, `urgent`, `new`, `received`, `paid`, `void`, `member`). Unknown keys record a friendly warning and are safely skipped.
- `sticker`: Optional Looseleaf sticker key for `kind: "sticker"` nodes (validated against the installed Looseleaf sticker catalog).
- `position`: Optional `{ x, y }` finite coordinates. Omit for AI-generated maps; PathTree auto-lays out clean non-overlapping coordinates.

---

## 3. Edges (`edges[]`)

Each edge links two existing node IDs:
- `from` (or `source`): Source node ID
- `to` (or `target`): Target node ID
- `style`: `"solid" | "dotted"` (alias: `dashed` → `dotted`)
- `label`: Optional short wire pill label (max 60 chars)
- `sourceHandle` / `targetHandle`: Optional `"top" | "right" | "bottom" | "left"` (auto-inferred when omitted so zero wires are ever hidden)

---

## 4. Export Modes

1. **Slim AI JSON:** Strips `position`, `rotationDeg`, `isPinnedStraight`, `preTidyPositions`, and sketch stroke blobs to minimize LLM tokens while keeping full roadmap semantics.
2. **Full Backup JSON:** Lossless backup preserving exact coordinates, `meta.preTidyPositions`, stickers, and sketch card strokes.
3. **Readable Markdown:** Clean `#`/`##` outline with `- [ ]` / `- [x]` checklists, `[Title](url)` links, and `> ` sticky tips.

---

## 5. Markdown Outline Fallback Syntax

When importing raw notes or an LLM response without JSON, PathTree accepts nested Markdown:

```markdown
# Backend Engineer in 12 Weeks

## HTTP & REST Fundamentals
- [x] Explain status codes 2xx/4xx/5xx
- [ ] Build 3 CRUD endpoints
- [MDN HTTP Guide](https://developer.mozilla.org/en-US/docs/Web/HTTP)
> Tip: Draw request/response lifecycles on paper first.

### Explore GraphQL basics
- [ ] Compare REST vs GraphQL queries
```

- `# Title`: Roadmap title
- `## Heading`: Spine `milestone`
- `### Heading`: `branch` attached to the preceding milestone
- `- [ ]` / `- [x]`: Checklist item on the current node
- `[Label](url)`: Link on the current node (still validated for safe `http:`/`https:` schemes)
- `> Note`: Sticky note placed beside the current node
