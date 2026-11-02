import { client, db } from "../index";
import { emailLogs, type EmailLog, type NewEmailLog, type EmailCategory, type EmailDeliveryStatus } from "../schema/emails";
import { eq, and, desc, gte, ilike, or, sql, count } from "drizzle-orm";

let hasEnsuredEmailLogsTable = false;
let ensurePromise: Promise<void> | null = null;

/**
 * Ensures email_logs table and indexes exist in PostgreSQL.
 * Provides self-healing so runtime operations never fail with "relation does not exist".
 */
export async function ensureEmailLogsTableExists(): Promise<void> {
  if (hasEnsuredEmailLogsTable) return;
  if (ensurePromise) return ensurePromise;

  ensurePromise = (async () => {
    try {
      await client`
        CREATE TABLE IF NOT EXISTS "email_logs" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          "recipient_email" varchar(255) NOT NULL,
          "recipient_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
          "sender_admin_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
          "category" varchar(50) NOT NULL,
          "milestone" varchar(50),
          "subject" varchar(255) NOT NULL,
          "status" varchar(50) NOT NULL DEFAULT 'sent',
          "error_message" text,
          "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
          "sent_at" timestamp with time zone,
          "created_at" timestamp with time zone NOT NULL DEFAULT now()
        );
      `;

      await client`CREATE INDEX IF NOT EXISTS "email_logs_recipient_email_idx" ON "email_logs" ("recipient_email");`;
      await client`CREATE INDEX IF NOT EXISTS "email_logs_recipient_user_id_idx" ON "email_logs" ("recipient_user_id");`;
      await client`CREATE INDEX IF NOT EXISTS "email_logs_status_idx" ON "email_logs" ("status");`;
      await client`CREATE INDEX IF NOT EXISTS "email_logs_category_idx" ON "email_logs" ("category");`;
      await client`CREATE INDEX IF NOT EXISTS "email_logs_milestone_idx" ON "email_logs" ("milestone");`;
      await client`CREATE INDEX IF NOT EXISTS "email_logs_created_at_idx" ON "email_logs" ("created_at");`;

      hasEnsuredEmailLogsTable = true;
    } catch (err) {
      console.error("[ensureEmailLogsTableExists] Failed to initialize table:", err);
      throw err;
    } finally {
      ensurePromise = null;
    }
  })();

  return ensurePromise;
}

/**
 * Inserts a new email dispatch log into the database.
 */
export async function insertEmailLog(data: NewEmailLog): Promise<EmailLog> {
  await ensureEmailLogsTableExists();

  const [created] = await db
    .insert(emailLogs)
    .values({
      ...data,
      metadata: data.metadata ?? {},
    })
    .returning();

  return created;
}

/**
 * Checks whether an email for a specific category and milestone was sent to a recipient
 * within the given timeframe (default: 48 hours).
 * Used for anti-spam deduplication in the automated Plan Expiry Monitor.
 */
export async function hasRecentMilestoneEmail(
  recipientEmail: string,
  category: EmailCategory,
  milestone: string,
  withinHours: number = 48
): Promise<boolean> {
  await ensureEmailLogsTableExists();

  const cutoff = new Date(Date.now() - withinHours * 60 * 60 * 1000);

  const [existing] = await db
    .select({ id: emailLogs.id })
    .from(emailLogs)
    .where(
      and(
        eq(emailLogs.recipientEmail, recipientEmail.toLowerCase().trim()),
        eq(emailLogs.category, category),
        eq(emailLogs.milestone, milestone),
        eq(emailLogs.status, "sent"),
        gte(emailLogs.createdAt, cutoff)
      )
    )
    .limit(1);

  return Boolean(existing);
}

export interface GetEmailLogsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  category?: EmailCategory | "all";
  status?: EmailDeliveryStatus | "all";
}

export interface PaginatedEmailLogs {
  data: EmailLog[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

/**
 * Fetches paginated, searchable email dispatch records for the admin email logs explorer.
 */
export async function getEmailLogs(params: GetEmailLogsParams = {}): Promise<PaginatedEmailLogs> {
  await ensureEmailLogsTableExists();

  const page = Math.max(1, params.page || 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize || 25));
  const offset = (page - 1) * pageSize;

  const conditions = [];

  if (params.category && params.category !== "all") {
    conditions.push(eq(emailLogs.category, params.category));
  }

  if (params.status && params.status !== "all") {
    conditions.push(eq(emailLogs.status, params.status));
  }

  if (params.search && params.search.trim()) {
    const q = `%${params.search.trim()}%`;
    conditions.push(
      or(
        ilike(emailLogs.recipientEmail, q),
        ilike(emailLogs.subject, q),
        ilike(emailLogs.milestone, q)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countResult] = await db
    .select({ count: count() })
    .from(emailLogs)
    .where(whereClause);

  const total = Number(countResult?.count || 0);
  const totalPages = Math.ceil(total / pageSize);

  const data = await db
    .select()
    .from(emailLogs)
    .where(whereClause)
    .orderBy(desc(emailLogs.createdAt))
    .limit(pageSize)
    .offset(offset);

  return {
    data,
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
    },
  };
}

export interface EmailLogsStats {
  total: number;
  sent: number;
  failed: number;
  planExpiry: number;
}

/**
 * Returns aggregated statistics for outbound email delivery.
 */
export async function getEmailLogsStats(): Promise<EmailLogsStats> {
  await ensureEmailLogsTableExists();

  const [res] = await db
    .select({
      total: count(),
      sent: sql<number>`count(*) filter (where ${emailLogs.status} = 'sent')`,
      failed: sql<number>`count(*) filter (where ${emailLogs.status} = 'failed')`,
      planExpiry: sql<number>`count(*) filter (where ${emailLogs.category} = 'plan_expiry')`,
    })
    .from(emailLogs);

  return {
    total: Number(res?.total || 0),
    sent: Number(res?.sent || 0),
    failed: Number(res?.failed || 0),
    planExpiry: Number(res?.planExpiry || 0),
  };
}

