import { eq, desc, count, or, sql, inArray } from "drizzle-orm";
import { db } from "../index";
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

/**
 * Fetch a user by ID with automatic 1-shot retry for transient connection resilience
 */
export async function getUserById(id: string): Promise<User | undefined> {
  try {
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, id))
      .limit(1);
    return user;
  } catch (err: any) {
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
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return user;
}

/**
 * Fetch a user by Username
 */
export async function getUserByUsername(username: string): Promise<User | undefined> {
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
  const clean = identifier.trim();
  const lower = clean.toLowerCase();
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
 * Delete a user by ID
 */
export async function deleteUser(id: string): Promise<boolean> {
  const deleted = await db.delete(users).where(eq(users.id, id)).returning();
  return deleted.length > 0;
}

// Aliases for profile queries
export const getProfileById = getUserById;
export const getProfileByEmail = getUserByEmail;
export const getProfileByUsername = getUserByUsername;
export const createProfile = createUser;
export const updateProfile = updateUser;
export const deleteProfile = deleteUser;
