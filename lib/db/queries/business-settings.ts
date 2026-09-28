import { eq } from "drizzle-orm";
import { db } from "../index";
import {
  businessSettings,
  type BusinessSettings,
  type NewBusinessSettings,
  DEFAULT_DAYS,
  DEFAULT_WELCOME_MESSAGE,
  DEFAULT_OFF_HOURS_MESSAGE,
  DEFAULT_TIMEZONE,
} from "../schema";

/**
 * Returns default business settings structure for tenants without custom DB records.
 */
export function getDefaultBusinessSettings(userId: string): BusinessSettings {
  return {
    id: "default",
    userId,
    welcomeEnabled: false,
    welcomeMessage: DEFAULT_WELCOME_MESSAGE,
    offHoursEnabled: false,
    offHoursMessage: DEFAULT_OFF_HOURS_MESSAGE,
    timezone: DEFAULT_TIMEZONE,
    schedules: DEFAULT_DAYS,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

/**
 * Fetch Business settings by User ID.
 * Returns undefined if no custom record exists in the database.
 */
export async function getBusinessSettingsByUserId(
  userId: string
): Promise<BusinessSettings | undefined> {
  const [settings] = await db
    .select()
    .from(businessSettings)
    .where(eq(businessSettings.userId, userId))
    .limit(1);
  return settings;
}

/**
 * Upsert Business settings for a user.
 * Idempotently inserts or updates the record based on the unique userId constraint.
 */
export async function upsertBusinessSettings(
  userId: string,
  data: Partial<NewBusinessSettings>
): Promise<BusinessSettings> {
  const valuesToInsert: NewBusinessSettings = {
    userId,
    welcomeEnabled: data.welcomeEnabled ?? false,
    welcomeMessage: data.welcomeMessage ?? DEFAULT_WELCOME_MESSAGE,
    offHoursEnabled: data.offHoursEnabled ?? false,
    offHoursMessage: data.offHoursMessage ?? DEFAULT_OFF_HOURS_MESSAGE,
    timezone: data.timezone ?? DEFAULT_TIMEZONE,
    schedules: data.schedules ?? DEFAULT_DAYS,
  };

  const updateSet: Partial<NewBusinessSettings> = {
    updatedAt: new Date(),
  };

  if (typeof data.welcomeEnabled === "boolean") {
    updateSet.welcomeEnabled = data.welcomeEnabled;
  }
  if (typeof data.welcomeMessage === "string") {
    updateSet.welcomeMessage = data.welcomeMessage;
  }
  if (typeof data.offHoursEnabled === "boolean") {
    updateSet.offHoursEnabled = data.offHoursEnabled;
  }
  if (typeof data.offHoursMessage === "string") {
    updateSet.offHoursMessage = data.offHoursMessage;
  }
  if (typeof data.timezone === "string") {
    updateSet.timezone = data.timezone;
  }
  if (Array.isArray(data.schedules)) {
    updateSet.schedules = data.schedules;
  }

  const [result] = await db
    .insert(businessSettings)
    .values(valuesToInsert)
    .onConflictDoUpdate({
      target: businessSettings.userId,
      set: updateSet,
    })
    .returning();

  return result;
}

// Backward-compatible query aliases
export const getDefaultLiveChatSettings = getDefaultBusinessSettings;
export const getLiveChatSettingsByUserId = getBusinessSettingsByUserId;
export const upsertLiveChatSettings = upsertBusinessSettings;
