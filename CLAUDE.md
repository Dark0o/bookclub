@AGENTS.md

# BookClub — Agent Orientation

## What This App Does

Private reading clubs for structured book discussions. Members propose questions, vote on the best ones, and build a permanent archive of the group's top insights.

**Club lifecycle:** DRAFT → ACTIVE → ARCHIVED  
**Core loop:** Admin creates club → invites members → sets weekly reading phases → members propose & vote on questions → best answers get archived to the Grand Library.

---

## Tech Stack (exact versions matter)

| Layer         | Technology                               | Version                        |
| ------------- | ---------------------------------------- | ------------------------------ |
| Framework     | Next.js App Router                       | 16.2.4                         |
| UI runtime    | React                                    | 19.2.4                         |
| Auth          | Clerk (`@clerk/nextjs`)                  | 7.3.x                          |
| Database      | Supabase PostgreSQL + Prisma ORM         | Prisma 7.7                     |
| DB adapter    | `@prisma/adapter-pg`                     | 7.7                            |
| Component lib | shadcn/ui (style: `radix-lyra`)          | 4.3                            |
| CSS           | Tailwind CSS                             | v4 (PostCSS plugin)            |
| Icons         | Phosphor Icons (`@phosphor-icons/react`) | 2.x                            |
| Validation    | Zod                                      | 3.x                            |
| Data fetching | TanStack Query (`@tanstack/react-query`) | 5.x (installed, not yet wired) |

> **Next.js 16 / React 19 warning:** APIs differ significantly from training data. Always check `node_modules/next/dist/docs/` before using any Next.js APIs. Heed deprecation notices.

---

## File Structure

```
app/
  (auth)/             # Public auth routes — sign-in, sign-up (Clerk)
  (dashboard)/        # Protected routes — layout has sidebar + Clerk UserButton
    dashboard/        # Main dashboard: user's clubs list
  (landing)/          # Public marketing page
  layout.tsx          # Root layout: ClerkProvider + syncUserWithDatabase() call
  globals.css         # Tailwind v4 + OKLCh CSS variables

components/
  ui/                 # shadcn/ui primitives (button, card, dialog, input, label, textarea)
  clubs/              # Business components (create-club-dialog.tsx)

lib/
  actions/            # Server actions ('use server') — one file per domain
    user.actions.ts   # syncUserWithDatabase()
    club.actions.ts   # createClub()
  validations/        # Zod schemas — one file per domain, re-exported from index.ts
    user.schema.ts
    club.schema.ts
    index.ts
  db.ts               # Prisma client singleton (PrismaPg adapter)
  utils.ts            # cn() — clsx + tailwind-merge

utils/supabase/       # Supabase clients (browser / server / middleware) — set up but not used for data yet
middleware.ts         # Clerk route protection
prisma/
  schema.prisma       # Source of truth for DB schema
  migrations/         # Never edit manually
generated/            # Prisma client output — gitignored, never edit
```

---

## Architecture Rules

### Server vs Client Components

- **Default to server components** — every page and layout is a server component unless it needs interactivity.
- Mark `'use client'` only when the component uses: state, effects, event handlers, browser APIs, or `useTransition`.
- Never import server-only code (`db`, `auth()`, `currentUser()`) into client components.

### Mutations → Server Actions

- All DB writes go through server actions in `lib/actions/`.
- Server actions always start with `'use server'`.
- Return type pattern: `{ success: true; data: T } | { error: string }`.
- Validate input with Zod before touching the DB.
- Use `revalidatePath()` after mutations that change displayed data.
- Call server actions from client components via `useTransition()` — never `await` directly in event handlers.

### Database Access

- Import `db` from `@/lib/db` — never instantiate `PrismaClient` elsewhere.
- Multi-step writes **must** use `db.$transaction()`.
- The Prisma client output lives in `/generated/` (custom output path in schema.prisma). Import types from there or from `@prisma/client` (re-exported).
- Migrations: `npx prisma migrate dev --name <descriptive-name>` (uses `DIRECT_URL`).
- At runtime, Prisma uses `DATABASE_URL` (pgbouncer-pooled). Never use `DIRECT_URL` in app code.

### Validation

- Define Zod schemas in `lib/validations/<domain>.schema.ts`.
- Export types with `export type Foo = z.infer<typeof fooSchema>`.
- Re-export from `lib/validations/index.ts`.
- Validate in both the client component (fast feedback) and the server action (security).

### Styling

- **Tailwind v4** — config lives in `globals.css`, not `tailwind.config.js`.
- Colors use **OKLCh** (`oklch(L C H)`) — do not hardcode hex values; use CSS variables (`--background`, `--foreground`, `--primary`, etc.).
- Custom fonts: serif = `font-[family-name:var(--font-playfair)]`, mono = `font-[family-name:var(--font-mono)]`.
- Use `cn()` from `@/lib/utils` for conditional/merged class names.

### Components

