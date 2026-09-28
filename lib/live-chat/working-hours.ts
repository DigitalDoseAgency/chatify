import { DaySchedule } from "@/lib/db/schema/business-settings";
import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { eq, and, gte, desc } from "drizzle-orm";

/**
 * Extracts and normalizes a standard IANA timezone identifier from user-facing labels.
 * Example: "Asia/Calcutta (+05:30)" -> "Asia/Kolkata"
 */
export function extractIanaTimezone(rawTimezone?: string | null): string {
  if (!rawTimezone) return "Asia/Kolkata";

  const cleaned = rawTimezone.trim();
  // Extract identifier before space or parenthesis
  const candidate = cleaned.split(/[\s(]/)[0];

  // Map legacy timezone names to modern IANA standards
  if (candidate === "Asia/Calcutta") return "Asia/Kolkata";

  try {
    // Validate with Intl engine
    new Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return "Asia/Kolkata"; // Fallback to Indian Standard Time (portal default)
  }
}

/**
 * Evaluates whether a given date timestamp falls within the configured weekly working hours.
 */
export function isWithinWorkingHours(
  timezoneStr: string,
  schedules: DaySchedule[],
  targetDate: Date = new Date()
): boolean {
  if (!schedules || schedules.length === 0) {
    return true; // Default to open if no schedule defined
  }

  const ianaZone = extractIanaTimezone(timezoneStr);

  try {
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: ianaZone,
      weekday: "long",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });

    const parts = formatter.formatToParts(targetDate);
    const weekday = parts.find((p) => p.type === "weekday")?.value || "";
    const hourStr = parts.find((p) => p.type === "hour")?.value || "00";
    const minuteStr = parts.find((p) => p.type === "minute")?.value || "00";

    const hour = parseInt(hourStr, 10);
    const minute = parseInt(minuteStr, 10);
    const currentMinutes = hour * 60 + minute;

    // Locate the schedule configuration for this weekday
    const daySchedule = schedules.find(
      (s) => s.day.toLowerCase() === weekday.toLowerCase()
    );

    // If day is disabled or missing, the business is CLOSED
    if (!daySchedule || !daySchedule.enabled) {
      return false;
    }

    const [startH, startM] = (daySchedule.startTime || "09:30")
      .split(":")
      .map(Number);
    const [endH, endM] = (daySchedule.endTime || "18:30")
      .split(":")
      .map(Number);

    const startMinutes = (startH || 0) * 60 + (startM || 0);
    const endMinutes = (endH || 0) * 60 + (endM || 0);

    // Standard single-day interval (e.g. 09:30 to 18:30)
    if (startMinutes <= endMinutes) {
      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    }

    // Overnight interval spanning past midnight (e.g. 21:00 to 04:00)
    return currentMinutes >= startMinutes || currentMinutes < endMinutes;
  } catch (err) {
    console.warn("[WorkingHours Evaluation Warning]:", err);
    return true;
  }
}

/**
 * Checks whether an Off-Hours automated reply was already dispatched to this conversation
 * within the recent time window (default: 12 hours), ensuring the customer only receives 1 off-hours message.
 */
export async function isOffHoursReplyThrottled(
  conversationId: number,
  windowHours: number = 12
): Promise<boolean> {
  try {
    const cutoffDate = new Date(Date.now() - windowHours * 60 * 60 * 1000);

    const recentMessages = await db
      .select({
        id: messages.id,
        metadata: messages.metadata,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(
        and(
          eq(messages.conversationId, conversationId),
          eq(messages.direction, "outbound"),
          gte(messages.createdAt, cutoffDate)
        )
      )
      .orderBy(desc(messages.createdAt))
      .limit(10);

    return recentMessages.some((msg) => {
      const meta = msg.metadata as Record<string, unknown> | null;
      return meta?.autoReplyType === "off_hours";
    });
  } catch (err) {
    console.warn("[isOffHoursReplyThrottled Error]:", err);
    return false;
  }
}

/**
 * Evaluates whether a Welcome auto-reply should be triggered for a conversation.
 * Condition:
 * 1. Conversation has 1 or fewer previous messages (brand new conversation) OR
 * 2. The previous message in the conversation was over 24 hours ago (conversation reopened).
 * 3. No welcome message was already dispatched in the last 24 hours.
 */
export async function shouldSendWelcomeReply(
  conversationId: number
): Promise<boolean> {
  try {
    const cutoff24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    // Fetch the 5 most recent messages in this conversation
    const recent = await db
      .select({
        id: messages.id,
        direction: messages.direction,
        metadata: messages.metadata,
        createdAt: messages.createdAt,
      })
      .from(messages)
      .where(eq(messages.conversationId, conversationId))
      .orderBy(desc(messages.createdAt))
      .limit(5);

    // If a welcome message was already sent within the last 24 hours, do not send again
    const welcomeAlreadySent = recent.some((msg) => {
      const meta = msg.metadata as Record<string, unknown> | null;
      return (
        meta?.autoReplyType === "welcome" &&
        new Date(msg.createdAt).getTime() >= cutoff24h.getTime()
      );
    });

    if (welcomeAlreadySent) {
      return false;
    }

    // If there is only 1 message (the current inbound message that was just created), it is brand new!
    if (recent.length <= 1) {
      return true;
    }

    // The second most recent message is the one immediately before the current inbound message
    const previousMessage = recent[1];
    if (previousMessage && new Date(previousMessage.createdAt).getTime() < cutoff24h.getTime()) {
      // Previous message is older than 24 hours! This is a fresh session / reopening
      return true;
    }

    return false;
  } catch (err) {
    console.warn("[shouldSendWelcomeReply Error]:", err);
    return false;
  }
}

