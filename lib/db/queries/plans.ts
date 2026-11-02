import { eq, desc, asc, and, count } from "drizzle-orm";
import { db, client } from "../index";
import { plans, type Plan, type NewPlan } from "../schema/plans";
import { users } from "../schema/users";
import { contacts } from "../schema/contacts";
import { campaigns } from "../schema/campaigns";
import { agents } from "../schema/agents";
import { businessCredentials } from "../schema/business-credentials";

let hasEnsuredPlansTable = false;
let ensurePlansPromise: Promise<void> | null = null;

/**
 * Ensures the `plans` table and indexes exist in the PostgreSQL database.
 * Provides self-healing so the app never crashes with "relation plans does not exist".
 * Memoized so it only executes once per server process.
 */
export async function ensurePlansTableExists(): Promise<void> {
  if (hasEnsuredPlansTable) return;
  if (ensurePlansPromise) return ensurePlansPromise;

  ensurePlansPromise = (async () => {
    try {
      await client`
        CREATE TABLE IF NOT EXISTS "plans" (
          "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
          "name" varchar(100) NOT NULL,
          "slug" varchar(100) UNIQUE NOT NULL,
          "description" text,
          "price" numeric(10,2) NOT NULL DEFAULT 0,
          "currency" varchar(10) NOT NULL DEFAULT 'INR',
          "billing_cycle" varchar(20) NOT NULL DEFAULT 'monthly'
            CHECK ("billing_cycle" in ('monthly', 'yearly', 'one_time')),
          "trial_days" integer NOT NULL DEFAULT 0,
          "max_whatsapp_numbers" integer NOT NULL DEFAULT 1,
          "max_team_members" integer NOT NULL DEFAULT 1,
          "max_contacts" integer NOT NULL DEFAULT 1000,
          "max_campaigns" integer NOT NULL DEFAULT 10,
          "max_messages" integer,
          "features" jsonb NOT NULL DEFAULT '{}'::jsonb,
          "is_active" boolean NOT NULL DEFAULT true,
          "is_public" boolean NOT NULL DEFAULT true,
          "sort_order" integer NOT NULL DEFAULT 0,
          "created_at" timestamp with time zone NOT NULL DEFAULT now(),
          "updated_at" timestamp with time zone NOT NULL DEFAULT now()
        );
      `;

      await client`CREATE UNIQUE INDEX IF NOT EXISTS "plans_slug_idx" ON "plans" ("slug");`;
      await client`CREATE INDEX IF NOT EXISTS "plans_is_active_idx" ON "plans" ("is_active");`;
      await client`CREATE INDEX IF NOT EXISTS "plans_is_public_idx" ON "plans" ("is_public");`;
      await client`CREATE INDEX IF NOT EXISTS "plans_sort_order_idx" ON "plans" ("sort_order");`;
      hasEnsuredPlansTable = true;
    } catch (err) {
      console.warn("[ensurePlansTableExists] Warning checking/creating plans table:", err);
    } finally {
      ensurePlansPromise = null;
    }
  })();

  return ensurePlansPromise;
}

function isMissingTableError(err: unknown): boolean {
  if (!err) return false;
  const msg = String(err).toLowerCase();
  const code = (err as any)?.code;
  return code === "42P01" || msg.includes("does not exist") || msg.includes("relation \"plans\"");
}

/**
 * Fetch all plans ordered by sortOrder ascending and createdAt descending
 */
export async function getAllPlans(): Promise<Plan[]> {
  try {
    return await db
      .select()
      .from(plans)
      .orderBy(asc(plans.sortOrder), desc(plans.createdAt));
  } catch (err) {
    if (isMissingTableError(err)) {
      await ensurePlansTableExists();
      try {
        return await db
          .select()
          .from(plans)
          .orderBy(asc(plans.sortOrder), desc(plans.createdAt));
      } catch (retryErr) {
        console.error("[getAllPlans] Retry after table creation failed:", retryErr);
        return [];
      }
    }
    console.error("[getAllPlans] Failed to fetch plans:", err);
    return [];
  }
}

/**
 * Fetch all active and public plans (e.g. for pricing page and customer upgrades)
 */
