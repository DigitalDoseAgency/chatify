import { cleanPhoneNumber } from "@/lib/meta/constants";
import { getActiveFlowSession, updateFlowSessionState } from "@/lib/db/queries";
import {
  advanceFlowOnInboundMessage,
  startFlowForConversation,
} from "./flow-engine";
import { findMatchingStartNodeFlow } from "./trigger-matcher";

export interface RouteInboundMessageParams {
  userId: string;
  conversationId: number;
  contactId?: string | null;
  customerPhoneNumber: string;
  contentText: string;
  interactiveReply?: Record<string, unknown> | {
    type?: string;
    id?: string;
    title?: string;
    description?: string;
    text?: string;
  };
  referral?: {
    source_id?: string | null;
    source_type?: string | null;
    source_url?: string | null;
    headline?: string | null;
    body?: string | null;
    media_type?: string | null;
    image_url?: string | null;
    video_url?: string | null;
    ctwa_clid?: string | null;
  } | null;
  metaMessageId?: string;
}

export type RoutingOutcome =
  | { action: "flow_started"; flowId: string; sessionId: string }
  | { action: "flow_advanced"; flowId: string; sessionId: string }
  | { action: "flow_terminated"; sessionId: string }
  | { action: "flow_completed"; sessionId: string }
  | { action: "off_hours_replied"; messageId?: string; replyText?: string }
  | { action: "off_hours_throttled"; reason: string }
  | { action: "welcome_replied"; messageId?: string; replyText?: string }
  | { action: "no_action"; reason?: string };

/**
 * Orchestrates inbound customer message handling through:
 * 0. Live Chat Operational Availability: Off-Hours (halts downstream) & Welcome greetings
 * 1. Active Flow Session Continuation: If the customer is in an active flow, advance or terminate.
 * 2. Start Node Keyword Triggering: If the message matches an active flow's Start Node, initiate the flow.
 */
