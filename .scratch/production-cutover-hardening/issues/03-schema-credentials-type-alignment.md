# 03: Database Schema Business Credentials Type Alignment

**What to build:** Align the Drizzle ORM declaration for `business_credentials.id` with the live PostgreSQL database (`int4` / `serial`) so that all credential queries, inserts, and updates have 100% type purity without runtime type coercion.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Update `business_credentials` primary key definition in the Drizzle schema to reflect the integer/serial column type in the PostgreSQL database.
- [x] Align query helper types (`getBusinessCredentialsByUserId`, `saveBusinessCredentialsForUser`) to return `id: number` while retaining `userId: string` (UUID).
- [x] Verify that fetching and updating business credentials operates cleanly without TypeScript compiler or runtime errors.
