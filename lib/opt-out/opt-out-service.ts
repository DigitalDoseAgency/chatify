import { getUserById } from "@/lib/db/queries/users";
import {
  getContactByUserAndPhone,
  deleteContact,
} from "@/lib/db/queries/contacts";
import {
  createMessage,
  updateConversationLastMessage,
} from "@/lib/db/queries";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { sendWhatsAppTextMessage } from "@/lib/meta/whatsapp-messaging";
import {
  emitContactDeleted,
  emitNewMessage,
  emitConversationUpdated,
} from "@/lib/socket/server";
import { publishRealtimeEvent } from "@/lib/socket/redis-pubsub";
import {
  DEFAULT_OPT_OUT_KEYWORDS,
  DEFAULT_OPT_OUT_MESSAGE,
} from "@/lib/db/schema/users";

export { DEFAULT_OPT_OUT_KEYWORDS, DEFAULT_OPT_OUT_MESSAGE };

/**
 * Checks whether an incoming text string matches any configured opt-out keyword.
 * Performs robust case-insensitive trimming and punctuation removal.
 */
export function isOptOutKeyword(
  text: string,
  keywords?: string[] | null
): boolean {
  if (!text || typeof text !== "string") return false;

  // Trim and strip boundary punctuation (e.g. "STOP!" -> "STOP", "'stop'" -> "STOP")
  const cleanText = text
    .trim()
    .toUpperCase()
    .replace(/^[^\w]+|[^\w]+$/g, "")
    .replace(/\s+/g, " ");

  if (!cleanText) return false;

  const list =
    Array.isArray(keywords) && keywords.length > 0
      ? keywords
      : DEFAULT_OPT_OUT_KEYWORDS;

  for (const kw of list) {
    if (!kw || typeof kw !== "string") continue;
    const cleanKw = kw
      .trim()
      .toUpperCase()
      .replace(/^[^\w]+|[^\w]+$/g, "")
      .replace(/\s+/g, " ");

    if (!cleanKw) continue;

    // 1. Exact match (e.g. "STOP" === "STOP")
    if (cleanText === cleanKw) return true;

    // 2. Normalized hyphen/space match (e.g. "OPT-OUT" vs "OPT OUT")
    const kwNormalized = cleanKw.replace(/[-\s_]+/g, "");
    const textNormalized = cleanText.replace(/[-\s_]+/g, "");
    if (kwNormalized.length >= 3 && textNormalized === kwNormalized) {
      return true;
    }
  }

  return false;
}

export interface HandleInboundOptOutParams {
  userId: string;
  customerPhoneNumber: string;
  contentText: string;
  conversationId: number;
  metaMessageId?: string;
  credential?: {
    phoneNumberId?: string | null;
    accessToken?: string | null;
  } | null;
}

export interface HandleInboundOptOutResult {
  isOptOut: boolean;
  confirmationSent: boolean;
  contactDeleted: boolean;
  replyText?: string;
}

/**
 * First task for inbound webhook messages:
 * 1. Checks if incoming text is an opt-out keyword for the user account.
 * 2. If it is:
 *    a. Sends a professional, warm, non-robotic confirmation message via WhatsApp.
 *    b. Records the exchange in conversation thread.
 *    c. Deletes the contact from the database so app users cannot send messages again.
 *    d. Halts downstream automation (flows, campaigns, agent assignments).
 */
