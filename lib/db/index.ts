import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";

/**
 * Cache database connection in development to prevent connection pool exhaustion
 * during Next.js Hot Module Replacement (HMR).
 */
const globalForDb = globalThis as unknown as {
  conn: postgres.Sql | undefined;
  db: ReturnType<typeof drizzle> | undefined;
};

const connectionString = process.env.DATABASE_URL;

if (!connectionString && process.env.NODE_ENV === "production") {
  console.warn("DATABASE_URL environment variable is missing.");
}

/**
 * Supabase connection options:
 * - `prepare: false` is required when using Supabase Transaction Pooler (PgBouncer / Supavisor).
 * - `max: 10` for concurrency with transaction pooler.
 */
export const client =
  globalForDb.conn ??
  postgres(connectionString || "", {
    prepare: false,
    max: 10,
    connect_timeout: 10,
    idle_timeout: 20,
    max_lifetime: 60 * 30,
    onnotice: (notice) => {
      // Suppress harmless PostgreSQL informational notices (e.g. 42P07 table already exists, 42701 column already exists)
      if (notice.severity === "NOTICE" || notice.severity === "INFO") {
        return;
      }
      console.warn("[Postgres]", notice.message || notice);
    },
  });

export const db = globalForDb.db ?? drizzle({ client });

if (process.env.NODE_ENV !== "production") {
  globalForDb.conn = client;
  globalForDb.db = db;
}

export * from "./schema";
export * from "./queries";


