import { NextRequest, NextResponse } from "next/server";
import {
  getBusinessCredentialsByPhoneNumberId,
  getBusinessCredentialsByWabaId,
  getContactByUserAndPhone,
  createContact,
  updateContact,
  getOrCreateConversation,
  updateConversationLastMessage,
  createMessage,
  getMessageByMetaId,
  updateMessageStatus,
  updateConversationReferral,
  getCampaignMessageByMetaId,
  updateCampaignMessageStatusByMetaId,
} from "@/lib/db/queries";
import {
  verifyMetaWebhookSignature,
  downloadMetaMedia,
} from "@/lib/meta/whatsapp-messaging";
import { cleanPhoneNumber } from "@/lib/meta/constants";
import {
  emitNewMessage,
  emitMessageStatus,
  emitConversationUpdated,
  emitContactCreated,
  emitContactUpdated,
} from "@/lib/socket/server";
import { publishRealtimeEvent } from "@/lib/socket/redis-pubsub";
import { routeInboundCustomerMessage } from "@/lib/flows/flow-router";
import { getUserById } from "@/lib/db/queries/users";
import {
  isOptOutKeyword,
  handleInboundOptOut,
  DEFAULT_OPT_OUT_KEYWORDS,
} from "@/lib/opt-out/opt-out-service";

export const dynamic = "force-dynamic";