export async function getActivePublicPlans(): Promise<Plan[]> {
  try {
    return await db
      .select()
      .from(plans)
      .where(and(eq(plans.isActive, true), eq(plans.isPublic, true)))
      .orderBy(asc(plans.sortOrder), desc(plans.createdAt));
  } catch (err) {
    if (isMissingTableError(err)) {
      await ensurePlansTableExists();
      try {
        return await db
          .select()
          .from(plans)
          .where(and(eq(plans.isActive, true), eq(plans.isPublic, true)))
          .orderBy(asc(plans.sortOrder), desc(plans.createdAt));
      } catch {
        return [];
      }
    }
    console.error("[getActivePublicPlans] Failed to fetch active public plans:", err);
    return [];
  }
}

/**
 * Fetch all active plans (isActive = true)
 */
export async function getActivePlans(): Promise<Plan[]> {
  try {
    return await db
      .select()
      .from(plans)
      .where(eq(plans.isActive, true))
      .orderBy(asc(plans.sortOrder), desc(plans.createdAt));
  } catch (err) {
    if (isMissingTableError(err)) {
      await ensurePlansTableExists();
      try {
        return await db
          .select()
          .from(plans)
          .where(eq(plans.isActive, true))
          .orderBy(asc(plans.sortOrder), desc(plans.createdAt));
      } catch {
        return [];
      }
    }
    console.error("[getActivePlans] Failed to fetch active plans:", err);
    return [];
  }
}

/**
 * Error thrown when no subscription plans are found in the database
 */
export class NoPlansAvailableError extends Error {
  constructor(
    message: string = "No subscription plans are currently available in the database. Please configure plans in the admin panel."
  ) {
    super(message);
    this.name = "NoPlansAvailableError";
  }
}

/**
 * Fetch all active public plans, throwing an explicit NoPlansAvailableError if none exist in the database.
 */
export async function requireActivePublicPlans(): Promise<Plan[]> {
  const publicPlans = await getActivePublicPlans();
  if (!publicPlans || publicPlans.length === 0) {
    throw new NoPlansAvailableError();
  }
  return publicPlans;
}

/**
 * Fetch a plan by ID
 */
export async function getPlanById(id: string): Promise<Plan | undefined> {
  try {
    const [plan] = await db
      .select()
      .from(plans)
      .where(eq(plans.id, id))
      .limit(1);
    return plan;
  } catch (err) {
    if (isMissingTableError(err)) {
      await ensurePlansTableExists();
      const [plan] = await db
        .select()
        .from(plans)
        .where(eq(plans.id, id))
        .limit(1);
      return plan;
    }
    console.error(`[getPlanById] Failed to fetch plan ${id}:`, err);
    return undefined;
  }
}

/**
 * Fetch a plan by unique slug
 */
export async function getPlanBySlug(slug: string): Promise<Plan | undefined> {
  try {
    const [plan] = await db
      .select()
      .from(plans)
      .where(eq(plans.slug, slug))
      .limit(1);
    return plan;
  } catch (err) {
    if (isMissingTableError(err)) {
      await ensurePlansTableExists();
      const [plan] = await db
        .select()
        .from(plans)
        .where(eq(plans.slug, slug))
        .limit(1);
      return plan;
    }
    console.error(`[getPlanBySlug] Failed to fetch plan by slug ${slug}:`, err);
    return undefined;
  }
}

/**
 * Helper to generate a unique slug by appending counter if slug already exists
 */
export async function generateUniqueSlug(baseSlug: string, excludeId?: string): Promise<string> {
  const cleanBase = baseSlug.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "plan";
  let candidate = cleanBase;
  let counter = 1;

  while (true) {
    const existing = await getPlanBySlug(candidate);
    if (!existing || (excludeId && existing.id === excludeId)) {
      return candidate;
    }
    candidate = `${cleanBase}-${counter}`;
    counter++;
  }
}

/**
 * Create a new plan with self-healing table check
 */
