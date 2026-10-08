import { db } from "@/lib/db";
import { type Message } from "@/lib/db/schema";
import {
  getBusinessCredentialsByUserId,
  getConversationById,
  getMessagesByConversationId,
  createMessage,
  updateConversationLastMessage,
} from "@/lib/db/queries";
import { getAiConfig, DEFAULT_AI_SYSTEM_PROMPT } from "./config";
import {
  generateAiChatCompletion,
  type AiChatMessage,
} from "./client";
import { sendWhatsAppTextMessage } from "@/lib/meta/whatsapp-messaging";
import { cleanPhoneNumber } from "@/lib/meta/constants";
import { emitNewMessage, emitConversationUpdated } from "@/lib/socket/server";
import { publishRealtimeEvent } from "@/lib/socket/redis-pubsub";

export { DEFAULT_AI_SYSTEM_PROMPT, type AiChatMessage };

export interface GenerateAiReplyParams {
  userId: string;
  conversationId: number;
  customerPhoneNumber: string;
  contactId?: string | null;
  incomingText: string;
  customSystemPrompt?: string;
}

export interface AiReplyResult {
  success: boolean;
  replyText?: string;
  messageId?: string;
  error?: string;
}

/**
 * Formats recent conversation history and system instructions into an array of AI chat messages.
 */
export function formatConversationHistoryForAi(
  history: Message[],
  incomingText: string,
  customSystemPrompt?: string
): AiChatMessage[] {
  const config = getAiConfig();
  const systemPrompt = customSystemPrompt || config.systemPrompt || DEFAULT_AI_SYSTEM_PROMPT;
  const chatMessages: AiChatMessage[] = [{ role: "system", content: systemPrompt }];

  for (const msg of history) {
    const rawContent = (msg.content || "").trim();
    if (!rawContent) continue;

    if (msg.direction === "inbound") {
      chatMessages.push({ role: "user", content: rawContent });
    } else if (msg.direction === "outbound") {
      chatMessages.push({ role: "assistant", content: rawContent });
    }
  }

  // Ensure current incoming message is the final user turn
  chatMessages.push({ role: "user", content: incomingText.trim() });

  return chatMessages;
}

/**
 * Generates an intelligent AI response using the configured AI provider (OpenRouter or OpenAI)
 * and dispatches it back to the customer via Meta WhatsApp Cloud API.
 */
export async function generateAndSendAiReply(
  params: GenerateAiReplyParams
): Promise<AiReplyResult> {
  const {
    userId,
    conversationId,
    customerPhoneNumber,
    contactId,
    incomingText,
    customSystemPrompt,
  } = params;

  if (!incomingText || !incomingText.trim()) {
    return { success: false, error: "Incoming text is empty" };
  }

  const cleanPhone = cleanPhoneNumber(customerPhoneNumber);
  if (!cleanPhone) {
    return { success: false, error: "Invalid customer phone number" };
  }

  // 1. Fetch business credentials for outbound WhatsApp dispatch
  const credential = await getBusinessCredentialsByUserId(userId);
  if (!credential || !credential.phoneNumberId || !credential.accessToken) {
    console.warn(
      "[AI Assistant]: WhatsApp credentials not configured for user",
      userId
    );
    return {
      success: false,
      error: "WhatsApp credentials not configured for this account.",
    };
  }

  // 2. Check active AI Provider and API key configuration
  const aiConfig = getAiConfig();
  if (!aiConfig.apiKey || !aiConfig.apiKey.trim()) {
    const providerName = aiConfig.provider.toUpperCase();
    console.warn(
      `[AI Assistant]: ${providerName} API key is not configured in environment variables.`
    );
    return {
      success: false,
      error: `${providerName} API key is not configured on the server.`,
    };
  }

  try {
    // 3. Retrieve recent conversation history for multi-turn context (last 8 messages)
    const recentHistory = await getMessagesByConversationId(
      conversationId,
      userId,
      {
        limit: 8,
      }
    );

    // 4. Assemble chat messages for the AI model
    const chatMessages = formatConversationHistoryForAi(
      recentHistory,
      incomingText,
      customSystemPrompt
    );

    // 5. Call the unified AI client (OpenRouter or OpenAI depending on configuration)
    const completion = await generateAiChatCompletion({
      messages: chatMessages,
      model: aiConfig.model,
      maxTokens: aiConfig.maxTokens,
      temperature: aiConfig.temperature,
    });

    const replyContent = completion.content?.trim();
    if (!replyContent) {
      console.warn(`[AI Assistant]: ${aiConfig.provider} returned an empty response.`);
      return { success: false, error: `${aiConfig.provider} returned an empty response` };
    }

    // 6. Dispatch outbound text message via Meta WhatsApp Cloud API
    const metaResult = await sendWhatsAppTextMessage({
      phoneNumberId: credential.phoneNumberId,
      accessToken: credential.accessToken,
      to: cleanPhone,
      text: replyContent,
    });

    const messageStatus = metaResult.success ? "sent" : "failed";

    // 7. Persist outbound AI message in database
    const savedMessage = await createMessage({
      conversationId,
      contactId: contactId || null,
      businessId: userId,
      direction: "outbound",
      messageType: "text",
      content: replyContent,
      metaMessageId: metaResult.metaMessageId || null,
      status: messageStatus,
      errorCode: metaResult.errorCode ? String(metaResult.errorCode) : null,
      errorMessage: metaResult.error || null,
      metadata: {
        aiGenerated: true,
        provider: completion.provider,
        model: completion.model,
        promptTokens: completion.usage?.promptTokens,
        completionTokens: completion.usage?.completionTokens,
        totalTokens: completion.usage?.totalTokens,
      },
    });

    // 8. Update conversation last message snippet
    const updatedConversation = await updateConversationLastMessage(
      conversationId,
      replyContent,
      false,
      "text",
      metaResult.metaMessageId
    );

    // 9. Emit real-time WebSocket and Redis Pub/Sub events
    emitNewMessage(userId, conversationId, savedMessage);

    if (updatedConversation) {
      emitConversationUpdated(userId, updatedConversation);
    }

    publishRealtimeEvent("message:new", userId, {
      conversationId,
      messageId: savedMessage.id,
      content: replyContent,
      direction: "outbound",
      aiGenerated: true,
      provider: completion.provider,
      model: completion.model,
    }).catch(() => {});

    return {
      success: metaResult.success,
      replyText: replyContent,
      messageId: savedMessage.id,
      error: metaResult.error,
    };
  } catch (err: any) {
    console.error("[AI Assistant Error]: Failed to generate or send AI response:", err);
    return {
      success: false,
      error: err?.message || "Internal error generating AI response",
    };
  }
}