/**
 * GET Handler: Meta Webhook Handshake Verification
 * Verifies callback URL ownership with Meta Cloud API.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode") || req.nextUrl.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token") || req.nextUrl.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge") || req.nextUrl.searchParams.get("hub.challenge");

  if (mode !== "subscribe") {
    console.error("[Webhook Handshake]: Expected hub.mode=subscribe, got:", mode);
    return new Response("Invalid mode", { status: 400 });
  }

  const expectedToken = (
    process.env.META_WEBHOOK_VERIFY_TOKEN ||
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN ||
    process.env.WEBHOOK_VERIFY_TOKEN ||
    ""
  ).trim().replace(/^["']|["']$/g, "");

  const cleanToken = (token || "").trim().replace(/^["']|["']$/g, "");

  if (!expectedToken) {
    console.warn("[Webhook Handshake]: No META_WEBHOOK_VERIFY_TOKEN configured in environment variables.");
  }

  if (!cleanToken || cleanToken !== expectedToken) {
    console.error("[Webhook Handshake]: Verification token mismatch.");
    return new Response("Forbidden: Invalid verification token", { status: 403 });
  }

  if (!challenge) {
    console.error("[Webhook Handshake]: Missing challenge parameter.");
    return new Response("Forbidden: Missing challenge", { status: 403 });
  }

  // Meta requires raw HTTP 200 with the exact challenge as plain text body
  return new Response(challenge, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Length": Buffer.byteLength(challenge).toString(),
    },
  });
}

/**
 * POST Handler: Meta WhatsApp Webhook Inbound Event Processing
 * Processes incoming messages, status receipts, and lifecycle events.
 * Fully non-blocking to respond within < 100ms and prevent Meta's 20-second timeout.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-hub-signature-256");
    const appSecret = (process.env.META_APP_SECRET || "")
      .trim()
      .replace(/^["']|["']$/g, "");

    // 1. Verify HMAC-SHA256 signature if app secret is configured
    if (appSecret) {
      if (!signature) {
        console.warn("[Webhook]: Missing X-Hub-Signature-256 header while META_APP_SECRET is configured.");
        if (process.env.NODE_ENV === "production") {
          return NextResponse.json({ error: "Missing signature" }, { status: 401 });
        }
      } else {
        const isValidSignature = verifyMetaWebhookSignature(rawBody, signature, appSecret);
        if (!isValidSignature) {
          console.warn("[Webhook]: HMAC-SHA256 signature mismatch.");
          if (process.env.NODE_ENV === "production") {
            return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
          }
        }
      }
    } else {
      if (process.env.NODE_ENV !== "production") {
        console.warn("[Webhook]: META_APP_SECRET is not configured in environment. Skipping HMAC signature validation.");
      }
    }

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      console.error("[Webhook]: Failed to parse JSON payload");
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    // Ignore non-whatsapp events
    if (payload.object !== "whatsapp_business_account" || !Array.isArray(payload.entry)) {
      return NextResponse.json({ received: true }, { status: 200 });
    }

    // 2. Iterate through webhook entries and changes
    for (const entry of payload.entry) {
      const wabaId = entry.id;
      const changes = entry.changes || [];

      for (const change of changes) {
        const value = change.value;
        if (!value) continue;

        const field = change.field;
        const phoneNumberId = value.metadata?.phone_number_id;

        // Find tenant / business credentials
        let credential = phoneNumberId
          ? await getBusinessCredentialsByPhoneNumberId(phoneNumberId)
          : undefined;

        if (!credential && wabaId) {
          credential = await getBusinessCredentialsByWabaId(wabaId);
        }

        // Fallback: If not found by ID, match to the active connected business credential
        if (!credential) {
          try {
            const { businessCredentials } = await import("@/lib/db/schema");
            const { db } = await import("@/lib/db");
            const [singleCred] = await db.select().from(businessCredentials).limit(1);
            if (singleCred) {
              credential = singleCred;
            }
          } catch (fallbackErr) {
            console.warn("[Webhook]: Could not query fallback businessCredentials:", fallbackErr);
          }
        }

        if (!credential) {
          const displayPhone = value.metadata?.display_phone_number || "Unknown";
          console.warn(
            `[Webhook Diagnostic Warning]: Received WhatsApp payload for unmapped credentials.\n` +
            `  - Phone Number ID: ${phoneNumberId || "N/A"}\n` +
            `  - Display Phone Number: ${displayPhone}\n` +
            `  - WABA ID: ${wabaId || "N/A"}\n` +
            `  - Field: ${field}\n` +
            `Action Required: Add or update this Phone Number ID / WABA ID in the WhatsApp Settings dashboard to route messages.`
          );

          publishRealtimeEvent("account:status", "all", {
            type: "unmapped_payload",
            phoneNumberId,
            displayPhoneNumber: displayPhone,
            wabaId,
            field,
            messageCount: Array.isArray(value.messages) ? value.messages.length : 0,
            timestamp: Date.now(),
            hint: "Incoming message received for an unregistered Phone Number ID or WABA ID. Please verify your WhatsApp Business credentials.",
          }).catch(() => {});

          continue;
        }

        const userId = credential.userId;

        // =========================================================================
        // CASE 1: Lifecycle / Account Status Updates
        // =========================================================================
        if (field === "phone_number_quality_update") {
          const currentLimit = value.current_limit;
          if (currentLimit && credential?.id) {
            try {
              const { db } = await import("@/lib/db");
              const { businessCredentials } = await import("@/lib/db/schema");
              const { eq } = await import("drizzle-orm");
              await db
                .update(businessCredentials)
                .set({ messageLimitByMeta: String(currentLimit), updatedAt: new Date() })
                .where(eq(businessCredentials.id, credential.id));
            } catch (e) {
              console.warn("[Webhook]: Could not update messageLimitByMeta on quality update:", e);
            }
          }

          publishRealtimeEvent("account:status", userId, {
            type: "phone_number_quality_update",
            phoneNumberId,
            currentLimit: value.current_limit,
            newQualityScore: value.new_quality_score,
            event: value.event,
          }).catch(() => {});
          continue;
        }

        if (field === "message_template_status_update") {
          publishRealtimeEvent("account:status", userId, {
            type: "message_template_status_update",
            templateId: value.message_template_id,
            templateName: value.message_template_name,
            event: value.event,
            reason: value.reason,
          }).catch(() => {});
          continue;
        }

        if (field === "account_update") {
          publishRealtimeEvent("account:status", userId, {
            type: "account_update",
            wabaId,
            event: value.event,
          }).catch(() => {});
          continue;
        }

        if (field === "phone_number_name_update") {
          const decision = value.decision;
          const requestedVerifiedName = value.requested_verified_name;
          const displayPhoneNumber = value.display_phone_number;
          const rejectionReason = value.rejection_reason;

          if (decision === "APPROVED" && requestedVerifiedName && credential?.id) {
            try {
              const { db } = await import("@/lib/db");
              const { businessCredentials } = await import("@/lib/db/schema");
              const { eq } = await import("drizzle-orm");
              await db
                .update(businessCredentials)
                .set({ updatedAt: new Date() })
                .where(eq(businessCredentials.id, credential.id));
            } catch (e) {
              console.warn("[Webhook]: Could not touch businessCredentials on approval:", e);
            }
          }

          publishRealtimeEvent("account:status", userId, {
            type: "phone_number_name_update",
            phoneNumberId,
            displayPhoneNumber,
            decision,
            requestedVerifiedName,
            rejectionReason,
          }).catch(() => {});
          continue;
        }

        if (field === "business_capability_update") {
          const maxDaily =
            value.max_daily_conversations_per_business ||
            value.max_daily_conversation_per_phone;
          const maxPhones = value.max_phone_numbers_per_business;

          if (maxDaily && credential?.id) {
            try {
              const { db } = await import("@/lib/db");
              const { businessCredentials } = await import("@/lib/db/schema");
              const { eq } = await import("drizzle-orm");
              await db
                .update(businessCredentials)
                .set({ messageLimitByMeta: String(maxDaily), updatedAt: new Date() })
                .where(eq(businessCredentials.id, credential.id));
            } catch (e) {
              console.warn("[Webhook]: Could not update messageLimitByMeta:", e);
            }
          }

          publishRealtimeEvent("account:status", userId, {
            type: "business_capability_update",
            phoneNumberId,
            maxDailyConversationsPerBusiness: value.max_daily_conversations_per_business,
            maxDailyConversationPerPhone: maxDaily,
            maxPhoneNumbersPerBusiness: maxPhones,
          }).catch(() => {});
          continue;
        }

        if (field === "account_alerts") {
          publishRealtimeEvent("account:status", userId, {
            type: "account_alerts",
            wabaId,
            entityType: value.entity_type,
            alertType: value.alert_type,
            severity: value.severity,
            description: value.description,
          }).catch(() => {});
          continue;
        }

        if (field === "template_category_update") {
          publishRealtimeEvent("account:status", userId, {
            type: "template_category_update",
            wabaId,
            templateId: value.message_template_id,
            templateName: value.message_template_name,
            previousCategory: value.previous_category,
            newCategory: value.new_category,
          }).catch(() => {});
          continue;
        }

        // Catch top-level envelope errors (account holds, payment blocks, rate limits)
        if (Array.isArray(value.errors) && value.errors.length > 0) {
          for (const err of value.errors) {
            console.error(`[Webhook Envelope Error]: Code ${err.code} - ${err.message || err.title}`);
          }
          publishRealtimeEvent("account:status", userId, {
            type: "webhook_error",
            phoneNumberId,
            wabaId,
            errors: value.errors,
          }).catch(() => {});
        }

        if (field !== "messages") continue;

        // =========================================================================
        // CASE 2: Process Inbound Messages
        // =========================================================================
        if (Array.isArray(value.messages) && value.messages.length > 0) {
          const contactsMap = new Map<string, string>();
          if (Array.isArray(value.contacts)) {
            for (const c of value.contacts) {
              if (c.profile?.name && c.wa_id) {
                const cClean = cleanPhoneNumber(c.wa_id);
                contactsMap.set(c.wa_id, c.profile.name);
                contactsMap.set(cClean, c.profile.name);
                contactsMap.set(`+${cClean}`, c.profile.name);
              }
            }
          }

          for (const msg of value.messages) {
            try {
              const metaMessageId = msg.id;
              const senderRawPhone = msg.from;
              const cleanSenderPhone = cleanPhoneNumber(senderRawPhone);
              const msgType = msg.type || "text";

              if (!metaMessageId || !cleanSenderPhone) continue;

              // IDEMPOTENCY CHECK: Skip if message already ingested
            const existingMessage = await getMessageByMetaId(metaMessageId);
            if (existingMessage) continue;

            // Handle emoji reactions: attach to referenced message without creating phantom chat messages
            if (msgType === "reaction") {
              const reaction = msg.reaction;
              if (reaction?.message_id) {
                const targetMsg = await getMessageByMetaId(reaction.message_id);
                if (targetMsg) {
                  const targetMeta = (targetMsg.metadata as Record<string, unknown>) || {};
                  const existingReactions = (targetMeta.reactions as Array<any>) || [];
                  const filteredReactions = existingReactions.filter(
                    (r) => r.from !== cleanSenderPhone
                  );
                  if (reaction.emoji) {
                    filteredReactions.push({
                      from: cleanSenderPhone,
                      emoji: reaction.emoji,
                      timestamp: msg.timestamp,
                    });
                  }
                  await updateMessageStatus(
                    reaction.message_id,
                    targetMsg.status,
                    undefined,
                    undefined,
                    { reactions: filteredReactions }
                  );

                  publishRealtimeEvent("message:reaction", userId, {
                    conversationId: targetMsg.conversationId,
                    messageId: targetMsg.id,
                    metaMessageId: reaction.message_id,
                    reactions: filteredReactions,
                  }).catch(() => {});
                }
              }
              // Do not insert phantom message bubble, change conversation snippet, or trigger flow bots
              continue;
            }

            // Extract context (replied-to message or forward info)
            const replyContext = msg.context
              ? {
                  repliedToMetaId: msg.context.id,
                  repliedToFrom: msg.context.from,
                  forwarded: msg.context.forwarded,
                  frequentlyForwarded: msg.context.frequently_forwarded,
                }
              : undefined;

            let contentText = "";
            let mediaUrl: string | undefined = undefined;
            let mediaMimeType: string | undefined = undefined;
            let rawMediaId: string | undefined = undefined;
            let interactiveReplyMetadata: Record<string, unknown> | undefined = undefined;
            let customPayloadMetadata: Record<string, unknown> = {
              rawMetaType: msgType,
              timestamp: msg.timestamp,
              context: replyContext,
            };

            // Parse message payload across all official Meta types
            let audioDuration: number | undefined = undefined;
            if (msgType === "text") {
              contentText = msg.text?.body || "";
            } else if (msgType === "audio") {
              contentText = msg.audio?.voice ? "Voice Note" : "Audio";
              mediaMimeType = msg.audio?.mime_type || "audio/ogg";
              rawMediaId = msg.audio?.id;
              if (typeof msg.audio?.duration === "number") {
                audioDuration = msg.audio.duration;
              }
              customPayloadMetadata.voice = Boolean(msg.audio?.voice);
              customPayloadMetadata.duration = audioDuration;
            } else if (msgType === "image") {
              contentText = msg.image?.caption || "Photo";
              mediaMimeType = msg.image?.mime_type || "image/jpeg";
              rawMediaId = msg.image?.id;
            } else if (msgType === "video") {
              contentText = msg.video?.caption || "Video";
              mediaMimeType = msg.video?.mime_type || "video/mp4";
              rawMediaId = msg.video?.id;
            } else if (msgType === "document") {
              contentText = msg.document?.caption || msg.document?.filename || "Document";
              mediaMimeType = msg.document?.mime_type || "application/pdf";
              rawMediaId = msg.document?.id;
            } else if (msgType === "sticker") {
              contentText = "Sticker";
              mediaMimeType = msg.sticker?.mime_type || "image/webp";
              rawMediaId = msg.sticker?.id;
              customPayloadMetadata.animated = msg.sticker?.animated;
            } else if (msgType === "location") {
              const loc = msg.location;
              const placeName = loc?.name || loc?.address || "";
              contentText = placeName
                ? `📍 ${placeName}`
                : `📍 Location (${loc?.latitude}, ${loc?.longitude})`;
              customPayloadMetadata.location = {
                latitude: loc?.latitude,
                longitude: loc?.longitude,
                name: loc?.name,
                address: loc?.address,
                url: loc?.url,
              };
            } else if (msgType === "contacts") {
              const contactList = Array.isArray(msg.contacts) ? msg.contacts : [];
              const firstContact = contactList[0];
              const cName =
                firstContact?.name?.formatted_name ||
                firstContact?.name?.first_name ||
                "Shared Contact";
              const cPhone = firstContact?.phones?.[0]?.phone || "";
              contentText = `👤 Contact: ${cName}${cPhone ? ` (${cPhone})` : ""}`;
              customPayloadMetadata.contacts = contactList;
            } else if (msgType === "interactive") {
              const interactive = msg.interactive;
              if (interactive?.type === "button_reply") {
                contentText = interactive.button_reply?.title || "Button Reply";
                interactiveReplyMetadata = {
                  type: "button_reply",
                  id: interactive.button_reply?.id,
                  title: interactive.button_reply?.title,
                };
              } else if (interactive?.type === "list_reply") {
                contentText = interactive.list_reply?.title || "List Option";
                interactiveReplyMetadata = {
                  type: "list_reply",
                  id: interactive.list_reply?.id,
                  title: interactive.list_reply?.title,
                  description: interactive.list_reply?.description,
                };
              } else if (interactive?.type === "nfm_reply") {
                contentText = "Flow Response";
                try {
                  const flowData = JSON.parse(interactive.nfm_reply?.response_json || "{}");
                  interactiveReplyMetadata = { type: "nfm_reply", flowData };
                } catch {
                  interactiveReplyMetadata = {
                    type: "nfm_reply",
                    raw: interactive.nfm_reply?.response_json,
                  };
                }
              } else if (interactive?.type === "location_request_message") {
                const loc = interactive.location_request_message;
                const placeName = [loc?.name, loc?.address].filter(Boolean).join(" - ") || "";
                contentText = placeName
                  ? `📍 Location: ${placeName}`
                  : `📍 Location: (${loc?.latitude}, ${loc?.longitude})`;
                interactiveReplyMetadata = {
                  type: "location_request_message",
                  latitude: loc?.latitude,
                  longitude: loc?.longitude,
                  name: loc?.name,
                  address: loc?.address,
                };
                customPayloadMetadata.location = {
                  latitude: loc?.latitude,
                  longitude: loc?.longitude,
                  name: loc?.name,
                  address: loc?.address,
                };
              } else {
                contentText = "Interactive Message";
              }
            } else if (msgType === "button") {
              contentText = msg.button?.text || "Button Reply";
              interactiveReplyMetadata = {
                type: "quick_reply",
                text: msg.button?.text,
                payload: msg.button?.payload,
              };
            } else if (msgType === "order") {
              const order = msg.order || {};
              const catalogId = order.catalog_id;
              const orderText = order.text || "";
              const productItems = Array.isArray(order.product_items) ? order.product_items : [];

              const itemDescriptions = productItems.map((item: any) => {
                const sku = item.product_retailer_id || "Item";
                const qty = item.quantity || 1;
                const price = typeof item.item_price === "number" ? `${item.item_price} ${item.currency || ""}`.trim() : "";
                return `• ${qty}x ${sku}${price ? ` (${price})` : ""}`;
              });

              const lines = [`🛒 WhatsApp Order${catalogId ? ` (Catalog: ${catalogId})` : ""}`];
              if (itemDescriptions.length > 0) {
                lines.push(...itemDescriptions);
              }
              if (orderText.trim()) {
                lines.push(`Note: ${orderText.trim()}`);
              }
              contentText = lines.join("\n");

              customPayloadMetadata.order = {
                catalogId,
                text: orderText,
                items: productItems.map((item: any) => ({
                  productRetailerId: item.product_retailer_id,
                  quantity: item.quantity,
                  itemPrice: item.item_price,
                  currency: item.currency,
                })),
              };
            } else if (msgType === "unsupported") {
              const errList = Array.isArray(msg.errors) ? msg.errors : [];
              const firstErr = errList[0];
              const errDetail = firstErr?.message || firstErr?.title || "Message type not supported";
              contentText = `⚠️ [Unsupported message: ${errDetail}]`;
              if (errList.length > 0) {
                customPayloadMetadata.errors = errList;
              }
            } else {
              contentText = `[${msgType} message]`;
            }

            // Capture message-level errors if present on any message
            if (Array.isArray(msg.errors) && msg.errors.length > 0) {
              customPayloadMetadata.errors = msg.errors;
            }

            // Capture encryption identity change notification if present
            const identityObj = msg.identity || value.identity;
            if (identityObj) {
              customPayloadMetadata.identity = identityObj;
            }

            // =========================================================================
            // TASK 1: Check whether inbound message is an opt-out keyword or not
            // =========================================================================
            let tenantUser: any = undefined;
            try {
              tenantUser = await getUserById(userId);
            } catch (userErr) {
              console.warn("[Webhook]: Could not fetch tenant user for opt-out check:", userErr);
            }
            const optOutKeywords = tenantUser?.optOutKeywords || DEFAULT_OPT_OUT_KEYWORDS;
            const isOptOut = isOptOutKeyword(contentText, optOutKeywords);

            if (isOptOut) {
              // 1. Get or create conversation thread for audit and message history
              const conversation = await getOrCreateConversation(
                userId,
                cleanSenderPhone,
                contentText
              );

              // 2. Persist the inbound opt-out message
              const messageCreatedAt = msg.timestamp
                ? new Date(Number(msg.timestamp) * 1000)
                : new Date();

              const savedInbound = await createMessage({
                conversationId: conversation.id,
                contactId: null,
                businessId: userId,
                direction: "inbound",
                messageType: msgType,
                content: contentText,
                metaMessageId: metaMessageId,
                whatsappMessageId: metaMessageId,
                status: "delivered",
                createdAt: messageCreatedAt,
                metadata: {
                  ...customPayloadMetadata,
                  isOptOut: true,
                },
              });

              await updateConversationLastMessage(
                conversation.id,
                contentText,
                true,
                msgType,
                metaMessageId
              );

              emitNewMessage(userId, conversation.id, savedInbound);

              // 3. Process opt-out: sends professional message & deletes contact from DB
              await handleInboundOptOut({
                userId,
                customerPhoneNumber: cleanSenderPhone,
                contentText,
                conversationId: conversation.id,
                metaMessageId,
                credential,
              });

              // Cease further processing & skip downstream flow routing
              continue;
            }

            // Find or automatically create Contact
            let contact = await getContactByUserAndPhone(userId, cleanSenderPhone);
            const profileName =
              contactsMap.get(cleanSenderPhone) ||
              contactsMap.get(senderRawPhone) ||
              contactsMap.get(`+${cleanSenderPhone}`);

            if (!contact) {
              const nameToSave = profileName || "WhatsApp User";
              try {
                contact = await createContact({
                  userId,
                  name: nameToSave,
                  phoneNumber: `+${cleanSenderPhone}`,
                  category: "Inbound Lead",
                });
                if (contact) {
                  emitContactCreated(userId, contact);
                }
              } catch (contactErr) {
                console.warn("[Webhook]: Could not create contact (may already exist):", contactErr);
              }
            } else {
              if (profileName && (contact.name === "WhatsApp User" || !contact.name)) {
                const updated = await updateContact(userId, contact.id, { name: profileName });
                if (updated) {
                  emitContactUpdated(userId, updated);
                }
                contact.name = profileName;
              }
            }

            // Find or create Conversation thread
            const conversation = await getOrCreateConversation(
              userId,
              cleanSenderPhone,
              contentText
            );

            // Process Click to WhatsApp (CTWA) Ad Referral if present
            const referral = msg.referral;
            if (referral) {
              const inboundTimestampSec = Number(msg.timestamp) || Math.floor(Date.now() / 1000);
              const freeWindowExpiresAt = new Date(inboundTimestampSec * 1000 + 72 * 60 * 60 * 1000);

              await updateConversationReferral(conversation.id, {
                referralSourceId: referral.source_id || null,
                referralSourceType: referral.source_type || "ad",
                referralSourceUrl: referral.source_url || null,
                referralHeadline: referral.headline || null,
                referralBody: referral.body || null,
                referralMediaType: referral.media_type || null,
                referralImageUrl: referral.image_url || null,
                referralVideoUrl: referral.video_url || null,
                ctwaClid: referral.ctwa_clid || null,
                isFreeWindowActive: true,
                freeWindowExpiresAt,
              });

              publishRealtimeEvent("conversation:referral", userId, {
                conversationId: conversation.id,
                referralHeadline: referral.headline,
                referralImageUrl: referral.image_url,
                ctwaClid: referral.ctwa_clid,
                freeWindowExpiresAt: freeWindowExpiresAt.toISOString(),
              }).catch(() => {});
            }

            // Save incoming message in database with authoritative timestamp and metaMessageId
            const messageCreatedAt = msg.timestamp
              ? new Date(Number(msg.timestamp) * 1000)
              : new Date();

            const savedMessage = await createMessage({
              conversationId: conversation.id,
              contactId: contact?.id || null,
              businessId: userId,
              direction: "inbound",
              messageType: msgType,
              content: contentText,
              mediaUrl: mediaUrl || null,
              mediaMimeType: mediaMimeType || null,
              metaMessageId: metaMessageId,
              whatsappMessageId: metaMessageId,
              metaMediaId: rawMediaId || null,
              duration: audioDuration || null,
              status: "delivered",
              createdAt: messageCreatedAt,
              metadata: {
                ...customPayloadMetadata,
                referral: msg.referral || undefined,
                mediaId: rawMediaId || undefined,
                interactiveReply: interactiveReplyMetadata || undefined,
              },
            });

            // Update conversation snippet and increment unread count
            const updatedConversation = await updateConversationLastMessage(
              conversation.id,
              contentText,
              true,
              msgType,
              metaMessageId
            );

            // Emit real-time updates via Socket.IO & Redis Pub/Sub
            emitNewMessage(userId, conversation.id, {
              ...savedMessage,
              contactName: contact?.name,
            });

            if (updatedConversation) {
              emitConversationUpdated(userId, {
                ...updatedConversation,
                contactName: contact?.name,
              });
            }

            // Non-blocking asynchronous message routing:
            // 0. Live Chat Operational Availability (Off-Hours & Welcome Greetings)
            // 1. Active Flow Session Progression
            // 2. Start Node Keyword Triggering
            routeInboundCustomerMessage({
              userId,
              conversationId: conversation.id,
              contactId: contact?.id || null,
              customerPhoneNumber: cleanSenderPhone,
              contentText,
              interactiveReply: interactiveReplyMetadata,
              referral: msg.referral || null,
            }).catch((routingErr) => {
              console.warn("[Webhook]: Inbound message routing error:", routingErr);
            });

            // Non-blocking async media download in background
            if (rawMediaId && credential.accessToken) {
              downloadMetaMedia(rawMediaId, credential.accessToken)
                .then(async (downloaded) => {
                  if (downloaded) {
                    const { db } = await import("@/lib/db");
                    const { messages } = await import("@/lib/db/schema");
                    const { eq } = await import("drizzle-orm");

                    await db
                      .update(messages)
                      .set({
                        mediaUrl: downloaded.url,
                        mediaMimeType: downloaded.mimeType,
                        updatedAt: new Date(),
                      })
                      .where(eq(messages.id, savedMessage.id));

                    emitNewMessage(userId, conversation.id, {
                      ...savedMessage,
                      mediaUrl: downloaded.url,
                      mediaMimeType: downloaded.mimeType,
                      contactName: contact?.name,
                    });
                  }
                })
                .catch((err) => {
                  console.warn(`[Webhook]: Failed downloading media ID ${rawMediaId}:`, err);
                });
            }
          } catch (msgErr) {
            console.error(`[Webhook]: Error processing inbound message ${msg?.id}:`, msgErr);
          }
        }
      }

        // =========================================================================
        // CASE 3: Process Message Status Delivery Receipts (sent, delivered, read, failed, deleted)
        // =========================================================================
        if (Array.isArray(value.statuses) && value.statuses.length > 0) {
          for (const statusObj of value.statuses) {
            const metaMessageId = statusObj.id;
            const newStatus = statusObj.status;

            if (!metaMessageId || !newStatus) continue;

            let errorCode: string | undefined = undefined;
            let errorMessage: string | undefined = undefined;

            if (newStatus === "failed" && Array.isArray(statusObj.errors) && statusObj.errors.length > 0) {
              const firstErr = statusObj.errors[0];
              errorCode = String(firstErr.code || "");
              const details = firstErr.error_data?.details;
              errorMessage = details
                ? `${firstErr.title || firstErr.message || "Delivery failed"}: ${details}`
                : firstErr.message || firstErr.title || "Failed to deliver message";
              console.error(`[Webhook Delivery Failure]: Code ${errorCode} - "${errorMessage}"`);
            }

            const statusMetadata: Record<string, unknown> = {
              statusTimestamp: statusObj.timestamp,
              recipientId: statusObj.recipient_id,
              bizOpaqueCallbackData: statusObj.biz_opaque_callback_data,
            };

            if (statusObj.conversation) {
              statusMetadata.conversation = {
                metaConversationId: statusObj.conversation.id,
                expirationTimestamp: statusObj.conversation.expiration_timestamp,
                originType: statusObj.conversation.origin?.type,
              };
            }

            if (statusObj.pricing) {
              statusMetadata.pricing = {
                billable: statusObj.pricing.billable,
                pricingModel: statusObj.pricing.pricing_model,
                category: statusObj.pricing.category,
              };
            }

            // 1. Update Conversation Messages (with monotonic status state machine)
            const updatedMsg = await updateMessageStatus(
              metaMessageId,
              newStatus,
              errorCode,
              errorMessage,
              Object.keys(statusMetadata).length > 0 ? statusMetadata : undefined
            );

            if (updatedMsg) {
              emitMessageStatus(
                userId,
                updatedMsg.conversationId,
                metaMessageId,
                updatedMsg.status,
                errorCode,
                errorMessage
              );
            }

            // 2. Also update Broadcast Campaign Messages if this wamid belongs to a campaign
            const campMsg = await getCampaignMessageByMetaId(metaMessageId);
            if (campMsg) {
              const timestampKey =
                newStatus === "sent" ? "sentAt"
                : newStatus === "delivered" ? "deliveredAt"
                : newStatus === "read" ? "readAt"
                : newStatus === "failed" ? "failedAt"
                : undefined;

              const eventTimestamp = statusObj.timestamp
                ? new Date(Number(statusObj.timestamp) * 1000)
                : new Date();

              await updateCampaignMessageStatusByMetaId(
                metaMessageId,
                newStatus as any,
                timestampKey,
                errorMessage,
                eventTimestamp
              );

              publishRealtimeEvent("campaign:status", userId, {
                campaignId: campMsg.campaignId,
                campaignMessageId: campMsg.id,
                status: newStatus,
                metaMessageId,
                errorCode,
                errorMessage,
              }).catch(() => {});
            }
          }
        }
      }
    }

    return NextResponse.json({ success: true, received: true }, { status: 200 });
  } catch (err: unknown) {
    console.error("[Webhook Error]:", err);
    // Meta requires HTTP 200 OK or it retries exponentially and disables the webhook
    return NextResponse.json(
      { success: false, error: "Internal processing error" },
      { status: 200 }
    );
  }
}
