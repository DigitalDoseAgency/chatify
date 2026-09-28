import {
  getConversationById,
  getBusinessCredentialsByUserId,
  createMessage,
  updateConversationLastMessage,
  getFlowWithGraph,
  getActiveFlowSession,
  createFlowSession,
  updateFlowSessionState,
  terminateActiveSessionsForCustomer,
} from "@/lib/db/queries";
import {
  sendWhatsAppTextMessage,
  sendWhatsAppMediaMessage,
  sendWhatsAppInteractiveMessage,
  type MetaSendResult,
} from "@/lib/meta/whatsapp-messaging";
import { emitNewMessage, emitConversationUpdated } from "@/lib/socket/server";
import {
  type FlowCanvasNode,
  type FlowCanvasEdge,
  type TextMessageNodeData,
  type ButtonsNodeData,
  type SelectionListNodeData,
  type ImageNodeData,
  type VideoNodeData,
  type DocumentNodeData,
} from "@/lib/types/flows";
import { interpolateReferralVariables } from "./referral-matcher";
import { type FlowSession, type Message } from "@/lib/db/schema";

export interface StartFlowParams {
  conversationId: number;
  flowId: string;
  userId: string;
  triggerNodeId?: string;
}

export interface AdvanceFlowParams {
  userId: string;
  customerPhoneNumber: string;
  conversationId: number;
  contactId?: string | null;
  text?: string;
  interactiveReply?: Record<string, unknown> | {
    type?: string;
    id?: string;
    title?: string;
    description?: string;
    text?: string;
  };
}

/**
 * Execute an individual node in the flow and dispatch the corresponding WhatsApp message
 */
