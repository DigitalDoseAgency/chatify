# Coding Standards

Engineering rules for authoring pages, layouts, components, server actions, and handling state in this project.

## Page & Layout Architecture

### Server Components by default
- Render pages, layouts, and static markup as React Server Components (RSC).
- Restrict Client Components (`'use client'`) strictly to interactivity, event listeners, and dynamic client-side state.

### RSC Promise Streaming
- Initiate data fetching in Server Components as unawaited promises.
- Pass unawaited promises directly as props to Client Components.
- Unwrap promises inside Client Components using React 19's `use(promise)` hook wrapped in a `<Suspense fallback={<Skeleton />}>` boundary.

#### Example

```tsx
// app/users/layout.tsx
import type { ReactNode } from "react";

export default function UsersLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      {/* Shared layout elements */}
      {children}
    </div>
  );
}
```

```tsx
// app/users/page.tsx (Server Component)
import { Suspense } from "react";
import { getAllUsers } from "./_actions/users-action";
import UsersList from "./_components/users-list";
import UsersSkeleton from "./_skeletons/users-skeleton";

export default function UsersPage() {
  // Initiate promise without awaiting
  const usersPromise = getAllUsers();

  return (
    <main className="container mx-auto p-6 space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight">Users</h1>
      </header>

      {/* Stream data into client component */}
      <Suspense fallback={<UsersSkeleton />}>
        <UsersList usersPromise={usersPromise} />
      </Suspense>
    </main>
  );
}
```

```tsx
// app/users/_components/users-list.tsx (Client Component)
"use client";

import { use } from "react";
import type { Result } from "@/lib/result";
import type { Users, UserError } from "../_actions/users-action";

interface UsersListProps {
  usersPromise: Promise<Result<Users, UserError>>;
}

export default function UsersList({ usersPromise }: UsersListProps) {
  const result = use(usersPromise);

  if (!result.ok) {
    return (
      <div className="rounded-md border border-destructive/50 p-4 text-sm text-destructive">
        Failed to load users: {result.error.message}
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border rounded-md border">
      {result.value.map((user) => (
        <li key={user.id} className="p-3">
          {user.name}
        </li>
      ))}
    </ul>
  );
}
```

## Route Co-location & Route Boundaries

Keep route-specific assets strictly isolated within the route's directory:

| Path | Purpose | Scope |
| :--- | :--- | :--- |
| `_components/` | Route-specific UI components | Local to route |
| `_actions/` | Route-specific Server Actions (group related actions per file) | Local to route |
| `_skeletons/` | Route-specific loading skeletons for Suspense fallbacks | Local to route |
| `not-found.tsx` | Route-level 404 handler | Alongside route `page.tsx` or `layout.tsx` |
| `error.tsx` | Route-level error boundary (`'use client'`) | Alongside route `page.tsx` or `layout.tsx` |
| `components/` | Shared, reusable cross-route UI components | Project-wide |

## Error Handling: Result Pattern

Model all fallible operations and Server Actions using TypeScript `Result<T, E>` from `@/lib/result`. Do not throw unchecked exceptions across action boundaries.

- Define explicit, domain-specific error types with descriptive messages.
- Return `ok(value)` on success; return `err(error)` on failure.

#### Example

```ts
// app/users/_actions/users-action.ts
"use server";

import { ok, err, type Result } from "@/lib/result";

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface UserError {
  code: "NOT_FOUND" | "UNAUTHORIZED" | "VALIDATION_FAILED" | "INTERNAL_ERROR";
  message: string;
}

export type Users = User[];

export async function getAllUsers(): Promise<Result<Users, UserError>> {
  try {
    // Perform database query or API call
    const users: Users = await fetchUsersFromDb();
    return ok(users);
  } catch (error) {
    return err({
      code: "INTERNAL_ERROR",
      message: error instanceof Error ? error.message : "Failed to retrieve users",
    });
  }
}
```

## React 19 Primitives & Hooks

Apply modern React 19 state and concurrency primitives:

- **`useTransition`**: Wrap pending state transitions for non-blocking Server Action execution.
- **`useOptimistic`**: Provide instant UI feedback during asynchronous mutations.
- **`useLayoutEffect`**: Reserve strictly for synchronous DOM measurements before paint.
- **`<Activity>`**: Preserve DOM elements and state for tabs or views toggled between background and active display (`<Activity mode={isActive ? "visible" : "hidden"}>`).

## UI Components & Runtime

- **UI Primitives**: Build with shadcn/ui. Install components via:
  ```bash
  bunx --bun shadcn@latest add <component, ...>
  ```
  *(or `npx shadcn@latest add <component, ...>`)*
- **Runtime**: Bun / Node.js runtime across the codebase (`packageManager: bun`).
