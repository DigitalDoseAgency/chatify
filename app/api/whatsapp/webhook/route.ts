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
  createWhatsAppOrder,
} from "@/lib/db/queries";
import {
  verifyMetaWebhookSignature,
  downloadMetaMedia,
  parseAccountSettingsUpdateEvent,
} from "@/lib/meta/whatsapp-messaging";
import { cleanPhoneNumber } from "@/lib/meta/constants";
import {
  emitNewMessage,
  emitMessageStatus,
  emitConversationUpdated,
  emitContactCreated,
  emitContactUpdated,
  emitOrderReceived,
} from "@/lib/socket/server";
import { publishRealtimeEvent } from "@/lib/socket/redis-pubsub";
import { routeInboundCustomerMessage } from "@/lib/flows/flow-router";
import { getUserById } from "@/lib/db/queries/users";
import {
  isOptOutKeyword,
  handleInboundOptOut,
  DEFAULT_OPT_OUT_KEYWORDS,
} from "@/lib/opt-out/opt-out-service";
import { WebhookLogger } from "@/lib/meta/webhook-logger";
import { scheduleBackgroundTask } from "@/lib/meta/background-worker";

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

    const hasSecret = Boolean(appSecret);
    const hasSignature = Boolean(signature);
    let isSignatureValid = !hasSecret;

    // 1. Verify HMAC-SHA256 signature if app secret is configured
    if (hasSecret) {
      if (!hasSignature) {
        console.warn("[Webhook]: Missing X-Hub-Signature-256 header while META_APP_SECRET is configured.");
        if (process.env.NODE_ENV === "production") {
          return NextResponse.json({ error: "Missing signature" }, { status: 401 });
        }
      } else {
        isSignatureValid = verifyMetaWebhookSignature(rawBody, signature, appSecret);
        if (!isSignatureValid) {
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
    } catch (parseErr) {
      console.error("[Webhook]: Failed to parse JSON payload");
      WebhookLogger.logPipelineError("JSON_PARSE", {}, parseErr);
      return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
    }

    // Senior Developer Webhook Logger: Trace full incoming Meta envelope & payload
    WebhookLogger.logIncomingEnvelope(payload, {
      valid: isSignatureValid,
      present: hasSignature,
    });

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
        const rawPhoneId = value.metadata?.phone_number_id || value.phone_number_id;
        const phoneNumberId = rawPhoneId
          ? String(rawPhoneId).trim().replace(/^["']|["']$/g, "")
          : undefined;
        const cleanWabaId = wabaId
          ? String(wabaId).trim().replace(/^["']|["']$/g, "")
          : undefined;

        // Find tenant / business credentials
        let credential = phoneNumberId
          ? await getBusinessCredentialsByPhoneNumberId(phoneNumberId)
          : undefined;

        if (!credential && cleanWabaId) {
          credential = await getBusinessCredentialsByWabaId(cleanWabaId);
        }

        const displayPhone =
          value.metadata?.display_phone_number ||
          value.display_phone_number ||
          (credential as any)?.displayPhoneNumber ||
          "Unknown";

        if (!credential) {
          WebhookLogger.logTenantResolution("UNMAPPED", {
            phoneNumberId,
            wabaId: cleanWabaId,
            field,
          });

          console.warn(
            `[Webhook Diagnostic Warning]: Received WhatsApp payload for unmapped credentials.\n` +
            `  - Phone Number ID: ${phoneNumberId || "N/A"}\n` +
            `  - Display Phone Number: ${displayPhone}\n` +
            `  - WABA ID: ${cleanWabaId || "N/A"}\n` +
            `  - Field: ${field}\n` +
            `Action Required: Add or update this Phone Number ID / WABA ID in the WhatsApp Settings dashboard to route messages.`
          );

          publishRealtimeEvent("account:status", "all", {
            type: "unmapped_payload",
            phoneNumberId,
            displayPhoneNumber: displayPhone,
            wabaId: cleanWabaId,
            field,
            messageCount: Array.isArray(value.messages) ? value.messages.length : 0,
            timestamp: Date.now(),
            hint: "Incoming message received for an unregistered Phone Number ID or WABA ID. Please verify your WhatsApp Business credentials.",
          }).catch(() => {});

          continue;
        }

        const userId = credential.userId;
        const effectivePhoneNumberId = phoneNumberId || credential.phoneNumberId || undefined;
        const effectiveWabaId = cleanWabaId || credential.wabaId || undefined;

        WebhookLogger.logTenantResolution("MATCHED", {
          phoneNumberId: effectivePhoneNumberId,
          wabaId: effectiveWabaId,
          userId,
          businessName: (credential as any)?.businessName,
          field,
        });

        // =========================================================================
        // CASE 1: Lifecycle / Account Status Updates
        // =========================================================================
        if (field === "phone_number_quality_update") {
          const currentLimit =
            value.max_daily_conversations_per_business ||
            value.current_limit;
          WebhookLogger.logLifecycleEvent("phone_number_quality_update", userId, {
            phoneNumberId: effectivePhoneNumberId,
            currentLimit,
            event: value.event,
            newQualityScore: value.event || value.new_quality_score,
          });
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
            phoneNumberId: effectivePhoneNumberId,
            currentLimit: currentLimit,
            maxDailyConversationsPerBusiness: value.max_daily_conversations_per_business,
            newQualityScore: value.event || value.new_quality_score,
            event: value.event,
          }).catch(() => {});
          continue;
        }

        if (field === "message_template_status_update") {
          WebhookLogger.logLifecycleEvent("message_template_status_update", userId, {
            templateId: value.message_template_id,
            templateName: value.message_template_name,
            event: value.event,
            reason: value.reason,
          });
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
          WebhookLogger.logLifecycleEvent("account_update", userId, {
            wabaId: effectiveWabaId,
            event: value.event,
          });
          publishRealtimeEvent("account:status", userId, {
            type: "account_update",
            wabaId: effectiveWabaId,
            event: value.event,
          }).catch(() => {});
          continue;
        }

        if (field === "phone_number_name_update") {
          const decision = value.decision;
          const requestedVerifiedName = value.requested_verified_name;
          const displayPhoneNumber =
            value.display_phone_number ||
            value.metadata?.display_phone_number ||
            displayPhone;
          const rejectionReason = value.rejection_reason;

          WebhookLogger.logLifecycleEvent("phone_number_name_update", userId, {
            phoneNumberId: effectivePhoneNumberId,
            displayPhoneNumber,
            decision,
            requestedVerifiedName,
            rejectionReason,
          });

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
            phoneNumberId: effectivePhoneNumberId,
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
          const maxPhones =
            value.max_phone_numbers_per_waba ||
            value.max_phone_numbers_per_business;

          WebhookLogger.logLifecycleEvent("business_capability_update", userId, {
            phoneNumberId: effectivePhoneNumberId,
            maxDailyConversationsPerBusiness: maxDaily,
            maxPhoneNumbersPerBusiness: maxPhones,
          });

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
            phoneNumberId: effectivePhoneNumberId,
            maxDailyConversationsPerBusiness: maxDaily,
            maxDailyConversationPerPhone: maxDaily,
            maxPhoneNumbersPerBusiness: maxPhones,
            maxPhoneNumbersPerWaba: maxPhones,
          }).catch(() => {});
          continue;
        }

        if (field === "account_alerts") {
          const alertInfo = value.alert_info || {};
          WebhookLogger.logLifecycleEvent("account_alerts", userId, {
            wabaId: effectiveWabaId,
            entityType: value.entity_type,
            entityId: value.entity_id,
            alertType: alertInfo.alert_type || value.alert_type,
            severity: alertInfo.alert_severity || value.severity,
            description: alertInfo.alert_description || value.description,
          });
          publishRealtimeEvent("account:status", userId, {
            type: "account_alerts",
            wabaId: effectiveWabaId,
            entityType: value.entity_type,
            entityId: value.entity_id,
            alertType: alertInfo.alert_type || value.alert_type,
            severity: alertInfo.alert_severity || value.severity,
            description: alertInfo.alert_description || value.description,
            status: alertInfo.alert_status,
          }).catch(() => {});
          continue;
        }

        if (field === "template_category_update") {
          const tplName = value.message_template_name;
          const newCategory = value.new_category;

          WebhookLogger.logLifecycleEvent("template_category_update", userId, {
            wabaId: effectiveWabaId,
            templateId: value.message_template_id,
            templateName: tplName,
            previousCategory: value.current_category || value.previous_category,
            currentCategory: value.current_category || value.previous_category,
            newCategory: newCategory,
          });

          // Automatically sync reclassified template category into campaigns using this template
          if (tplName && newCategory) {
            try {
              const { db } = await import("@/lib/db");
              const { campaigns } = await import("@/lib/db/schema");
              const { sql } = await import("drizzle-orm");
              await db
                .update(campaigns)
                .set({
                  whatsappTemplateData: sql`jsonb_set(
                    COALESCE(${campaigns.whatsappTemplateData}, '{}'::jsonb),
                    '{category}',
                    to_jsonb(${newCategory}::text)
                  )`,
                  updatedAt: new Date(),
                })
                .where(
                  sql`${campaigns.userId} = ${userId} AND ${campaigns.whatsappTemplateData}->>'templateName' = ${tplName}`
                );
            } catch (syncErr) {
              console.warn("[Webhook]: Could not sync reclassified template category into campaigns:", syncErr);
            }
          }

          publishRealtimeEvent("account:status", userId, {
            type: "template_category_update",
            wabaId: effectiveWabaId,
            templateId: value.message_template_id,
            templateName: tplName,
            previousCategory: value.current_category || value.previous_category,
            currentCategory: value.current_category || value.previous_category,
            newCategory: newCategory,
            correctCategory: value.correct_category,
          }).catch(() => {});
          continue;
        }

        if (field === "account_settings_update") {
          const parsedSettings = parseAccountSettingsUpdateEvent(value);

          WebhookLogger.logLifecycleEvent("account_settings_update", userId, {
            phoneNumberId: effectivePhoneNumberId,
            wabaId: effectiveWabaId,
            callPermissionMode: parsedSettings.callPermissionMode,
            event: parsedSettings.event || value.event,
          });

          publishRealtimeEvent("account:status", userId, {
            type: "account_settings_update",
            phoneNumberId: effectivePhoneNumberId,
            wabaId: effectiveWabaId,
            callPermissionMode: parsedSettings.callPermissionMode,
            event: parsedSettings.event || value.event,
            timestamp: parsedSettings.timestamp || Date.now(),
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
            phoneNumberId: effectivePhoneNumberId,
            wabaId: effectiveWabaId,
            errors: value.errors,
          }).catch(() => {});
        }

        if (field !== "messages" && field !== "smb_message_echoes") continue;

        // =========================================================================
        // CASE 2: Process Inbound Messages and Companion Echoes
        // =========================================================================
        const rawMessagesList = Array.isArray(value.messages)
          ? value.messages
          : value.smb_message_echoes
          ? (Array.isArray(value.smb_message_echoes) ? value.smb_message_echoes : [value.smb_message_echoes])
          : [];

        if (rawMessagesList.length > 0) {
          const contactsMap = new Map<string, string>();
          if (Array.isArray(value.contacts)) {
            for (const c of value.contacts) {
              const rawProfileName = c?.profile?.name;
              const trimmedProfileName =
                typeof rawProfileName === "string" ? rawProfileName.trim() : "";
              if (trimmedProfileName) {
                if (c.wa_id) {
                  const cClean = cleanPhoneNumber(c.wa_id);
                  contactsMap.set(c.wa_id, trimmedProfileName);
                  if (cClean) {
                    contactsMap.set(cClean, trimmedProfileName);
                    contactsMap.set(`+${cClean}`, trimmedProfileName);
                  }
                }
                if (c.user_id) {
                  contactsMap.set(c.user_id, trimmedProfileName);
                }
              }
            }
          }

          for (const msg of rawMessagesList) {
            const metaMessageId = msg?.id;
            const senderRawPhone = msg?.from || msg?.user_id;
            const cleanDigits = cleanPhoneNumber(senderRawPhone);
            const cleanSenderPhone =
              cleanDigits || (typeof senderRawPhone === "string" ? senderRawPhone.trim() : "");

            // Normalize message type robustly: case-insensitive, inferring type if omitted
            const rawType = typeof msg?.type === "string" ? msg.type.trim().toLowerCase() : "";
            const msgType =
              rawType ||
              (msg?.text ? "text"
              : msg?.audio ? "audio"
              : msg?.image ? "image"
              : msg?.video ? "video"
              : msg?.document ? "document"
              : msg?.sticker ? "sticker"
              : msg?.location ? "location"
              : msg?.contacts ? "contacts"
              : msg?.interactive ? "interactive"
              : msg?.button ? "button"
              : msg?.order ? "order"
              : msg?.system ? "system"
              : msg?.reaction ? "reaction"
              : Array.isArray(msg?.errors) && msg.errors.length > 0 ? "unsupported"
              : "text");

            // Safe diagnostic logging for inbound messages (Step 2 compliance)
            const hasTextBody = Boolean(
              typeof msg?.text?.body === "string" ||
              typeof msg?.text?.body === "number" ||
              typeof msg?.text === "string" ||
              typeof msg?.body === "string"
            );
            WebhookLogger.logInboundMessageDiagnostics({
              field,
              phoneNumberId,
              messagingProduct: value.messaging_product,
              messageId: metaMessageId,
              from: cleanSenderPhone,
              type: msgType,
              hasTextBody,
              textLength: typeof msg?.text?.body === "string" ? msg.text.body.length : undefined,
              errors: Array.isArray(msg?.errors) ? msg.errors : undefined,
            });

            const cleanBusinessPhone = cleanPhoneNumber(displayPhone);
            const isSmbEcho =
              field === "smb_message_echoes" ||
              Boolean(cleanBusinessPhone && cleanSenderPhone === cleanBusinessPhone);

            const recipientRawPhone = msg?.to || msg?.recipient_id;
            const cleanRecipientPhone = cleanPhoneNumber(recipientRawPhone);
            const effectiveCustomerPhone = isSmbEcho
              ? (cleanRecipientPhone || cleanSenderPhone)
              : cleanSenderPhone;

            try {
              if (!metaMessageId || !effectiveCustomerPhone) {
                WebhookLogger.logPipelineStep("SKIPPED_INVALID_PAYLOAD", metaMessageId || "UNKNOWN", {
                  reason: "Missing message ID or customer phone",
                  senderRawPhone,
                  recipientRawPhone,
                });
                continue;
              }

              const profileName =
                contactsMap.get(effectiveCustomerPhone) ||
                contactsMap.get(cleanSenderPhone) ||
                contactsMap.get(senderRawPhone) ||
                contactsMap.get(`+${effectiveCustomerPhone}`) ||
                (msg.user_id ? contactsMap.get(msg.user_id) : null) ||
                null;

              WebhookLogger.logMessageStart(metaMessageId, {
                from: cleanSenderPhone,
                customer: effectiveCustomerPhone,
                isEcho: isSmbEcho,
                type: msgType,
                timestamp: msg.timestamp,
                profileName,
                userId,
              });

              // IDEMPOTENCY CHECK: Skip if message already ingested
              const existingMessage = await getMessageByMetaId(metaMessageId);
              if (existingMessage) {
                WebhookLogger.logPipelineStep("DEDUPLICATION_SKIPPED", metaMessageId, {
                  existingDbId: existingMessage.id,
                  conversationId: existingMessage.conversationId,
                });
                continue;
              }

              // Handle emoji reactions: attach to referenced message without creating phantom chat messages
              if (msgType === "reaction") {
                const reaction = msg.reaction;
                if (reaction?.message_id) {
                  const targetMsg = await getMessageByMetaId(reaction.message_id);
                  if (targetMsg) {
                    const targetMeta = (targetMsg.metadata as Record<string, unknown>) || {};
                    const existingReactions = (targetMeta.reactions as Array<any>) || [];
                    const filteredReactions = existingReactions.filter(
                      (r) => r.from !== effectiveCustomerPhone
                    );
                    if (reaction.emoji) {
                      filteredReactions.push({
                        from: effectiveCustomerPhone,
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

                    WebhookLogger.logPipelineStep("REACTION_PROCESSED", metaMessageId, {
                      targetMetaId: reaction.message_id,
                      emoji: reaction.emoji,
                      conversationId: targetMsg.conversationId,
                    });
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
                if (typeof msg.text?.body === "string") {
                  contentText = msg.text.body;
                } else if (typeof msg.text?.body === "number") {
                  contentText = String(msg.text.body);
                } else if (typeof msg.text === "string") {
                  contentText = msg.text;
                } else if (typeof msg.body === "string") {
                  contentText = msg.body;
                } else {
                  contentText = "";
                }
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
                if (msg.image?.caption) customPayloadMetadata.caption = msg.image.caption;
              } else if (msgType === "video") {
                contentText = msg.video?.caption || "Video";
                mediaMimeType = msg.video?.mime_type || "video/mp4";
                rawMediaId = msg.video?.id;
                if (msg.video?.caption) customPayloadMetadata.caption = msg.video.caption;
              } else if (msgType === "document") {
                contentText = msg.document?.caption || msg.document?.filename || "Document";
                mediaMimeType = msg.document?.mime_type || "application/pdf";
                rawMediaId = msg.document?.id;
                if (msg.document?.filename) customPayloadMetadata.filename = msg.document.filename;
                if (msg.document?.caption) customPayloadMetadata.caption = msg.document.caption;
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
                };
              } else if (msgType === "contacts") {
                const contactList = Array.isArray(msg.contacts) ? msg.contacts : [];
                const firstContact = contactList[0];
                const cName =
                  firstContact?.name?.formatted_name ||
                  firstContact?.name?.first_name ||
                  "Shared Contact";
                const cPhone = firstContact?.phones?.[0]?.phone || "";
                const cOrg = firstContact?.org?.company || "";
                contentText = `👤 Contact: ${cName}${cOrg ? ` (${cOrg})` : ""}${cPhone ? ` - ${cPhone}` : ""}`;
                customPayloadMetadata.contacts = contactList;
              } else if (msgType === "interactive") {
                const interactive = msg.interactive;
                if (interactive?.type === "button_reply") {
                  contentText = interactive.button_reply?.title || interactive.button_reply?.id || "Button Reply";
                  interactiveReplyMetadata = {
                    type: "button_reply",
                    id: interactive.button_reply?.id,
                    title: interactive.button_reply?.title,
                  };
                } else if (interactive?.type === "list_reply") {
                  contentText = interactive.list_reply?.title || interactive.list_reply?.id || "List Option";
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
                contentText = msg.button?.text || msg.button?.payload || "Button Reply";
                interactiveReplyMetadata = {
                  type: "quick_reply",
                  text: msg.button?.text,
                  payload: msg.button?.payload,
                };
              } else if (msgType === "order") {
                const order = msg.order || {};
                const catalogId = order.catalog_id || "";
                const orderText = order.text || "";
                const productItems = Array.isArray(order.product_items) ? order.product_items : [];

                let totalAmount = 0;
                let orderCurrency = "USD";
                let totalItemCount = 0;

                const parsedOrderItems = productItems.map((item: any) => {
                  const sku = item.product_retailer_id || "Item";
                  const qty = Number(item.quantity) || 1;
                  const price = parseFloat(String(item.item_price)) || 0;
                  totalAmount += qty * price;
                  totalItemCount += qty;
                  if (item.currency) orderCurrency = item.currency;
                  return {
                    product_retailer_id: sku,
                    productRetailerId: sku,
                    quantity: qty,
                    item_price: price,
                    itemPrice: price,
                    currency: item.currency || orderCurrency,
                  };
                });

                const itemDescriptions = parsedOrderItems.map((item: any) => {
                  const priceStr = item.item_price > 0 ? `${item.currency} ${item.item_price.toFixed(2)}` : "";
                  return `• ${item.quantity}x ${item.product_retailer_id}${priceStr ? ` (${priceStr})` : ""}`;
                });

                const lines = [
                  `🛒 WhatsApp Order (${totalItemCount} ${totalItemCount === 1 ? "item" : "items"}) - ${orderCurrency} ${totalAmount.toFixed(2)}`
                ];
                if (itemDescriptions.length > 0) {
                  lines.push(...itemDescriptions);
                }
                if (orderText.trim()) {
                  lines.push(`Note: ${orderText.trim()}`);
                }
                contentText = lines.join("\n");

                customPayloadMetadata.order = {
                  catalogId,
                  customerNote: orderText,
                  items: parsedOrderItems,
                  itemCount: totalItemCount,
                  totalAmount: totalAmount.toFixed(2),
                  currency: orderCurrency,
                };
              } else if (msgType === "system") {
                const systemObj = msg.system || {};
                contentText = systemObj.body || `[System: ${systemObj.type || "Update"}]`;
                customPayloadMetadata.system = systemObj;
              } else if (msgType === "unsupported") {
                const errList = Array.isArray(msg.errors) ? msg.errors : [];
                const firstErr = errList[0];
                const unsupportedSubtype = (msg as any)?.unsupported?.type;
                const errCode = firstErr?.code;
                const rawDetail = firstErr?.message || firstErr?.title || "";

                // Provide clear, actionable diagnostic context instead of generic "Message type unknown"
                let descriptiveDetail = rawDetail;
                const normalizedDetail = rawDetail.toLowerCase();
                if (
                  !rawDetail ||
                  normalizedDetail.includes("unknown") ||
                  normalizedDetail === "message type is currently not supported." ||
                  normalizedDetail === "unsupported message type"
                ) {
                  if (unsupportedSubtype === "ephemeral" || unsupportedSubtype === "disappearing") {
                    descriptiveDetail = "Disappearing message not supported by WhatsApp Business API";
                  } else if (unsupportedSubtype === "poll" || unsupportedSubtype === "poll_update") {
                    descriptiveDetail = "Poll message not supported by WhatsApp Business API";
                  } else if (unsupportedSubtype === "edit" || unsupportedSubtype === "revoke") {
                    descriptiveDetail = "Message edit/deletion update";
                  } else if (errCode === 131051) {
                    descriptiveDetail = "Message format not supported by Meta Cloud API (e.g. Automated Authentication/OTP Template, Disappearing Message, or Poll)";
                  } else {
                    descriptiveDetail = "Message format not supported (e.g. Automated Authentication/OTP Template, Disappearing Message, or Poll)";
                  }
                }

                const codeSuffix = errCode ? ` (Code ${errCode})` : "";
                contentText = `⚠️ [Unsupported message${codeSuffix}: ${descriptiveDetail}]`;
                if (errList.length > 0) {
                  customPayloadMetadata.errors = errList;
                }
                customPayloadMetadata.isUnsupported = true;
                if (unsupportedSubtype) {
                  customPayloadMetadata.unsupportedSubtype = unsupportedSubtype;
                }
                if (errCode) {
                  customPayloadMetadata.errorCode = String(errCode);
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
              if (!isSmbEcho) {
                try {
                  tenantUser = await getUserById(userId);
                } catch (userErr) {
                  console.warn("[Webhook]: Could not fetch tenant user for opt-out check:", userErr);
                }
              }
              const optOutKeywords = tenantUser?.optOutKeywords || DEFAULT_OPT_OUT_KEYWORDS;
              const isOptOut = !isSmbEcho && isOptOutKeyword(contentText, optOutKeywords);

              if (isOptOut) {
                WebhookLogger.logPipelineStep("OPT_OUT_DETECTED", metaMessageId, {
                  sender: effectiveCustomerPhone,
                  contentText,
                });

                // 1. Get or create conversation thread for audit and message history
                const conversation = await getOrCreateConversation(
                  userId,
                  effectiveCustomerPhone,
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
                  customerPhoneNumber: effectiveCustomerPhone,
                  contentText,
                  conversationId: conversation.id,
                  metaMessageId,
                  credential,
                });

                WebhookLogger.logPipelineStep("OPT_OUT_COMPLETED", metaMessageId, {
                  conversationId: conversation.id,
                  savedMessageId: savedInbound.id,
                });

                // Cease further processing & skip downstream flow routing
                continue;
              }

              // Find or automatically create Contact
              let contact = await getContactByUserAndPhone(userId, effectiveCustomerPhone);
              const isNewContact = !contact;

              const rawProfile = profileName ? profileName.trim() : "";
              const hasValidProfileName = Boolean(
                rawProfile &&
                rawProfile.toLowerCase() !== "unnamed contact" &&
                rawProfile.toLowerCase() !== "whatsapp user"
              );

              if (!contact) {
                // Unknown number: Only save to contacts list if a profile name is found from Meta webhook
                if (hasValidProfileName) {
                  try {
                    contact = await createContact({
                      userId,
                      name: rawProfile,
                      phoneNumber: `+${effectiveCustomerPhone}`,
                      category: "Inbound Lead",
                    });
                    if (contact) {
                      emitContactCreated(userId, contact);
                    }
                  } catch (contactErr) {
                    console.warn("[Webhook]: Could not create contact (may already exist):", contactErr);
                  }
                }
              } else {
                // Existing contact: preserve saved contact name, update if missing or placeholder and profileName is now available
                if (hasValidProfileName && (!contact.name || contact.name === "WhatsApp User")) {
                  const updated = await updateContact(userId, contact.id, { name: rawProfile });
                  if (updated) {
                    emitContactUpdated(userId, updated);
                  }
                  contact.name = rawProfile;
                }
              }

              WebhookLogger.logPipelineStep("CONTACT_RESOLVED", metaMessageId, {
                contactId: contact?.id || null,
                contactName: contact?.name || null,
                isNew: isNewContact,
              });

              // Find or create Conversation thread
              const conversation = await getOrCreateConversation(
                userId,
                effectiveCustomerPhone,
                contentText
              );

              WebhookLogger.logPipelineStep("CONVERSATION_RESOLVED", metaMessageId, {
                conversationId: conversation.id,
              });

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

                WebhookLogger.logPipelineStep("CTWA_REFERRAL_RECORDED", metaMessageId, {
                  conversationId: conversation.id,
                  headline: referral.headline,
                  ctwaClid: referral.ctwa_clid,
                });
              }

              // If this is an inbound order, record in whatsapp_orders table
              let createdOrder: any = null;
              if (msgType === "order" && customPayloadMetadata.order) {
                try {
                  const orderData = customPayloadMetadata.order as any;
                  createdOrder = await createWhatsAppOrder({
                    userId,
                    conversationId: conversation.id,
                    contactId: contact?.id || null,
                    wamid: metaMessageId,
                    customerPhone: `+${effectiveCustomerPhone}`,
                    customerName: contact?.name || profileName || null,
                    catalogId: orderData.catalogId || "",
                    items: orderData.items || [],
                    itemCount: orderData.itemCount || 1,
                    customerNote: orderData.customerNote || null,
                    totalAmount: orderData.totalAmount || "0.00",
                    currency: orderData.currency || "USD",
                    status: "pending",
                  });
                  if (createdOrder) {
                    orderData.orderId = createdOrder.id;
                    orderData.status = createdOrder.status;

                    WebhookLogger.logPipelineStep("ORDER_RECORDED", metaMessageId, {
                      orderId: createdOrder.id,
                      itemCount: orderData.itemCount,
                      totalAmount: orderData.totalAmount,
                      currency: orderData.currency,
                    });

                    // Trigger automated confirmation reply message to customer via guaranteed background task
                    if (!isSmbEcho && credential?.phoneNumberId && credential?.accessToken) {
                      const credPhoneId = credential.phoneNumberId;
                      const credToken = credential.accessToken;
                      const orderId = createdOrder.id;
                      const itemCount = orderData.itemCount;
                      const orderCurrency = orderData.currency;
                      const orderAmount = orderData.totalAmount;
                      scheduleBackgroundTask(`order-reply-${orderId}`, async () => {
                        try {
                          const { sendWhatsAppTextMessage } = await import("@/lib/meta/whatsapp-messaging");
                          const replyText = `Thank you for your order! We have received your order (#${orderId}) with ${itemCount} ${itemCount === 1 ? "item" : "items"} (Total: ${orderCurrency} ${orderAmount}). Our team is processing it.`;
                          await sendWhatsAppTextMessage({
                            phoneNumberId: credPhoneId,
                            accessToken: credToken,
                            to: effectiveCustomerPhone,
                            text: replyText,
                            replyToMessageId: metaMessageId,
                          });
                        } catch (err) {
                          console.warn("[Webhook]: Could not dispatch automated order confirmation:", err);
                        }
                      });
                    }
                  }
                } catch (orderErr) {
                  console.warn("[Webhook]: Could not persist WhatsApp order record:", orderErr);
                }
              }

              // Extract Inbound Contextual Reply (msg.context)
              let inboundReplyToContext: any = null;
              const rawContext = msg.context;
              if (rawContext && (rawContext.id || rawContext.forwarded || rawContext.referred_product)) {
                let parentMsg: any = null;
                if (rawContext.id) {
                  try {
                    parentMsg = await getMessageByMetaId(rawContext.id);
                  } catch (lookupErr) {
                    console.warn("[Webhook]: Could not lookup parent quoted message:", lookupErr);
                  }
                }

                const senderName = parentMsg
                  ? parentMsg.direction === "outbound"
                    ? "You"
                    : (contact?.name || profileName || "Customer")
                  : rawContext.from && rawContext.from !== effectiveCustomerPhone
                  ? "You"
                  : (contact?.name || profileName || "Customer");

                const snippet = parentMsg?.content
                  ? parentMsg.content.slice(0, 140)
                  : parentMsg?.messageType
                  ? `[${parentMsg.messageType}]`
                  : "Quoted message";

                inboundReplyToContext = {
                  metaMessageId: rawContext.id || null,
                  dbMessageId: parentMsg?.id || null,
                  senderName,
                  senderPhone: rawContext.from || null,
                  snippet,
                  messageType: parentMsg?.messageType || "text",
                  mediaUrl: parentMsg?.mediaUrl || null,
                  forwarded: Boolean(rawContext.forwarded),
                  frequentlyForwarded: Boolean(rawContext.frequently_forwarded),
                  referredProduct: rawContext.referred_product
                    ? {
                        catalogId: rawContext.referred_product.catalog_id,
                        productRetailerId: rawContext.referred_product.product_retailer_id,
                      }
                    : undefined,
                };

                WebhookLogger.logPipelineStep("CONTEXT_REPLY_RESOLVED", metaMessageId, {
                  quotedMetaId: rawContext.id,
                  parentFound: Boolean(parentMsg),
                  senderName,
                });
              }

              // Save incoming message in database with authoritative timestamp and metaMessageId
              const messageCreatedAt = msg.timestamp
                ? new Date(Number(msg.timestamp) * 1000)
                : new Date();

              const savedMessage = await createMessage({
                conversationId: conversation.id,
                contactId: contact?.id || null,
                businessId: userId,
                direction: isSmbEcho ? "outbound" : "inbound",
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
                  isEcho: isSmbEcho ? true : undefined,
                  referral: msg.referral || undefined,
                  mediaId: rawMediaId || undefined,
                  interactiveReply: interactiveReplyMetadata || undefined,
                  replyTo: inboundReplyToContext || undefined,
                  forwarded: rawContext?.forwarded ? true : undefined,
                  frequentlyForwarded: rawContext?.frequently_forwarded ? true : undefined,
                },
              });

              WebhookLogger.logPipelineStep("MESSAGE_PERSISTED", metaMessageId, {
                dbMessageId: savedMessage.id,
                conversationId: conversation.id,
                type: msgType,
              });

              // Update conversation snippet and increment unread count
              const updatedConversation = await updateConversationLastMessage(
                conversation.id,
                contentText,
                !isSmbEcho,
                msgType,
                metaMessageId
              );

              // Emit real-time updates via Socket.IO & Redis Pub/Sub
              emitNewMessage(userId, conversation.id, {
                ...savedMessage,
                contactName: contact?.name,
              });

              if (createdOrder) {
                emitOrderReceived(userId, {
                  ...createdOrder,
                  conversationId: conversation.id,
                });
              }

              if (updatedConversation) {
                emitConversationUpdated(userId, {
                  ...updatedConversation,
                  contactName: contact?.name,
                });
              }

              WebhookLogger.logPipelineStep("REALTIME_EMITTED", metaMessageId, {
                conversationId: conversation.id,
              });

              // Non-blocking asynchronous message routing via guaranteed execution context
              if (!isSmbEcho && msgType !== "unsupported") {
                WebhookLogger.logRoutingWorker("DISPATCHED", metaMessageId, {
                  conversationId: conversation.id,
                  customerPhone: effectiveCustomerPhone,
                });

                scheduleBackgroundTask(`flow-routing-${metaMessageId}`, async () => {
                  try {
                    const outcome = await routeInboundCustomerMessage({
                      userId,
                      conversationId: conversation.id,
                      contactId: contact?.id || null,
                      customerPhoneNumber: effectiveCustomerPhone,
                      contentText,
                      interactiveReply: interactiveReplyMetadata,
                      referral: msg.referral || null,
                      metaMessageId,
                    });
                    WebhookLogger.logRoutingWorker("SUCCESS", metaMessageId, {
                      conversationId: conversation.id,
                      customerPhone: effectiveCustomerPhone,
                      outcome,
                    });
                  } catch (routingErr) {
                    WebhookLogger.logRoutingWorker("FAILED", metaMessageId, {
                      conversationId: conversation.id,
                      customerPhone: effectiveCustomerPhone,
                      error: routingErr,
                    });
                  }
                });
              } else {
                WebhookLogger.logRoutingWorker("SKIPPED", metaMessageId, {
                  reason: isSmbEcho
                    ? "Outbound echo message skipped from flow bot routing"
                    : "Unsupported message type skipped from flow bot routing",
                  conversationId: conversation.id,
                });
              }

              // Non-blocking async media download in guaranteed background worker
              if (rawMediaId && credential.accessToken) {
                const mediaToken = credential.accessToken;
                const savedMsgId = savedMessage.id;
                const contactDisplayName = contact?.name;
                WebhookLogger.logMediaWorker("START", rawMediaId, {
                  wamid: metaMessageId,
                  mimeType: mediaMimeType,
                });

                scheduleBackgroundTask(`media-download-${rawMediaId}`, async () => {
                  try {
                    const downloaded = await downloadMetaMedia(rawMediaId, mediaToken);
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
                        .where(eq(messages.id, savedMsgId));

                      emitNewMessage(userId, conversation.id, {
                        ...savedMessage,
                        mediaUrl: downloaded.url,
                        mediaMimeType: downloaded.mimeType,
                        contactName: contactDisplayName,
                      });

                      WebhookLogger.logMediaWorker("SUCCESS", rawMediaId, {
                        wamid: metaMessageId,
                        url: downloaded.url,
                        mimeType: downloaded.mimeType,
                      });
                    }
                  } catch (err) {
                    WebhookLogger.logMediaWorker("FAILED", rawMediaId, {
                      wamid: metaMessageId,
                      error: err,
                    });
                  }
                });
              }
            } catch (msgErr) {
              WebhookLogger.logPipelineError(
                "INBOUND_MESSAGE_PROCESSING",
                {
                  wamid: metaMessageId,
                  from: cleanSenderPhone || senderRawPhone,
                  type: msgType,
                  userId,
                  phoneNumberId,
                  wabaId,
                },
                msgErr
              );
            }
          }
        }

        // =========================================================================
        // CASE 3: Process Message Status Delivery Receipts (sent, delivered, read, failed, deleted)
        // =========================================================================
        if (Array.isArray(value.statuses) && value.statuses.length > 0) {
          await Promise.all(
            value.statuses.map(async (statusObj: any) => {
              const metaMessageId = statusObj.id;
              const newStatus = statusObj.status;

              if (!metaMessageId || !newStatus) return;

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

              WebhookLogger.logStatusReceipt(metaMessageId, {
                status: newStatus,
                recipientId: statusObj.recipient_id,
                recipientUserId: statusObj.recipient_user_id,
                errorCode,
                errorMessage,
                pricingCategory: statusObj.pricing?.category,
                conversationOrigin: statusObj.conversation?.origin?.type,
              });

              const statusMetadata: Record<string, unknown> = {
                statusTimestamp: statusObj.timestamp,
                recipientId: statusObj.recipient_id,
                recipientUserId: statusObj.recipient_user_id,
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
            })
          );
        }
      }
    }

    return NextResponse.json({ success: true, received: true }, { status: 200 });
  } catch (err: unknown) {
    WebhookLogger.logPipelineError("TOP_LEVEL_POST_HANDLER", {}, err);
    // Meta requires HTTP 200 OK or it retries exponentially and disables the webhook
    return NextResponse.json(
      { success: false, error: "Internal processing error" },
      { status: 200 }
    );
  }
}