async function executeFlowNode(params: {
  node: FlowCanvasNode;
  userId: string;
  customerPhone: string;
  phoneNumberId: string;
  accessToken: string;
  conversationId: number;
  contactId?: string | null;
  flowSessionId: string;
}): Promise<{ message: Message; success: boolean; error?: string }> {
  const {
    node,
    userId,
    customerPhone,
    phoneNumberId,
    accessToken,
    conversationId,
    contactId,
    flowSessionId,
  } = params;

  // Retrieve conversation to interpolate referral variables (e.g. {{ad_headline}}, {{ad_id}})
  const convRecord = await getConversationById(conversationId, userId);
  const referralContext = convRecord
    ? {
        sourceId: convRecord.referralSourceId,
        headline: convRecord.referralHeadline,
        body: convRecord.referralBody,
      }
    : null;

  let metaResult: MetaSendResult = { success: false };
  let messageType = "text";
  let content = "";
  let mediaUrl: string | undefined = undefined;
  let mediaMimeType: string | undefined = undefined;
  let metadataPayload: Record<string, unknown> = {
    flowSessionId,
    flowNodeId: node.id,
    flowNodeType: node.type,
    referralSourceId: convRecord?.referralSourceId || null,
  };

  switch (node.type) {
    case "text_message": {
      const data = node.data as TextMessageNodeData;
      messageType = "text";
      const rawText = (data.bodyText || "").trim();
      content = interpolateReferralVariables(rawText, referralContext);
      if (!content) content = "Hello!";
      metaResult = await sendWhatsAppTextMessage({
        phoneNumberId,
        accessToken,
        to: customerPhone,
        text: content,
      });
      break;
    }

    case "buttons": {
      const data = node.data as ButtonsNodeData;
      messageType = "interactive";
      const rawBody = (data.bodyText || "Please choose an option:").trim();
      content = interpolateReferralVariables(rawBody, referralContext);
      const buttons = (data.buttons || []).slice(0, 3).map((btn, index) => ({
        type: "reply" as const,
        reply: {
          id: btn.id || `btn_${index + 1}`,
          title: (btn.label || `Option ${index + 1}`).slice(0, 20),
        },
      }));

      const interactive = {
        type: "button",
        header: data.headerText ? { type: "text", text: interpolateReferralVariables(data.headerText, referralContext) } : undefined,
        body: { text: content },
        footer: data.footerText ? { text: data.footerText } : undefined,
        action: { buttons },
      };

      metadataPayload.interactive = interactive;
      metadataPayload.buttons = data.buttons;

      metaResult = await sendWhatsAppInteractiveMessage({
        phoneNumberId,
        accessToken,
        to: customerPhone,
        interactive,
      });
      break;
    }

    case "selection_list": {
      const data = node.data as SelectionListNodeData;
      messageType = "interactive";
      content = (data.bodyText || "Please make a selection:").trim();

      const sections = (data.sections || []).map((sec, sIndex) => ({
        title: (sec.title || `Section ${sIndex + 1}`).slice(0, 24),
        rows: (sec.items || []).map((item, rIndex) => ({
          id: item.id || `item_${sIndex}_${rIndex}`,
          title: (item.title || `Item ${rIndex + 1}`).slice(0, 24),
          description: item.description ? item.description.slice(0, 72) : undefined,
        })),
      }));

      const interactive = {
        type: "list",
        header: data.headerText ? { type: "text", text: data.headerText } : undefined,
        body: { text: content },
        footer: data.footerText ? { text: data.footerText } : undefined,
        action: {
          button: (data.buttonText || "Choose Option").slice(0, 20),
          sections,
        },
      };

      metadataPayload.interactive = interactive;
      metadataPayload.sections = data.sections;

      metaResult = await sendWhatsAppInteractiveMessage({
        phoneNumberId,
        accessToken,
        to: customerPhone,
        interactive,
      });
      break;
    }

    case "image": {
      const data = node.data as ImageNodeData;
      messageType = "image";
      content = data.caption?.trim() || "[Photo]";
      mediaUrl = data.mediaUrl;
      mediaMimeType = "image/jpeg";

      if (mediaUrl) {
        metaResult = await sendWhatsAppMediaMessage({
          phoneNumberId,
          accessToken,
          to: customerPhone,
          type: "image",
          mediaUrl,
          caption: data.caption?.trim(),
        });
      } else {
        content = "Image attachment missing";
        metaResult = await sendWhatsAppTextMessage({
          phoneNumberId,
          accessToken,
          to: customerPhone,
          text: content,
        });
      }
      break;
    }

    case "video": {
      const data = node.data as VideoNodeData;
      messageType = "video";
      content = data.caption?.trim() || "[Video]";
      mediaUrl = data.mediaUrl;
      mediaMimeType = "video/mp4";

      if (mediaUrl) {
        metaResult = await sendWhatsAppMediaMessage({
          phoneNumberId,
          accessToken,
          to: customerPhone,
          type: "video",
          mediaUrl,
          caption: data.caption?.trim(),
        });
      } else {
        content = "Video attachment missing";
        metaResult = await sendWhatsAppTextMessage({
          phoneNumberId,
          accessToken,
          to: customerPhone,
          text: content,
        });
      }
      break;
    }

    case "document": {
      const data = node.data as DocumentNodeData;
      messageType = "document";
      content = data.documentName || data.caption || "[Document]";
      mediaUrl = data.mediaUrl;
      mediaMimeType = "application/pdf";

      if (mediaUrl) {
        metaResult = await sendWhatsAppMediaMessage({
          phoneNumberId,
          accessToken,
          to: customerPhone,
          type: "document",
          mediaUrl,
          filename: data.documentName,
          caption: data.caption?.trim(),
        });
      } else {
        content = "Document attachment missing";
        metaResult = await sendWhatsAppTextMessage({
          phoneNumberId,
          accessToken,
          to: customerPhone,
          text: content,
        });
      }
      break;
    }

    default: {
      messageType = "text";
      content = "Automated assistant reply";
      metaResult = await sendWhatsAppTextMessage({
        phoneNumberId,
        accessToken,
        to: customerPhone,
        text: content,
      });
      break;
    }
  }

  const messageStatus = metaResult.success ? "sent" : "failed";

  const savedMessage = await createMessage({
    conversationId,
    contactId: contactId || null,
    businessId: userId,
    direction: "outbound",
    messageType,
    content,
    mediaUrl: mediaUrl || null,
    mediaMimeType: mediaMimeType || null,
    metaMessageId: metaResult.metaMessageId || null,
    status: messageStatus,
    flowSessionId,
    errorCode: metaResult.errorCode ? String(metaResult.errorCode) : null,
    errorMessage: metaResult.error || null,
    metadata: metadataPayload,
  });

  await updateConversationLastMessage(
    conversationId,
    content,
    false,
    messageType,
    metaResult.metaMessageId
  );

  emitNewMessage(userId, conversationId, savedMessage);

  return {
    message: savedMessage,
    success: metaResult.success,
    error: metaResult.error,
  };
}

/**
 * Start a flow for a conversation:
 * - Enforces single active session per customer
 * - Finds initial executable node
 * - Executes node via Meta Cloud API
 * - Creates flowSession record
 */
