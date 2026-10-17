import { and, eq } from "drizzle-orm";
import { db } from "../index";
import {
  businessCredentials,
  type BusinessCredential,
  type NewBusinessCredential,
} from "../schema";

/**
 * Fetch business credentials by User ID
 */
export async function getBusinessCredentialsByUserId(
  userId: string
): Promise<BusinessCredential | undefined> {
  const [credential] = await db
    .select()
    .from(businessCredentials)
    .where(eq(businessCredentials.userId, userId))
    .limit(1);
  return credential;
}

/**
 * Fetch business credentials by ID
 */
export async function getBusinessCredentialsById(
  id: number | string
): Promise<BusinessCredential | undefined> {
  const numId = typeof id === "string" ? parseInt(id, 10) : id;
  if (isNaN(numId)) return undefined;

  const [credential] = await db
    .select()
    .from(businessCredentials)
    .where(eq(businessCredentials.id, numId))
    .limit(1);
  return credential;
}

/**
 * Fetch business credentials by WABA ID and User ID
 */
export async function getBusinessCredentialsByWabaAndUser(
  wabaId: string,
  userId: string
): Promise<BusinessCredential | undefined> {
  const [credential] = await db
    .select()
    .from(businessCredentials)
    .where(
      and(
        eq(businessCredentials.wabaId, wabaId),
        eq(businessCredentials.userId, userId)
      )
    )
    .limit(1);
  return credential;
}

/**
 * Create new business credentials
 */
export async function createBusinessCredentials(
  data: NewBusinessCredential
): Promise<BusinessCredential> {
  const [newCredential] = await db
    .insert(businessCredentials)
    .values(data)
    .returning();
  return newCredential;
}

/**
 * Update business credentials by ID
 */
export async function updateBusinessCredentials(
  id: number | string,
  data: Partial<Omit<NewBusinessCredential, "id" | "createdAt">>
): Promise<BusinessCredential | undefined> {
  const numId = typeof id === "string" ? parseInt(id, 10) : id;
  if (isNaN(numId)) return undefined;

  const [updated] = await db
    .update(businessCredentials)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(businessCredentials.id, numId))
    .returning();
  return updated;
}

/**
 * Asynchronously triggers WABA webhook subscription in the background.
 * Ensures the WABA is connected to the App in Meta Cloud API without blocking database operations.
 */
export function triggerWabaSubscriptionInBackground(
  wabaId: string,
  accessToken: string
): void {
  import("@/lib/meta/client")
    .then(({ subscribeWabaToApp }) => {
      subscribeWabaToApp(wabaId, accessToken)
        .then((subResult) => {
          if (!subResult.success) {
            console.warn(
              `[Auto-Subscribe WABA]: Could not auto-subscribe WABA ${wabaId}:`,
              subResult.error
            );
          } else {
            console.log(
              `[Auto-Subscribe WABA]: Successfully auto-subscribed WABA ${wabaId}`
            );
          }
        })
        .catch((err) => {
          console.warn(
            `[Auto-Subscribe WABA]: Exception auto-subscribing WABA ${wabaId}:`,
            err
          );
        });
    })
    .catch((err) => {
      console.warn("[Auto-Subscribe WABA]: Failed to load meta/client module:", err);
    });
}

/**
 * Save or update business credentials for a user
 * Ensures that reconnecting or switching WhatsApp accounts updates the existing user's credentials
 * rather than creating orphan stale records.
 */
export async function saveBusinessCredentialsForUser(
  data: NewBusinessCredential
): Promise<BusinessCredential> {
  const existing = await getBusinessCredentialsByUserId(data.userId);

  let result: BusinessCredential;
  if (existing) {
    const [updated] = await db
      .update(businessCredentials)
      .set({
        wabaId: data.wabaId,
        phoneNumberId: data.phoneNumberId,
        accessToken: data.accessToken,
        isCartEnabled: data.isCartEnabled ?? existing.isCartEnabled,
        isCatalogVisible: data.isCatalogVisible ?? existing.isCatalogVisible,
        selectedCatalogId:
          data.selectedCatalogId !== undefined
            ? data.selectedCatalogId
            : existing.selectedCatalogId,
        messageLimitByMeta: data.messageLimitByMeta ?? existing.messageLimitByMeta,
        adAccountId: data.adAccountId !== undefined ? data.adAccountId : existing.adAccountId,
        facebookPageId: data.facebookPageId !== undefined ? data.facebookPageId : existing.facebookPageId,
        metaDatasetId: data.metaDatasetId !== undefined ? data.metaDatasetId : existing.metaDatasetId,
        metaAdsAccessToken: data.metaAdsAccessToken !== undefined ? data.metaAdsAccessToken : existing.metaAdsAccessToken,
        updatedAt: new Date(),
      })
      .where(eq(businessCredentials.id, existing.id))
      .returning();
    result = updated;
  } else {
    const [inserted] = await db
      .insert(businessCredentials)
      .values(data)
      .returning();
    result = inserted;
  }

  // Automatic WABA Webhook Subscription Hook:
  // Whenever WABA credentials are created or updated with an accessToken,
  // trigger subscribeWabaToApp to ensure Meta sends inbound messages.
  if (result?.wabaId && result?.accessToken) {
    triggerWabaSubscriptionInBackground(result.wabaId, result.accessToken);
  }

  return result;
}

/**
 * Update or create Meta Ads configurations for user.
 * Allows establishing Meta Ads credentials independently of WhatsApp credentials.
 */