- shadcn components live in `components/ui/` — never edit them directly; extend via `cva` if needed.
- Business components go in `components/<domain>/` (e.g., `components/clubs/`).
- Use Phosphor Icons (`@phosphor-icons/react`), not Lucide.

---

## Auth (Clerk)

- `middleware.ts` protects all routes except `/`, `/sign-in`, `/sign-up`.
- Server-side: use `auth()` for userId, `currentUser()` for full user object.
- Client-side: use `useAuth()`, `useUser()`, `<UserButton />` from `@clerk/nextjs`.
- User sync: `syncUserWithDatabase()` runs on every root layout render — upserts Clerk user into Postgres. Do not call it anywhere else.
- The Clerk user `id` is the Prisma `User.id` (string, not auto-generated).

---

## Database Schema (Prisma)

Key models and relationships:

```
User (Clerk UID as PK)
  ownedClubs      → Club[]
  memberships     → ClubMembership[]
  questions       → Question[]
  answers         → Answer[]
  votes           → Vote[]

Club
  ownerId         → User
  bookId          → Book
  status          → ClubStatus (DRAFT | ACTIVE | ARCHIVED)
  inviteCode      → String @unique (6-char hex, e.g. "A1B2C3")
  memberships     → ClubMembership[]
  readingPhases   → ReadingPhase[]

ClubMembership  (@@unique [userId, clubId])
  role            → MemberRole (MEMBER | MODERATOR)

ReadingPhase    (weekly reading chunk)
  weekIndex, startUnit, endUnit, unlockDate
  questions       → Question[]

Question
  status          → QuestionStatus (PROPOSED | APPROVED)
  isPinned        → Boolean (admin veto pin)
  upvotesCount    → Int (denormalized count)
  answers         → Answer[]
  votes           → Vote[]

Answer          (self-relation for nested replies)
  parentId        → Answer? (Reddit-style threads)
  replies         → Answer[]

Vote            (@@unique [userId, questionId])
```

---

## Code Style

- **Functions:** Use `const` arrow functions — never `function` declarations.
  ```ts
  const handleSubmit = () => { ... }   // ✓
  function handleSubmit() { ... }      // ✗
  ```
- **Event handlers:** Prefix with `handle` (e.g., `handleSubmit`, `handleOpenChange`).
- **Type imports:** Use `import type` for type-only imports.
- **File naming:** `kebab-case` for files, `PascalCase` for components and types.
- **Async server action results:** Always destructure and return `{ error }` — never throw.

### Comments
- Comments explain **why**, never what — code that needs a "what" comment should be refactored instead.
- Inline JSX section dividers (`{/* Book */}`) are fine. Remove all other obvious comments.

### TypeScript
- No `any` — use `unknown` and narrow, or fix the type properly.
- No non-null assertions (`!`) unless an outer null-check already guarantees the value (e.g., after `if (!userId) return`).
- Prefer `type` over `interface`.

### Next.js / React
- `'use client'` / `'use server'` directives go on line 1, before imports.
- Server components should be `async` — fetch data directly, no `useEffect` for data loading.
- Prefer `Promise.all()` for parallel fetches in server components over sequential `await`.
- No `useEffect` for derived state — compute inline or with `useMemo`.
- Co-locate types with the file that owns them — only extract to a shared file if 3+ files need them.

---

## Environment Variables

```bash
# Clerk
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=
CLERK_SECRET_KEY=

# Supabase (public)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=

# Postgres
DATABASE_URL=          # pgbouncer-pooled — used by Prisma at runtime
DIRECT_URL=            # direct connection — used by Prisma CLI only
```

---

## Common Tasks

### Add a new server action

1. Create or add to `lib/actions/<domain>.actions.ts` with `'use server'` at top.
2. Add Zod schema to `lib/validations/<domain>.schema.ts` and re-export from `index.ts`.
3. Return `{ success: true; ... } | { error: string }`.
4. Call `revalidatePath(...)` after successful mutation.

### Add a new protected page

1. Create `app/(dashboard)/<route>/page.tsx` as an async server component.
2. Get userId via `const { userId } = await auth()`.
3. Fetch data with `db.<model>.findMany(...)`.
4. Add nav link in `app/(dashboard)/layout.tsx` sidebar.

### Add a new public page

1. Create `app/(landing)/<route>/page.tsx` or a new route group.
2. Add to `publicRoutes` in `middleware.ts` if needed.

### Add a shadcn component

```bash
npx shadcn@latest add <component>
```

Components land in `components/ui/`. Use the `radix-lyra` style.

### Prisma schema change

1. Edit `prisma/schema.prisma`.
2. Run `npx prisma migrate dev --name <name>`.
3. Prisma regenerates `/generated/` automatically.
4. Never manually edit migration SQL.

---

## What's Not Yet Built

- Question proposal, voting, and admin pin UI
- Nested answer threads
- Reading phase management and unlock logic
- Invite flow (`/join/[token]`)
- Grand Library (archive of best insights)
- Club settings / admin panel
- TanStack Query integration (installed but not wired)
- Supabase Realtime (for live updates)
