import { eq, desc, count, or, and, sql, inArray } from "drizzle-orm";
import { db, client } from "../index";
import {
  users,
  businessCredentials,
  contacts,
  campaigns,
  type User,
  type NewUser,
} from "../schema";

export interface AdminUserDetails {
  id: string;
  username: string;
  email: string;
  phoneNumber: string | null;
  role: string;
  status: string;
  planId?: string | null;
  createdAt: Date;
  updatedAt: Date | null;
  wabaId: string | null;
  phoneNumberId: string | null;
  messageLimitByMeta: string | null;
  isWhatsAppConnected: boolean;
  totalContacts: number;
  totalCampaigns: number;
  adAccountId?: string | null;
  facebookPageId?: string | null;
  metaDatasetId?: string | null;
  hasMetaAdsToken?: boolean;
  isCartEnabled?: boolean;
  isCatalogVisible?: boolean;
}

/**
 * Fetch all users with full details, WhatsApp credentials, and metrics for Admin portal.
 * Defaults to fetching only 'business' and 'user' roles (excluding admin accounts).
 */
async function fetchAllUsersWithDetailsInternal(
  roles: ("business" | "user" | "admin")[] = ["business", "user"]
): Promise<AdminUserDetails[]> {
  const userRowsPromise = db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      phoneNumber: users.phoneNumber,
      role: users.role,
      status: users.status,
      planId: users.planId,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
      wabaId: businessCredentials.wabaId,
      phoneNumberId: businessCredentials.phoneNumberId,
      messageLimitByMeta: businessCredentials.messageLimitByMeta,
      adAccountId: businessCredentials.adAccountId,
      facebookPageId: businessCredentials.facebookPageId,
      metaDatasetId: businessCredentials.metaDatasetId,
      metaAdsAccessToken: businessCredentials.metaAdsAccessToken,
      isCartEnabled: businessCredentials.isCartEnabled,
      isCatalogVisible: businessCredentials.isCatalogVisible,
    })
    .from(users)
    .leftJoin(businessCredentials, eq(users.id, businessCredentials.userId))
    .where(inArray(users.role, roles))
    .orderBy(desc(users.createdAt));

  // Get contact counts grouped by userId
  const contactCountsPromise = db
    .select({
      userId: contacts.userId,
      count: count(contacts.id),
    })
    .from(contacts)
    .groupBy(contacts.userId);

  // Get campaign counts grouped by userId
  const campaignCountsPromise = db
    .select({
      userId: campaigns.userId,
      count: count(campaigns.id),
    })
    .from(campaigns)
    .groupBy(campaigns.userId);

  const [userRows, contactCounts, campaignCounts] = await Promise.all([
    userRowsPromise,
    contactCountsPromise,
    campaignCountsPromise,
  ]);

  const contactCountMap = new Map<string, number>();
  for (const row of contactCounts) {
    if (row.userId) {
      contactCountMap.set(row.userId, Number(row.count) || 0);
    }
  }

  const campaignCountMap = new Map<string, number>();
  for (const row of campaignCounts) {
    if (row.userId) {
      campaignCountMap.set(row.userId, Number(row.count) || 0);
    }
  }

  return userRows.map((u) => ({
    id: u.id,
    username: u.username,
    email: u.email,
    phoneNumber: u.phoneNumber,
    role: u.role,
    status: u.status,
    planId: u.planId || null,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    wabaId: u.wabaId,
    phoneNumberId: u.phoneNumberId,
    messageLimitByMeta: u.messageLimitByMeta,
    isWhatsAppConnected: Boolean(u.wabaId && u.phoneNumberId),
    totalContacts: contactCountMap.get(u.id) || 0,
    totalCampaigns: campaignCountMap.get(u.id) || 0,
    adAccountId: u.adAccountId || null,
    facebookPageId: u.facebookPageId || null,
    metaDatasetId: u.metaDatasetId || null,
    hasMetaAdsToken: Boolean(u.metaAdsAccessToken),
    isCartEnabled: Boolean(u.isCartEnabled),
    isCatalogVisible: Boolean(u.isCatalogVisible),
  }));
}

/**
 * Fetch all users with full details, WhatsApp credentials, and metrics for Admin portal.
 * Defaults to fetching only 'business' and 'user' roles (excluding admin accounts).
 * Includes automatic 1-shot retry for connection pool resilience.
 */
export async function getAllUsersWithDetails(
  roles: ("business" | "user" | "admin")[] = ["business", "user"]
): Promise<AdminUserDetails[]> {
  try {
    return await fetchAllUsersWithDetailsInternal(roles);
  } catch (err: any) {
    console.warn("[getAllUsersWithDetails] Query attempt 1 failed, retrying once...", err?.message);
    try {
      return await fetchAllUsersWithDetailsInternal(roles);
    } catch (retryErr) {
      console.error("[getAllUsersWithDetails] Query retry failed:", retryErr);
      return [];
    }
  }
}

