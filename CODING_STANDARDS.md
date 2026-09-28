# Coding Standards

Refer to the primary reference at [docs/agents/coding-standards.md](docs/agents/coding-standards.md).

## Quick Summary

- **RSC Streaming**: Default to Server Components; isolate Client Components for interactivity. Initiate unawaited promises in Server Components and resolve with React 19 `use(promise)` inside `<Suspense fallback={<Skeleton />}>`.
- **Route Co-location**:
  - `_components/`: Local UI components.
  - `_actions/`: Local server actions grouped per file.
  - `_skeletons/`: Local loading skeletons.
  - `not-found.tsx` and `error.tsx`: Maintained per layout/route segment.
  - `components/`: Global shared components.
- **Error Handling**: Return `Result<T, E>` with `ok(value)` / `err(error)` from `@/lib/result`. Never throw unchecked errors across Server Action boundaries.
- **React 19 Primitives**: Use `useTransition`, `useOptimistic`, `useLayoutEffect`, and `<Activity>`.
- **UI & Runtime**: shadcn/ui installed via `bunx --bun shadcn@latest add <component>`, Bun runtime throughout.