export async function routeInboundCustomerMessage(
  params: RouteInboundMessageParams
): Promise<RoutingOutcome> {
  const {
    userId,
    conversationId,
    contactId,
    customerPhoneNumber,
    contentText,
    interactiveReply,
    referral,
    metaMessageId,
  } = params;

  // Non-blocking auto-read acknowledgment when flow router processes an inbound customer message
  if (metaMessageId) {
    (async () => {
      try {
        const { getBusinessCredentialsByUserId } = await import(
          "@/lib/db/queries/business-credentials"
        );
        const { markWhatsAppMessageAsRead } = await import(
          "@/lib/meta/whatsapp-messaging"
        );
        const credential = await getBusinessCredentialsByUserId(userId);
        if (credential?.phoneNumberId && credential?.accessToken) {
          await markWhatsAppMessageAsRead({
            phoneNumberId: credential.phoneNumberId,
            accessToken: credential.accessToken,
            messageId: metaMessageId,
          });
        }
      } catch (err) {
        console.warn("[Flow Router]: Auto-read acknowledgment warning:", err);
      }
    })();
  }

  const cleanPhone = cleanPhoneNumber(customerPhoneNumber);
  const startTime = Date.now();
  const preview = contentText ? contentText.substring(0, 50).replace(/\n/g, " ") : "[media/interactive]";

  console.log(
    `[Flow Worker:Start] Evaluating inbound routing for Conv ID: ${conversationId}, ` +
    `Phone: ${customerPhoneNumber} (Clean: ${cleanPhone || "INVALID"}), ` +
    `Preview: "${preview}"`
  );

  if (!cleanPhone) {
    console.warn(`[Flow Worker:Skip] Inbound routing aborted: invalid phone number "${customerPhoneNumber}"`);
    return { action: "no_action", reason: "Invalid customer phone number" };
  }

  // =========================================================================
  // 0. Business Operational Availability & Off-Hours Check (Tier 0)
  // =========================================================================
  try {
    const { getBusinessSettingsByUserId } = await import("@/lib/db/queries/business-settings");
    const {
      isWithinWorkingHours,
      isOffHoursReplyThrottled,
      shouldSendWelcomeReply,
    } = await import("@/lib/live-chat/working-hours");

    const settings = await getBusinessSettingsByUserId(userId);

    if (settings) {
      const isWithinHours = isWithinWorkingHours(
        settings.timezone,
        settings.schedules || []
      );

      // OFF-HOURS BRANCH
      if (!isWithinHours && settings.offHoursEnabled) {
        const throttled = await isOffHoursReplyThrottled(conversationId, 12);
        if (!throttled) {
          const { getBusinessCredentialsByUserId } = await import("@/lib/db/queries/business-credentials");
          const { sendWhatsAppTextMessage } = await import("@/lib/meta/whatsapp-messaging");
          const { createMessage, updateConversationLastMessage } = await import("@/lib/db/queries");
          const { emitNewMessage, emitConversationUpdated } = await import("@/lib/socket/server");
          const { publishRealtimeEvent } = await import("@/lib/socket/redis-pubsub");

          const credential = await getBusinessCredentialsByUserId(userId);
          if (credential?.phoneNumberId && credential?.accessToken) {
            const sendResult = await sendWhatsAppTextMessage({
              phoneNumberId: credential.phoneNumberId,
              accessToken: credential.accessToken,
              to: cleanPhone,
              text: settings.offHoursMessage,
            });

            const status = sendResult.success ? "sent" : "failed";
            const savedMsg = await createMessage({
              conversationId,
              contactId: contactId || null,
              businessId: userId,
              direction: "outbound",
              messageType: "text",
              content: settings.offHoursMessage,
              metaMessageId: sendResult.metaMessageId || null,
              status,
              metadata: {
                autoReplyType: "off_hours",
              },
            });

            const updatedConv = await updateConversationLastMessage(
              conversationId,
              settings.offHoursMessage,
              false,
              "text",
              sendResult.metaMessageId
            );

            emitNewMessage(userId, conversationId, savedMsg);
            if (updatedConv) {
              emitConversationUpdated(userId, updatedConv);
            }

            publishRealtimeEvent("message:new", userId, {
              conversationId,
              messageId: savedMsg.id,
              content: settings.offHoursMessage,
              direction: "outbound",
              autoReplyType: "off_hours",
            }).catch(() => {});

            console.log(
              `[Flow Worker:OffHours] Dispatched off-hours auto-reply to ${cleanPhone} ` +
              `(Conv ID: ${conversationId}, Status: ${status}) in ${Date.now() - startTime}ms`
            );

            // Precedence: halt further downstream Flow or AI processing during off hours
            return {
              action: "off_hours_replied",
              messageId: savedMsg.id,
              replyText: settings.offHoursMessage,
            };
          }
        } else {
          console.log(`[Flow Worker:OffHours] Auto-reply throttled for Conv ID: ${conversationId} (cooldown active)`);
          return {
            action: "off_hours_throttled",
            reason: "Off-hours reply throttled to 1 time per off-hours session",
          };
        }
      }

      // WELCOME REPLY BRANCH (Within Working Hours)
      if (isWithinHours && settings.welcomeEnabled) {
        const shouldWelcome = await shouldSendWelcomeReply(conversationId);
        if (shouldWelcome) {
          const { getBusinessCredentialsByUserId } = await import("@/lib/db/queries/business-credentials");
          const { sendWhatsAppTextMessage } = await import("@/lib/meta/whatsapp-messaging");
          const { createMessage, updateConversationLastMessage } = await import("@/lib/db/queries");
          const { emitNewMessage, emitConversationUpdated } = await import("@/lib/socket/server");
          const { publishRealtimeEvent } = await import("@/lib/socket/redis-pubsub");

          const credential = await getBusinessCredentialsByUserId(userId);
          if (credential?.phoneNumberId && credential?.accessToken) {
            const sendResult = await sendWhatsAppTextMessage({
              phoneNumberId: credential.phoneNumberId,
              accessToken: credential.accessToken,
              to: cleanPhone,
              text: settings.welcomeMessage,
            });

            const status = sendResult.success ? "sent" : "failed";
            const savedMsg = await createMessage({
              conversationId,
              contactId: contactId || null,
              businessId: userId,
              direction: "outbound",
              messageType: "text",
              content: settings.welcomeMessage,
              metaMessageId: sendResult.metaMessageId || null,
              status,
              metadata: {
                autoReplyType: "welcome",
              },
            });

            const updatedConv = await updateConversationLastMessage(
              conversationId,
              settings.welcomeMessage,
              false,
              "text",
              sendResult.metaMessageId
            );

            emitNewMessage(userId, conversationId, savedMsg);
            if (updatedConv) {
              emitConversationUpdated(userId, updatedConv);
            }

            publishRealtimeEvent("message:new", userId, {
              conversationId,
              messageId: savedMsg.id,
              content: settings.welcomeMessage,
              direction: "outbound",
              autoReplyType: "welcome",
            }).catch(() => {});

            console.log(
              `[Flow Worker:Welcome] Sent welcome auto-reply to ${cleanPhone} ` +
              `(Conv ID: ${conversationId}, Status: ${status}) in ${Date.now() - startTime}ms`
            );
          }
        }
      }
    }
  } catch (settingsErr) {
    console.warn("[Flow Worker:Warning] Business settings evaluation error:", settingsErr);
  }

  // =========================================================================
  // 1. CTWA Ad Referral Flow Match
  // =========================================================================
  if (referral) {
    try {
      console.log(`[Flow Worker:Referral] Evaluating CTWA Ad Referral (Source ID: ${referral.source_id || "N/A"})`);
      const { findMatchingAdReferralFlow } = await import("./referral-matcher");
      const matchedAdFlow = await findMatchingAdReferralFlow(userId, {
        sourceId: referral.source_id,
        headline: referral.headline,
        body: referral.body,
      });

      if (matchedAdFlow) {
        const startResult = await startFlowForConversation({
          conversationId,
          flowId: matchedAdFlow.flow.id,
          userId,
          triggerNodeId: matchedAdFlow.triggerNodeId,
        });

        if (startResult.success && startResult.session) {
          console.log(
            `[Flow Worker:Referral Matched] Started Flow "${matchedAdFlow.flow.name || matchedAdFlow.flow.id}" ` +
            `(Session ID: ${startResult.session.id}) in ${Date.now() - startTime}ms`
          );
          return {
            action: "flow_started",
            flowId: matchedAdFlow.flow.id,
            sessionId: startResult.session.id,
          };
        }
      }
    } catch (adFlowErr) {
      console.warn("[Flow Worker:Warning] Ad referral evaluation error:", adFlowErr);
    }
  }

  // =========================================================================
  // 2. Active Flow Session Continuation (Tier 1)
  // =========================================================================
  const activeSession = await getActiveFlowSession(userId, cleanPhone);

  if (activeSession) {
    console.log(
      `[Flow Worker:ActiveSession] Continuing Session "${activeSession.id}" in Flow "${activeSession.flowId}" ` +
      `(Current Node: ${activeSession.currentNodeId})`
    );

    const advanceResult = await advanceFlowOnInboundMessage({
      userId,
      customerPhoneNumber: cleanPhone,
      conversationId,
      contactId,
      text: contentText,
      interactiveReply,
    });

    console.log(
      `[Flow Worker:ActiveSession Outcome] Session "${activeSession.id}" -> Status: "${advanceResult.status}" ` +
      `in ${Date.now() - startTime}ms`
    );

    if (advanceResult.status === "advanced") {
      return {
        action: "flow_advanced",
        flowId: activeSession.flowId,
        sessionId: activeSession.id,
      };
    }

    if (advanceResult.status === "terminated") {
      return {
        action: "flow_terminated",
        sessionId: activeSession.id,
      };
    }

    if (advanceResult.status === "completed") {
      return {
        action: "flow_completed",
        sessionId: activeSession.id,
      };
    }

    // If input is unmatched in current flow: Check if it matches a NEW flow's Start Node
    if (advanceResult.status === "unmatched" && contentText) {
      console.log(`[Flow Worker:ActiveSession] Input unmatched in session "${activeSession.id}". Checking other Start Nodes...`);
      const matchedNewFlow = await findMatchingStartNodeFlow(userId, contentText);
      if (matchedNewFlow) {
        // Terminate prior session and launch new flow
        await updateFlowSessionState(activeSession.id, activeSession.currentNodeId, "terminated");
        const startResult = await startFlowForConversation({
          conversationId,
          flowId: matchedNewFlow.flow.id,
          userId,
          triggerNodeId: matchedNewFlow.triggerNodeId,
        });

        if (startResult.success && startResult.session) {
          console.log(
            `[Flow Worker:ActiveSession Switch] Terminated prior session and started Flow "${matchedNewFlow.flow.name || matchedNewFlow.flow.id}" ` +
            `(Session ID: ${startResult.session.id}) in ${Date.now() - startTime}ms`
          );
          return {
            action: "flow_started",
            flowId: matchedNewFlow.flow.id,
            sessionId: startResult.session.id,
          };
        }
      }
    }

    // Input did not continue the active flow and didn't trigger another flow -> return no_action
  } else {
    // =========================================================================
    // 3. Start Node Trigger Match (Tier 2 - No Active Session)
    // =========================================================================
    if (contentText && contentText.trim()) {
      const matchedFlow = await findMatchingStartNodeFlow(userId, contentText);
      if (matchedFlow) {
        const startResult = await startFlowForConversation({
          conversationId,
          flowId: matchedFlow.flow.id,
          userId,
          triggerNodeId: matchedFlow.triggerNodeId,
        });

        if (startResult.success && startResult.session) {
          console.log(
            `[Flow Worker:StartNode Matched] Started Flow "${matchedFlow.flow.name || matchedFlow.flow.id}" ` +
            `(Session ID: ${startResult.session.id}) for trigger "${contentText.substring(0, 30)}" in ${Date.now() - startTime}ms`
          );
          return {
            action: "flow_started",
            flowId: matchedFlow.flow.id,
            sessionId: startResult.session.id,
          };
        }
      }
    }
  }

  console.log(
    `[Flow Worker:NoAction] Inbound message did not trigger any flow action for Conv ID: ${conversationId} ` +
    `in ${Date.now() - startTime}ms`
  );
  return { action: "no_action", reason: "Message did not match any active flow" };
}

