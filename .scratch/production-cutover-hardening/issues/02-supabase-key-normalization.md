# 02: Supabase Environment Key Normalization

**What to build:** Universal key resolution across browser clients, server components, and edge middleware so the platform seamlessly authenticates whether `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` is configured in production.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] A unified Supabase key resolver helper checks `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, falling back to `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_ANON_KEY`.
- [x] Browser client, server client, and middleware use the unified resolver to prevent unhandled runtime errors during session refresh.
- [x] Documentation and example environment files (`.env.example`) are updated with the canonical variable definitions.