export async function handleInboundOptOut(
  params: HandleInboundOptOutParams
): Promise<HandleInboundOptOutResult> {
  const {
    userId,
    customerPhoneNumber,
    contentText,
    conversationId,
    credential,
  } = params;

  // Retrieve user account for customized opt-out keywords & confirmation message
  const user = await getUserById(userId);
  const keywords =
    user?.optOutKeywords && user.optOutKeywords.length > 0
      ? user.optOutKeywords
      : DEFAULT_OPT_OUT_KEYWORDS;

  // 1. Check whether it is an opt-out keyword or not
  const matched = isOptOutKeyword(contentText, keywords);
  if (!matched) {
    return {
      isOptOut: false,
      confirmationSent: false,
      contactDeleted: false,
    };
  }

  // 2. Send professional, warm, non-robotic message to customer
  const responseMessage = user?.optOutMessage || DEFAULT_OPT_OUT_MESSAGE;
  const cleanPhone = customerPhoneNumber.replace(/\D/g, "");

  const cred =
    credential?.phoneNumberId && credential?.accessToken
      ? credential
      : await getBusinessCredentialsByUserId(userId);

  let confirmationSent = false;
  let outboundMetaId: string | null = null;

  if (cred?.phoneNumberId && cred?.accessToken) {
    try {
      const sendResult = await sendWhatsAppTextMessage({
        phoneNumberId: cred.phoneNumberId,
        accessToken: cred.accessToken,
        to: cleanPhone,
        text: responseMessage,
      });

      confirmationSent = Boolean(sendResult.success);
      outboundMetaId = sendResult.metaMessageId || null;
    } catch (err) {
      console.error("[OptOut] Error sending confirmation message via Meta Cloud API:", err);
    }
  }

  // 3. Record outbound confirmation message in conversation history
  try {
    const savedMsg = await createMessage({
      conversationId,
      contactId: null,
      businessId: userId,
      direction: "outbound",
      messageType: "text",
      content: responseMessage,
      metaMessageId: outboundMetaId,
      whatsappMessageId: outboundMetaId,
      status: confirmationSent ? "sent" : "failed",
      metadata: {
        autoReplyType: "opt_out",
        optOutKeywordTriggered: contentText.trim(),
      },
    });

    const updatedConv = await updateConversationLastMessage(
      conversationId,
      responseMessage,
      false,
      "text",
      outboundMetaId || undefined
    );

    emitNewMessage(userId, conversationId, savedMsg);
    if (updatedConv) {
      emitConversationUpdated(userId, updatedConv);
    }

    publishRealtimeEvent("message:new", userId, {
      conversationId,
      messageId: savedMsg.id,
      content: responseMessage,
      direction: "outbound",
      autoReplyType: "opt_out",
    }).catch(() => {});
  } catch (err) {
    console.warn("[OptOut] Warning while persisting confirmation message to conversation:", err);
  }

  // 4. Delete contact from the database so app users don't send messages again
  let contactDeleted = false;
  try {
    const existingContact = await getContactByUserAndPhone(userId, cleanPhone);
    if (existingContact) {
      await deleteContact(userId, existingContact.id);
      contactDeleted = true;
      emitContactDeleted(userId, existingContact.id);
      publishRealtimeEvent("contact:deleted", userId, { id: existingContact.id }).catch(() => {});
    }
  } catch (err) {
    console.error("[OptOut] Failed to delete contact from database:", err);
  }

  // 5. Cleanup active flow sessions and cancel pending broadcast campaign messages
  try {
    const { db } = await import("@/lib/db");
    const { flowSessions, campaignMessages } = await import("@/lib/db/schema");
    const { eq, and, inArray } = await import("drizzle-orm");

    await db
      .update(flowSessions)
      .set({ status: "terminated" })
      .where(
        and(
          eq(flowSessions.userId, userId),
          eq(flowSessions.customerPhoneNumber, cleanPhone),
          eq(flowSessions.status, "active")
        )
      );

    await db
      .update(campaignMessages)
      .set({
        status: "opted_out",
        optedOutAt: new Date(),
      })
      .where(
        and(
          eq(campaignMessages.customerPhoneNumber, cleanPhone),
          inArray(campaignMessages.status, ["pending", "processing", "retrying"])
        )
      );
  } catch (cleanupErr) {
    console.warn("[OptOut] Cleanup of active flow sessions/campaigns warning:", cleanupErr);
  }

  return {
    isOptOut: true,
    confirmationSent,
    contactDeleted,
    replyText: responseMessage,
  };
}