let hasEnsuredUserColumns = false;
let ensureUserColumnsPromise: Promise<void> | null = null;

/**
 * Ensures multi-admin columns and indexes exist on the users table in PostgreSQL.
 * Provides self-healing so login and admin operations never fail with column missing errors.
 */
export async function ensureUserColumnsExist(): Promise<void> {
  if (hasEnsuredUserColumns) return;
  if (ensureUserColumnsPromise) return ensureUserColumnsPromise;

  ensureUserColumnsPromise = (async () => {
    try {
      await client`
        ALTER TABLE "users" 
        ADD COLUMN IF NOT EXISTS "admin_role" varchar(50),
        ADD COLUMN IF NOT EXISTS "admin_permissions" jsonb DEFAULT '[]'::jsonb,
        ADD COLUMN IF NOT EXISTS "must_change_password" boolean DEFAULT false NOT NULL,
        ADD COLUMN IF NOT EXISTS "created_by_admin_id" uuid;
      `;
      await client`
        CREATE INDEX IF NOT EXISTS "users_admin_role_idx" ON "users" ("admin_role");
      `;
      await client`
        UPDATE "users" 
        SET 
          "admin_role" = 'super_admin',
          "admin_permissions" = '["manage_users","manage_subscriptions","manage_plans","manage_waba","manage_tickets","view_telemetry","view_audit_logs","manage_settings"]'::jsonb
        WHERE "role" = 'admin' AND ("admin_role" IS NULL OR "admin_role" = '');
      `;
      hasEnsuredUserColumns = true;
    } catch (err: any) {
      console.warn("[ensureUserColumnsExist] Warning ensuring user columns:", err?.message || err);
    } finally {
      ensureUserColumnsPromise = null;
    }
  })();

  return ensureUserColumnsPromise;
}

/**
 * Fetch a user by ID with automatic 1-shot retry for transient connection resilience
 */
export async function getUserById(id: string): Promise<User | undefined> {
  await ensureUserColumnsExist();
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user;
  } catch (err: any) {
    if (err?.message?.includes("does not exist") || err?.code === "42703") {
      hasEnsuredUserColumns = false;
      await ensureUserColumnsExist();
    }
    console.warn(`[getUserById] Query attempt 1 failed (${err?.message || "connection error"}), retrying once...`);
    const [retryUser] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return retryUser;
  }
}

/**
 * Fetch a user by Email
 */
export async function getUserByEmail(email: string): Promise<User | undefined> {
  await ensureUserColumnsExist();
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    return user;
  } catch (err: any) {
    if (err?.message?.includes("does not exist") || err?.code === "42703") {
      hasEnsuredUserColumns = false;
      await ensureUserColumnsExist();
      const [retry] = await db
        .select()
        .from(users)
        .where(eq(users.email, email))
        .limit(1);
      return retry;
    }
    throw err;
  }
}

/**
 * Fetch a user by Username
 */
export async function getUserByUsername(username: string): Promise<User | undefined> {
  await ensureUserColumnsExist();
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  return user;
}

/**
 * Fetch a user by username or email (case-insensitive fallback) in a single fast query
 */
export async function getUserByUsernameOrEmail(
  identifier: string
): Promise<User | undefined> {
  await ensureUserColumnsExist();
  const clean = identifier.trim();
  const lower = clean.toLowerCase();
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(
        or(
          eq(users.username, clean),
          eq(users.email, lower),
          sql`lower(${users.username}) = ${lower}`
        )
      )
      .limit(1);
    return user;
  } catch (err: any) {
    if (err?.message?.includes("does not exist") || err?.code === "42703") {
      hasEnsuredUserColumns = false;
      await ensureUserColumnsExist();
      const [retry] = await db
        .select()
        .from(users)
        .where(
          or(
            eq(users.username, clean),
            eq(users.email, lower),
            sql`lower(${users.username}) = ${lower}`
          )
        )
        .limit(1);
      return retry;
    }
    throw err;
  }
}

/**
 * Create a new user
 */
export async function createUser(data: NewUser): Promise<User> {
  const [newUser] = await db.insert(users).values(data).returning();
  return newUser;
}

/**
 * Update an existing user by ID
 */
export async function updateUser(
  id: string,
  data: Partial<Omit<NewUser, "id" | "createdAt">>
): Promise<User | undefined> {
  const [updatedUser] = await db
    .update(users)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(users.id, id))
    .returning();
  return updatedUser;
}

/**
 * Delete a user and cascade delete all associated data across all child tables
 * within an atomic database transaction.
 */