export async function updateMetaAdsCredentials(
  userId: string,
  data: {
    adAccountId?: string | null;
    facebookPageId?: string | null;
    metaDatasetId?: string | null;
    metaAdsAccessToken?: string | null;
  }
): Promise<BusinessCredential | undefined> {
  const existing = await getBusinessCredentialsByUserId(userId);

  if (existing) {
    const [updated] = await db
      .update(businessCredentials)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(businessCredentials.userId, userId))
      .returning();
    return updated;
  }

  // Create new record with standalone Ads credentials
  const [created] = await db
    .insert(businessCredentials)
    .values({
      userId,
      adAccountId: data.adAccountId,
      facebookPageId: data.facebookPageId,
      metaDatasetId: data.metaDatasetId,
      metaAdsAccessToken: data.metaAdsAccessToken,
    })
    .returning();
  return created;
}

/**
 * Check whether a logged-in user has connected Meta Ads
 * Validates existence of adAccountId or metaAdsAccessToken.
 */
export async function checkUserAdsConnected(
  userId: string
): Promise<boolean> {
  if (!userId) return false;
  const credential = await getBusinessCredentialsByUserId(userId);
  return Boolean(
    credential && (credential.adAccountId || credential.metaAdsAccessToken)
  );
}

/**
 * Resolves the effective Meta Ads Access Token for marketing API calls.
 * Prioritizes the dedicated metaAdsAccessToken (Marketing API / System User token)
 * over the primary WhatsApp Cloud API accessToken.
 */
export function getEffectiveMetaAdsToken(
  credential?: Pick<BusinessCredential, "metaAdsAccessToken" | "accessToken"> | null
): string | null {
  if (!credential) return null;
  const dedicated = credential.metaAdsAccessToken?.trim();
  if (dedicated) return dedicated;
  const fallback = credential.accessToken?.trim();
  return fallback || null;
}

/**
 * Upsert business credentials for a user
 */
export async function upsertBusinessCredentials(
  data: NewBusinessCredential
): Promise<BusinessCredential> {
  return saveBusinessCredentialsForUser(data);
}

/**
 * Delete business credentials by ID
 */
export async function deleteBusinessCredentials(id: number | string): Promise<boolean> {
  const numId = typeof id === "string" ? parseInt(id, 10) : id;
  if (isNaN(numId)) return false;

  const deleted = await db
    .delete(businessCredentials)
    .where(eq(businessCredentials.id, numId))
    .returning();
  return deleted.length > 0;
}

export interface UserWhatsAppConnectionStatus {
  isConnected: boolean;
  credential?: BusinessCredential;
}

/**
 * Check whether a logged-in user is connected with WhatsApp Business API
 * Validates existence of record for user_id and non-empty credentials.
 */
export async function checkUserWhatsAppConnected(
  userId: string
): Promise<boolean> {
  if (!userId) return false;
  const credential = await getBusinessCredentialsByUserId(userId);
  return Boolean(
    credential &&
      credential.wabaId &&
      credential.phoneNumberId &&
      credential.accessToken
  );
}

/**
 * Get complete WhatsApp connection status and credentials for a user by user_id
 */
export async function getUserWhatsAppConnectionStatus(
  userId: string
): Promise<UserWhatsAppConnectionStatus> {
  if (!userId) {
    return { isConnected: false };
  }
  const credential = await getBusinessCredentialsByUserId(userId);
  const isConnected = Boolean(
    credential &&
      credential.wabaId &&
      credential.phoneNumberId &&
      credential.accessToken
  );

  return {
    isConnected,
    credential: isConnected ? credential : undefined,
  };
}

/**
 * Fetch business credentials by WhatsApp Phone Number ID (used in webhooks)
 */
export async function getBusinessCredentialsByPhoneNumberId(
  phoneNumberId: string
): Promise<BusinessCredential | undefined> {
  if (!phoneNumberId) return undefined;
  const [credential] = await db
    .select()
    .from(businessCredentials)
    .where(eq(businessCredentials.phoneNumberId, phoneNumberId))
    .limit(1);
  return credential;
}

/**
 * Fetch business credentials by WABA ID (used in webhooks)
 */
export async function getBusinessCredentialsByWabaId(
  wabaId: string
): Promise<BusinessCredential | undefined> {
  if (!wabaId) return undefined;
  const [credential] = await db
    .select()
    .from(businessCredentials)
    .where(eq(businessCredentials.wabaId, wabaId))
    .limit(1);
  return credential;
}

/**
 * Update the selected active catalog ID for a user
 */
export async function updateSelectedCatalogId(
  userId: string,
  selectedCatalogId: string | null
): Promise<BusinessCredential | undefined> {
  const [updated] = await db
    .update(businessCredentials)
    .set({
      selectedCatalogId,
      updatedAt: new Date(),
    })
    .where(eq(businessCredentials.userId, userId))
    .returning();
  return updated;
}

/**
 * Update WhatsApp commerce settings (cart, catalog visibility, selected catalog)
 */
export async function updateCommerceSettings(
  userId: string,
  settings: {
    isCartEnabled?: boolean;
    isCatalogVisible?: boolean;
    selectedCatalogId?: string | null;
  }
): Promise<BusinessCredential | undefined> {
  const [updated] = await db
    .update(businessCredentials)
    .set({
      ...(settings.isCartEnabled !== undefined
        ? { isCartEnabled: settings.isCartEnabled }
        : {}),
      ...(settings.isCatalogVisible !== undefined
        ? { isCatalogVisible: settings.isCatalogVisible }
        : {}),
      ...(settings.selectedCatalogId !== undefined
        ? { selectedCatalogId: settings.selectedCatalogId }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(businessCredentials.userId, userId))
    .returning();
  return updated;
}

