# Migration: Clerk → Better Auth

This document is a step-by-step instruction set for Claude Code to migrate this Next.js project from Clerk authentication to Better Auth with a Prisma adapter.

---

## Context

- **Framework:** Next.js (App Router)
- **ORM:** Prisma
- **Current auth:** Clerk (`@clerk/nextjs`)
- **Target auth:** Better Auth with Prisma adapter
- **UI components:** Shadcn/ui (already installed)
- **Existing:** `(auth)` route group with layout already in place

---

## Step 1 — Remove Clerk

### 1.1 Uninstall the package

```bash
npm uninstall @clerk/nextjs
```

### 1.2 Remove ClerkProvider from `app/layout.tsx`

- Delete the `<ClerkProvider>` wrapper around the app.
- Remove the `import { ClerkProvider } from '@clerk/nextjs'` line.

### 1.3 Delete Clerk middleware

- Find and delete `middleware.ts` (or `middleware.js`) in the project root if it was created solely for Clerk's `authMiddleware` / `clerkMiddleware`.

### 1.4 Clean environment variables

Open `.env` (and `.env.local` if it exists) and remove all Clerk-related keys:

```
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=...
CLERK_SECRET_KEY=...
NEXT_PUBLIC_CLERK_SIGN_IN_URL=...
NEXT_PUBLIC_CLERK_SIGN_UP_URL=...
NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL=...
NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL=...
```

---

## Step 2 — Update `schema.prisma`

Replace or update the existing `User` model and add the required Better Auth tables. The schema must include: `User`, `Session`, `Account`, and `Verification`. Make sure `ClubMembership` (or any other existing relation) stays linked to the `User` model.

Use this as the target schema (adjust field names to match your existing `User` fields where possible):

```prisma
model User {
  id            String   @id @default(cuid())
  name          String
  email         String   @unique
  emailVerified Boolean  @default(false)
  image         String?
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt

  sessions      Session[]
  accounts      Account[]

  // Keep existing relations
  clubMemberships ClubMembership[]
}

model Session {
  id        String   @id @default(cuid())
  expiresAt DateTime
  token     String   @unique
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  ipAddress String?
  userAgent String?

  userId    String
  user      User     @relation(fields: [userId], references: [id], onDelete: Cascade)
}

model Account {
  id                    String    @id @default(cuid())
  accountId             String
  providerId            String
  userId                String
  user                  User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  accessToken           String?
  refreshToken          String?
  idToken               String?
  accessTokenExpiresAt  DateTime?
  refreshTokenExpiresAt DateTime?
  scope                 String?
  password              String?
  createdAt             DateTime  @default(now())
  updatedAt             DateTime  @updatedAt
}

model Verification {
  id         String    @id @default(cuid())
  identifier String
  value      String
  expiresAt  DateTime
  createdAt  DateTime? @default(now())
  updatedAt  DateTime? @updatedAt
}
```

After updating the schema, run:

```bash
npx prisma migrate dev --name add-better-auth-tables
```

---

## Step 3 — Install Better Auth

```bash
npm install better-auth
```

---

## Step 4 — Create `lib/auth.ts` (server-side auth object)

Create the file `lib/auth.ts` with the following content. Use Google and/or GitHub as social providers — the user will supply the actual keys:

```ts
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma"; // adjust path to your Prisma client

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql", // or "sqlite" / "mysql" depending on the project
  }),
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    },
    github: {
      clientId: process.env.GITHUB_CLIENT_ID!,
      clientSecret: process.env.GITHUB_CLIENT_SECRET!,
    },
  },
  emailAndPassword: {
    enabled: true,
  },
});
```

