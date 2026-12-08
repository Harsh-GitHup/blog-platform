# Workspace Rules & Tool Orchestration

This repository is a Next.js 15 App Router platform (Prisma + MongoDB, NextAuth v4, Pusher, UploadThing, Tiptap, Jest, and Playwright). Follow these rules on every task.

---

## 1. Minimal-Code Discipline (Ponytail)

- **Minimum viable diff:** Write the smallest change that solves the exact requirement. Do not refactor unrelated code in the same turn.
- **No speculative abstractions:** Do not create wrapper classes, factory helpers, repository layers, or new utility files for single-use logic. Extend existing files in `app/`, `components/`, and `lib/` first.
- **Flat, explicit control flow:** Prefer early returns over nested conditionals. Do not add defensive `try/catch` blocks that only log and rethrow or mask actionable errors.
- **Zero clutter:** Remove unused imports, dead functions, and comments that merely narrate what the code already says. Match existing TypeScript and Tailwind conventions.

---

## 2. Automatic Live Docs Lookup (Context7 MCP)

Automatically call **Context7** (`resolve-library-id` followed by `get-library-docs`) **before** writing or modifying code whenever a task touches version-sensitive external APIs. Do not guess signatures from memory.

Trigger Context7 automatically when working with:
- **Next.js 15 (`next`):** `async` `params` and `searchParams` in pages/layouts, `await cookies()`, `await headers()`, Server Actions, `revalidatePath`, `revalidateTag`, and route handlers.
- **Prisma (`@prisma/client` / `prisma`):** MongoDB `@db.ObjectId` relations, composite `@@unique` / `@@index` definitions, and nested writes.
- **Auth & Realtime (`next-auth`, `pusher`, `pusher-js`):** JWT/session callbacks, `getServerSession`, middleware matchers, and channel event bindings.
- **Media & Rich Text (`uploadthing`, `@tiptap/*`):** File router middleware, `UTApi.deleteFiles` cleanup, and Tiptap schema/extensions.

---

## 3. High-Risk File Guardrails (Gravitas)

Automatically enforce **Inspect → Scoped Edit → Verify** (using the `gravitas` skill workflow) whenever a task modifies high-blast-radius files:
- `prisma/schema.prisma`
- `lib/auth.ts` and `middleware.ts`
- `app/actions/**` and `app/api/**`
- `components/blog/CommentSection.tsx`

Mandatory steps before and after editing these files:
1. **Inspect call sites first:** Read all imports, callers, and shared TypeScript types referencing the target symbol before writing changes.
2. **Enforce auth & validation:** Every Server Action or API mutation must verify the caller via `getServerSession(authOptions)`, check resource ownership (`authorId`), and validate payloads with Zod.
3. **Verify before finishing:** Run `npx tsc --noEmit` (plus `npx prisma validate` if `prisma/schema.prisma` changed) and report a brief verification summary of modified files and checks passed.

---

## 4. Blogify Data, Media & Abuse Guardrails

Apply these three rules to all pages, route handlers, and Server Actions in `app/`:

1. **MongoDB ObjectId Validation:**
   - Validate every dynamic route `params` ID (`postId`, `commentId`, `userId`, etc.) and Server Action ID input against the 24-character hex ObjectId format (`/^[a-f\d]{24}$/i` or `z.string().regex(/^[a-f\d]{24}$/i)`) **before** calling Prisma (`findUnique`, `update`, `delete`).
   - Return `notFound()` in Server Components or `{ error: "Invalid ID" }` in Server Actions for malformed IDs so Prisma never throws unhandled `P2023` errors.

2. **UploadThing Orphan File Cleanup:**
   - Whenever a post, cover image, or user avatar is deleted or updated with a replacement image URL, extract the UploadThing file key(s) from the previous URL(s) (and any removed inline Tiptap image nodes) and call `utapi.deleteFiles(keys)` on the server.
   - Verify record ownership (`authorId === session.user.id`) in Prisma **before** extracting keys or calling `utapi.deleteFiles`—never accept raw file keys directly from client payloads.
   - Execute `utapi.deleteFiles` after the Prisma write succeeds, catching storage cleanup errors locally so transient UploadThing failures do not break the user-facing response.

3. **Rate-Limiting Server Actions:**
   - Enforce rate limiting at the entry of all state-mutating Server Actions (post creation/edits/deletes, comments/replies, likes/bookmarks, profile updates, and auth mutations) before querying MongoDB.
   - Key limits by `session.user.id` for authenticated actions and client IP (`(await headers()).get("x-forwarded-for")`) for public/auth actions, returning `{ error: "Too many requests. Try again shortly." }` when exceeded.
   - Reuse a single lightweight rate-limit helper in `lib/` rather than duplicating window counters across individual Server Actions.

---

## 5. Automatic Browser & E2E Verification (Playwright MCP)

Automatically invoke **Playwright MCP** after modifying pages in `app/**`, interactive components in `components/**`, auth redirects, or Server Action mutations:
1. **Live UI & console check:** Open the affected route on `http://localhost:3000` (starting `npm run dev` if not already running), inspect the accessibility snapshot, and exercise the changed user flow.
2. **Error & layout audit:** Confirm zero uncaught browser console errors, zero failed network/action requests, and intact layout across desktop and mobile viewports.
3. **Regression coverage:** When adding a user-facing feature or fixing a UI/auth bug, add or update a deterministic spec in `tests/*.spec.ts` and verify `npx playwright test` passes.

---

## 6. Active Spec & Memory Hygiene

- **Single active planner:** If `.planning/STATE.md` (GSD) or `conductor/` exists in the workspace, follow that active tracker rather than generating competing plan directories.
- **Persistent project facts:** Keep repo-specific conventions (such as Pusher channel naming or UploadThing orphan-cleanup flows) updated via `para-memory-files` when architectural patterns change.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