export async function startFlowForConversation(
  params: StartFlowParams
): Promise<{ success: boolean; session?: FlowSession; message?: Message; error?: string }> {
  const { conversationId, flowId, userId } = params;

  // 1. Authorize conversation
  const conversation = await getConversationById(conversationId, userId);
  if (!conversation) {
    return { success: false, error: "Conversation not found or unauthorized" };
  }

  const cleanPhone = conversation.customerPhoneNumber.replace(/\D/g, "");
  if (!cleanPhone) {
    return { success: false, error: "Invalid customer phone number" };
  }

  // 2. Fetch business credentials
  const credential = await getBusinessCredentialsByUserId(userId);
  if (!credential || !credential.phoneNumberId || !credential.accessToken) {
    return {
      success: false,
      error: "WhatsApp Business credentials not configured for this account.",
    };
  }

  // 3. Fetch flow graph
  const flowGraph = await getFlowWithGraph(flowId, userId);
  if (!flowGraph || !flowGraph.flow) {
    return { success: false, error: "Flow not found or unauthorized" };
  }

  if (flowGraph.nodes.length === 0) {
    return { success: false, error: "Flow has no configured steps/nodes." };
  }

  // 4. Find the trigger node (start or ad_referral) and traverse the first edge
  const triggerNode = params.triggerNodeId
    ? flowGraph.nodes.find((n) => n.id === params.triggerNodeId)
    : flowGraph.nodes.find((n) => n.type === "start" || n.type === "ad_referral");
  let firstExecutableNode: FlowCanvasNode | undefined = undefined;

  if (triggerNode) {
    const firstEdge = flowGraph.edges.find((e) => e.source === triggerNode.id);
    if (firstEdge) {
      firstExecutableNode = flowGraph.nodes.find((n) => n.id === firstEdge.target);
    }
  }

  // If no trigger node or edge, fallback to first non-trigger node
  if (!firstExecutableNode) {
    firstExecutableNode =
      flowGraph.nodes.find((n) => n.type !== "start" && n.type !== "ad_referral") ||
      flowGraph.nodes[0];
  }

  if (!firstExecutableNode) {
    return { success: false, error: "Flow does not contain an executable message node." };
  }

  // 5. Terminate any existing active sessions for this customer (rule: only 1 active session)
  await terminateActiveSessionsForCustomer(userId, cleanPhone);

  // 6. Create new active flow session
  const newSession = await createFlowSession({
    userId,
    customerPhoneNumber: cleanPhone,
    flowId,
    currentNodeId: firstExecutableNode.id,
    status: "active",
    sessionData: {
      startedAt: new Date().toISOString(),
      conversationId,
      flowName: flowGraph.flow.name,
    },
  });

  // 7. Execute the first node
  const execResult = await executeFlowNode({
    node: firstExecutableNode,
    userId,
    customerPhone: cleanPhone,
    phoneNumberId: credential.phoneNumberId,
    accessToken: credential.accessToken,
    conversationId,
    contactId: null,
    flowSessionId: newSession.id,
  });

  // 8. Check if the first node is also the terminal node (no outgoing edges)
  const hasOutgoing = flowGraph.edges.some((e) => e.source === firstExecutableNode.id);
  if (!hasOutgoing) {
    await updateFlowSessionState(newSession.id, firstExecutableNode.id, "completed");
    newSession.status = "completed";
  }

  // Emit conversation update
  emitConversationUpdated(userId, {
    ...conversation,
    message: execResult.message.content || "[Flow Started]",
    lastMessageAt: new Date(),
  });

  return {
    success: true,
    session: newSession,
    message: execResult.message,
    error: execResult.error,
  };
}

/**
 * Handle incoming customer reply to advance active flow session
 * Called by the WhatsApp Webhook handler
 */
/**
 * Checks whether an incoming text command is a universal flow exit command
 */
export function isExitCommand(text?: string): boolean {
  if (!text) return false;
  const clean = text.trim().toLowerCase();
  return ["exit", "stop", "cancel", "quit", "agent"].includes(clean);
}

/**
 * Matches an outgoing candidate edge based on customer input (button reply, list item, or text)
 */
export function matchFlowCandidateEdge(
  candidateEdges: FlowCanvasEdge[],
  text?: string,
  interactiveReply?: Record<string, unknown> | {
    type?: string;
    id?: string;
    title?: string;
    description?: string;
    text?: string;
  }
): FlowCanvasEdge | undefined {
  const cleanInput = (text || "").trim().toLowerCase();
  const replyObj = interactiveReply as Record<string, unknown> | undefined;
  const replyId = replyObj?.id ? String(replyObj.id) : undefined;
  const replyTitle = replyObj?.title ? String(replyObj.title).toLowerCase() : undefined;

  let matchedEdge = candidateEdges.find((e) => {
    const edgeData = e.data as Record<string, unknown> | undefined;
    const condVal = edgeData?.conditionValue ? String(edgeData.conditionValue).trim().toLowerCase() : undefined;

    // A. Match by interactive reply button / list item ID
    if (replyId) {
      if (e.sourceHandle === replyId) return true;
      if (condVal && condVal === replyId.toLowerCase()) return true;
      if (replyTitle && condVal === replyTitle) {
        return true;
      }
    }

    // B. Match by text trigger
    if (cleanInput && condVal) {
      if (condVal === cleanInput) return true;
    }

    return false;
  });

  // Fallback: If only 1 edge exists and has default / empty condition, follow it
  if (!matchedEdge) {
    matchedEdge = candidateEdges.find(
      (e) => !e.data?.conditionValue || e.data?.conditionType === "default"
    );
  }

  return matchedEdge;
}