> **Note for the developer:** Create OAuth credentials in [Google Cloud Console](https://console.cloud.google.com/) and/or [GitHub Developer Settings](https://github.com/settings/developers). Set the callback URL to `http://localhost:3000/api/auth/callback/google` (and `/github`) for local dev.

---

## Step 5 — Create `lib/auth-client.ts` (client-side)

```ts
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
});

export const { signIn, signOut, signUp, useSession } = authClient;
```

---

## Step 6 — Add the Better Auth API route

Create `app/api/auth/[...all]/route.ts`:

```ts
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

export const { GET, POST } = toNextJsHandler(auth);
```

---

## Step 7 — Add environment variables

Add to `.env`:

```
BETTER_AUTH_SECRET=          # generate with: openssl rand -base64 32
BETTER_AUTH_URL=http://localhost:3000

NEXT_PUBLIC_APP_URL=http://localhost:3000

GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=

GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
```

Generate the secret:

```bash
openssl rand -base64 32
```

---

## Step 8 — Replace Clerk components in `(auth)` group

The existing `(auth)` route group and its layout can stay as-is. Replace the Clerk sign-in/sign-up page contents with Shadcn-based forms.

### 8.1 Sign-in page — `app/(auth)/sign-in/page.tsx`

```tsx
"use client";

import { useState } from "react";
import { signIn } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await signIn.email({ email, password, callbackURL: "/dashboard" });
    if (error) setError(error.message ?? "Sign in failed");
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Sign In</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full">Sign In</Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">Or continue with</span></div>
          </div>

          <Button variant="outline" className="w-full" onClick={() => signIn.social({ provider: "google", callbackURL: "/dashboard" })}>
            Google
          </Button>
          <Button variant="outline" className="w-full" onClick={() => signIn.social({ provider: "github", callbackURL: "/dashboard" })}>
            GitHub
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
```

### 8.2 Sign-up page — `app/(auth)/sign-up/page.tsx`

```tsx
"use client";

import { useState } from "react";
import { signUp } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function SignUpPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await signUp.email({ name, email, password, callbackURL: "/dashboard" });
    if (error) setError(error.message ?? "Sign up failed");
  }

  return (
    <div className="flex min-h-screen items-center justify-center">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Create Account</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1">
              <Label htmlFor="name">Name</Label>
              <Input id="name" value={name} onChange={e => setName(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
            </div>
            <div className="space-y-1">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full">Create Account</Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
```

---

## Step 9 — Protect routes with middleware

Create (or replace) `middleware.ts` in the project root:

```ts
import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

export function middleware(request: NextRequest) {
  const session = getSessionCookie(request);

  const isAuthRoute = request.nextUrl.pathname.startsWith("/sign-in") ||
                      request.nextUrl.pathname.startsWith("/sign-up");

  if (!session && !isAuthRoute) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  if (session && isAuthRoute) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
```

---

## Step 10 — Update `app/layout.tsx`

Remove `ClerkProvider`. Better Auth works via API routes and cookies — no provider wrapper is needed in the layout. The layout should be a plain server component.

---

## Step 11 — Reading session in server components

Replace any `auth()` or `currentUser()` Clerk calls with:

```ts
import { auth } from "@/lib/auth";
import { headers } from "next/headers";

const session = await auth.api.getSession({ headers: await headers() });
// session.user is the current user, or null
```

---

## Checklist

- [ ] `@clerk/nextjs` uninstalled
- [ ] `ClerkProvider` removed from layout
- [ ] Old Clerk middleware deleted
- [ ] Clerk env vars removed
- [ ] `schema.prisma` updated with Better Auth tables
- [ ] Prisma migration ran successfully
- [ ] `better-auth` installed
- [ ] `lib/auth.ts` created
- [ ] `lib/auth-client.ts` created
- [ ] `app/api/auth/[...all]/route.ts` created
- [ ] New env vars added (secret generated, OAuth keys filled in)
- [ ] Sign-in page replaced with Shadcn form
- [ ] Sign-up page replaced with Shadcn form
- [ ] `middleware.ts` updated for Better Auth
- [ ] Clerk session calls replaced with `auth.api.getSession`