export async function deleteUserWithCascade(id: string): Promise<boolean> {
  return await db.transaction(async (tx) => {
    // 1. Delete ticket messages for tickets owned by user or sent by user
    await tx.execute(sql`
      DELETE FROM "ticket_messages" 
      WHERE "sender_id" = ${id}::uuid 
         OR "ticket_id" IN (SELECT "id" FROM "tickets" WHERE "user_id" = ${id}::uuid);
    `);

    // 2. Unassign user from any tickets assigned to them
    await tx.execute(sql`
      UPDATE "tickets" 
      SET "assigned_to" = NULL 
      WHERE "assigned_to" = ${id}::uuid;
    `);

    // 3. Delete tickets owned by user
    await tx.execute(sql`
      DELETE FROM "tickets" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 4. Delete WhatsApp orders
    await tx.execute(sql`
      DELETE FROM "whatsapp_orders" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 5. Delete flow sessions
    await tx.execute(sql`
      DELETE FROM "flow_sessions" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 8. Delete flow nodes and flow edges
    await tx.execute(sql`
      DELETE FROM "flow_edges" 
      WHERE "flow_id" IN (SELECT "id" FROM "flows" WHERE "user_id" = ${id}::uuid);
    `);
    await tx.execute(sql`
      DELETE FROM "flow_nodes" 
      WHERE "flow_id" IN (SELECT "id" FROM "flows" WHERE "user_id" = ${id}::uuid);
    `);

    // 9. Delete flows
    await tx.execute(sql`
      DELETE FROM "flows" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 10. Delete campaign messages and campaign flows
    await tx.execute(sql`
      DELETE FROM "campaign_messages" 
      WHERE "campaign_id" IN (SELECT "id" FROM "campaigns" WHERE "user_id" = ${id}::uuid);
    `);
    await tx.execute(sql`
      DELETE FROM "campaign_flows" 
      WHERE "campaign_id" IN (SELECT "id" FROM "campaigns" WHERE "user_id" = ${id}::uuid);
    `);

    // 11. Delete campaigns
    await tx.execute(sql`
      DELETE FROM "campaigns" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 12. Delete live chat messages
    await tx.execute(sql`
      DELETE FROM "messages" 
      WHERE "business_id" = ${id}::uuid;
    `);

    // 13. Delete conversations
    await tx.execute(sql`
      DELETE FROM "conversations" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 14. Delete contacts
    await tx.execute(sql`
      DELETE FROM "contacts" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 16. Delete Meta Ads records
    await tx.execute(sql`
      DELETE FROM "meta_ads" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 17. Delete live chat settings
    await tx.execute(sql`
      DELETE FROM "live_chat_settings" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 18. Delete business settings
    await tx.execute(sql`
      DELETE FROM "business_settings" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 19. Delete business credentials
    await tx.execute(sql`
      DELETE FROM "business_credentials" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 20. Delete agents
    await tx.execute(sql`
      DELETE FROM "agents" 
      WHERE "user_id" = ${id}::uuid;
    `);

    // 21. Delete the user record
    const deleted = await tx.delete(users).where(eq(users.id, id)).returning();
    return deleted.length > 0;
  });
}

/**
 * Delete a user by ID (delegates to deleteUserWithCascade)
 */
export async function deleteUser(id: string): Promise<boolean> {
  return deleteUserWithCascade(id);
}

// Aliases for profile queries
export const getProfileById = getUserById;
export const getProfileByEmail = getUserByEmail;
export const getProfileByUsername = getUserByUsername;
export const createProfile = createUser;
export const updateProfile = updateUser;
export const deleteProfile = deleteUser;

export interface AdministratorRecord {
  id: string;
  username: string;
  email: string;
  phoneNumber: string | null;
  role: string;
  adminRole: "super_admin" | "admin";
  adminPermissions: string[];
  mustChangePassword: boolean;
  createdByAdminId: string | null;
  status: string;
  createdAt: Date;
  updatedAt: Date | null;
}

/**
 * Fetch all platform administrators (users with role === 'admin')
 */
export async function getAdministrators(): Promise<AdministratorRecord[]> {
  await ensureUserColumnsExist();
  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      phoneNumber: users.phoneNumber,
      role: users.role,
      adminRole: users.adminRole,
      adminPermissions: users.adminPermissions,
      mustChangePassword: users.mustChangePassword,
      createdByAdminId: users.createdByAdminId,
      status: users.status,
      createdAt: users.createdAt,
      updatedAt: users.updatedAt,
    })
    .from(users)
    .where(eq(users.role, "admin"))
    .orderBy(desc(users.createdAt));

  return rows.map((r) => ({
    ...r,
    adminRole: (r.adminRole as "super_admin" | "admin") || "super_admin",
    adminPermissions: Array.isArray(r.adminPermissions)
      ? (r.adminPermissions as string[])
      : [],
    mustChangePassword: Boolean(r.mustChangePassword),
  }));
}

/**
 * Count active Super Admins to protect against accidental orphan state / lockout
 */
export async function countActiveSuperAdmins(): Promise<number> {
  await ensureUserColumnsExist();
  const [result] = await db
    .select({ count: count(users.id) })
    .from(users)
    .where(
      and(
        eq(users.role, "admin"),
        eq(users.status, "active"),
        or(eq(users.adminRole, "super_admin"), sql`${users.adminRole} IS NULL`)
      )
    );
  return Number(result?.count || 0);
}