export type FlowProgressionStatus =
  | "advanced"
  | "terminated"
  | "completed"
  | "unmatched"
  | "no_active_session"
  | "error";

export interface FlowProgressionResult {
  status: FlowProgressionStatus;
  session?: FlowSession;
  message?: Message;
  error?: string;
}

/**
 * Handle incoming customer reply to advance active flow session
 * Called by the WhatsApp Webhook handler or Flow Router
 */
export async function advanceFlowOnInboundMessage(
  params: AdvanceFlowParams
): Promise<FlowProgressionResult> {
  const {
    userId,
    customerPhoneNumber,
    conversationId,
    contactId,
    text,
    interactiveReply,
  } = params;

  const cleanPhone = customerPhoneNumber.replace(/\D/g, "");
  if (!cleanPhone) return { status: "no_active_session" };

  // 1. Look for active session
  const activeSession = await getActiveFlowSession(userId, cleanPhone);
  if (!activeSession) return { status: "no_active_session" };

  // 2. Check for universal exit commands
  const cleanInput = (text || "").trim().toLowerCase();
  if (isExitCommand(cleanInput)) {
    await updateFlowSessionState(activeSession.id, activeSession.currentNodeId, "terminated");
    return { status: "terminated", session: activeSession };
  }

  // 3. Load flow graph
  const flowGraph = await getFlowWithGraph(activeSession.flowId, userId);
  if (!flowGraph) {
    await updateFlowSessionState(activeSession.id, activeSession.currentNodeId, "timed_out");
    return { status: "completed", session: activeSession };
  }

  // 4. Find candidate outgoing edges from currentNodeId
  const candidateEdges = flowGraph.edges.filter(
    (e) => e.source === activeSession.currentNodeId
  );

  if (candidateEdges.length === 0) {
    await updateFlowSessionState(activeSession.id, activeSession.currentNodeId, "completed");
    return { status: "completed", session: activeSession };
  }

  // 5. Match candidate edge based on input
  const matchedEdge = matchFlowCandidateEdge(candidateEdges, cleanInput, interactiveReply);

  if (!matchedEdge) {
    return { status: "unmatched", session: activeSession };
  }

  // 6. Resolve next node
  const nextNode = flowGraph.nodes.find((n) => n.id === matchedEdge.target);
  if (!nextNode) {
    console.warn(`[Flow Engine]: Target node ${matchedEdge.target} not found in graph.`);
    await updateFlowSessionState(activeSession.id, activeSession.currentNodeId, "completed");
    return { status: "completed", session: activeSession };
  }

  // 7. Fetch business credentials to dispatch next node
  const credential = await getBusinessCredentialsByUserId(userId);
  if (!credential || !credential.phoneNumberId || !credential.accessToken) {
    console.error("[Flow Engine Error]: Missing business credentials to dispatch next node.");
    return { status: "error", session: activeSession, error: "Missing business credentials" };
  }

  // 8. Update session with next node ID
  const updatedSession = await updateFlowSessionState(activeSession.id, nextNode.id, "active", {
    lastInput: cleanInput || interactiveReply,
    lastTransitionAt: new Date().toISOString(),
  });

  // 9. Execute next node
  const execResult = await executeFlowNode({
    node: nextNode,
    userId,
    customerPhone: cleanPhone,
    phoneNumberId: credential.phoneNumberId,
    accessToken: credential.accessToken,
    conversationId,
    contactId,
    flowSessionId: activeSession.id,
  });

  // 10. If next node has no outgoing edges, mark session completed
  const hasFurtherOutgoing = flowGraph.edges.some((e) => e.source === nextNode.id);
  if (!hasFurtherOutgoing) {
    await updateFlowSessionState(activeSession.id, nextNode.id, "completed");
  }

  return {
    status: "advanced",
    session: updatedSession || activeSession,
    message: execResult.message,
    error: execResult.error,
  };
}