export async function createPlan(data: NewPlan): Promise<Plan> {
  try {
    const [newPlan] = await db.insert(plans).values(data).returning();
    return newPlan;
  } catch (err) {
    if (isMissingTableError(err)) {
      await ensurePlansTableExists();
      const [newPlan] = await db.insert(plans).values(data).returning();
      return newPlan;
    }
    throw err;
  }
}

/**
 * Update an existing plan by ID
 */
export async function updatePlan(
  id: string,
  data: Partial<Omit<NewPlan, "id" | "createdAt">>
): Promise<Plan | undefined> {
  try {
    const [updated] = await db
      .update(plans)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(plans.id, id))
      .returning();
    return updated;
  } catch (err) {
    if (isMissingTableError(err)) {
      await ensurePlansTableExists();
      const [updated] = await db
        .update(plans)
        .set({
          ...data,
          updatedAt: new Date(),
        })
        .where(eq(plans.id, id))
        .returning();
      return updated;
    }
    throw err;
  }
}

/**
 * Delete a plan by ID
 */
export async function deletePlan(id: string): Promise<boolean> {
  try {
    const deleted = await db.delete(plans).where(eq(plans.id, id)).returning();
    return deleted.length > 0;
  } catch (err) {
    if (isMissingTableError(err)) {
      await ensurePlansTableExists();
      return false;
    }
    throw err;
  }
}

export interface UserPlanUsage {
  contactsCount: number;
  campaignsCount: number;
  agentsCount: number;
  whatsappNumbersCount: number;
  messagesCount: number;
}

export interface UserActivePlanData {
  activePlan: Plan | null;
  isCustomAssigned: boolean;
  usage: UserPlanUsage;
}

/**
 * Fetch the active plan and live quota consumption for a specific user
 */
export async function getUserPlanWithUsage(userId: string): Promise<UserActivePlanData> {
  // 1. Get user record to check assigned planId
  let assignedPlanId: string | null = null;
  try {
    const [userRow] = await db
      .select({ planId: users.planId })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (userRow?.planId) {
      assignedPlanId = userRow.planId;
    }
  } catch (err) {
    console.warn("[getUserPlanWithUsage] Error fetching user planId:", err);
  }

  // 2. Resolve plan strictly: only use the user's explicitly assigned plan. Zero fallback!
  let activePlan: Plan | null = null;
  let isCustomAssigned = false;

  if (assignedPlanId) {
    const assigned = await getPlanById(assignedPlanId);
    if (assigned) {
      activePlan = assigned;
      isCustomAssigned = true;
    }
  }

  // 3. Compute live usage metrics in parallel
  let contactsCount = 0;
  let campaignsCount = 0;
  let agentsCount = 0;
  let whatsappNumbersCount = 0;
  const messagesCount = 0;

  try {
    const [cRes, campRes, agRes, bizRes] = await Promise.all([
      db.select({ count: count() }).from(contacts).where(eq(contacts.userId, userId)),
      db.select({ count: count() }).from(campaigns).where(eq(campaigns.userId, userId)),
      db.select({ count: count() }).from(agents).where(eq(agents.userId, userId)),
      db.select({ phoneNumberId: businessCredentials.phoneNumberId })
        .from(businessCredentials)
        .where(eq(businessCredentials.userId, userId))
        .limit(1),
    ]);

    contactsCount = Number(cRes[0]?.count) || 0;
    campaignsCount = Number(campRes[0]?.count) || 0;
    agentsCount = Number(agRes[0]?.count) || 0;
    whatsappNumbersCount = bizRes[0]?.phoneNumberId ? 1 : 0;
  } catch (metricsErr) {
    console.warn("[getUserPlanWithUsage] Error calculating metrics:", metricsErr);
  }

  return {
    activePlan,
    isCustomAssigned,
    usage: {
      contactsCount,
      campaignsCount,
      agentsCount,
      whatsappNumbersCount,
      messagesCount,
    },
  };
}

/**
 * Assign a specific plan to a user
 */
export async function assignUserPlan(userId: string, planId: string): Promise<Plan | undefined> {
  const targetPlan = await getPlanById(planId);
  if (!targetPlan) {
    throw new Error("Target plan does not exist.");
  }

  await db
    .update(users)
    .set({
      planId,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));

  return targetPlan;
}
