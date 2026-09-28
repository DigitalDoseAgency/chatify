"use server";

import { requireAuth, getEffectiveUserId } from "@/lib/auth";
import {
  getFlowsByUserId,
  getFlowById,
  getFlowWithGraph,
  createFlow,
  saveFlowGraph,
  updateFlowDetails,
  updateFlowStatus,
  duplicateFlow,
  deleteFlow,
  getMediasByUserId,
} from "@/lib/db/queries";
import { type FlowStatus, type Media } from "@/lib/db/schema";
import {
  type FlowFilterOptions,
  type FlowsListResponse,
  type FlowWithGraph,
  type FlowCanvasNode,
  type FlowCanvasEdge,
} from "@/lib/types/flows";
import { revalidatePath } from "next/cache";

/**
 * Fetch paginated flows for current user
 */
export async function getFlowsAction(
  options?: FlowFilterOptions
): Promise<{ success: boolean; data?: FlowsListResponse; error?: string }> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const data = await getFlowsByUserId(effectiveUserId, options);
    return { success: true, data };
  } catch (err) {
    console.error("[getFlowsAction error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load flows",
    };
  }
}

/**
 * Create a new flow
 */
export async function createFlowAction(data: {
  name: string;
  description?: string;
  template?: "blank" | "welcome" | "support" | "order";
}): Promise<{ success: boolean; flowId?: string; error?: string }> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    let initialNodes: FlowCanvasNode[] | undefined = undefined;
    let initialEdges: FlowCanvasEdge[] | undefined = undefined;

    // Optional starter templates
    const uid = Date.now().toString(36);
    if (data.template === "welcome") {
      const startId = `node_start_${uid}`;
      const welcomeId = `node_welcome_${uid}`;
      initialNodes = [
        {
          id: startId,
          type: "start",
          position: { x: 250, y: 100 },
          data: { triggers: ["hi", "hello", "start", "menu"] },
          deletable: false,
        },
        {
          id: welcomeId,
          type: "buttons",
          position: { x: 250, y: 280 },
          data: {
            bodyText: "👋 Welcome to our WhatsApp Support! How can we assist you today?",
            buttons: [
              { id: "btn_sales", title: "Sales Inquiry" },
              { id: "btn_support", title: "Customer Support" },
              { id: "btn_hours", title: "Business Hours" },
            ],
          },
        },
      ];
      initialEdges = [
        {
          id: `edge_start_welcome_${uid}`,
          source: startId,
          target: welcomeId,
          sourceHandle: "default",
          animated: true,
        },
      ];
    } else if (data.template === "support") {
      const startId = `node_start_${uid}`;
      const supportId = `node_support_${uid}`;
      initialNodes = [
        {
          id: startId,
          type: "start",
          position: { x: 250, y: 100 },
          data: { triggers: ["help", "support", "agent", "issue"] },
          deletable: false,
        },
        {
          id: supportId,
          type: "selection_list",
          position: { x: 250, y: 280 },
          data: {
            bodyText: "Please select a support category so we can route you efficiently:",
            buttonText: "View Options",
            title: "Support Menu",
            sections: [
              {
                title: "Common Inquiries",
                items: [
                  { id: "item_tech", title: "Technical Issue", description: "Report bug or service outage" },
                  { id: "item_order", title: "Order & Shipping", description: "Inquire about shipment progress" },
                ],
              },
              {
                title: "Billing & Payment",
                items: [
                  { id: "item_invoice", title: "Request Invoice", description: "Download tax receipt" },
                  { id: "item_refund", title: "Refund status", description: "Check status of pending refunds" },
                ],
              },
            ],
          },
        },
      ];
      initialEdges = [
        {
          id: `edge_start_support_${uid}`,
          source: startId,
          target: supportId,
          sourceHandle: "default",
          animated: true,
        },
      ];
    } else if (data.template === "order") {
      const startId = `node_start_${uid}`;
      const orderId = `node_order_${uid}`;
      initialNodes = [
        {
          id: startId,
          type: "start",
          position: { x: 250, y: 100 },
          data: { triggers: ["order", "status", "delivery", "track"] },
          deletable: false,
        },
        {
          id: orderId,
          type: "text_message",
          position: { x: 250, y: 300 },
          data: {
            bodyText:
              "📦 *Order Lookup*\n\nPlease reply with your 6-digit Order ID (e.g. *#123456*) to check the live tracking status.",
          },
        },
      ];
      initialEdges = [
        {
          id: `edge_start_order_${uid}`,
          source: startId,
          target: orderId,
          sourceHandle: "default",
          animated: true,
        },
      ];
    }

    const flow = await createFlow(
      effectiveUserId,
      {
        name: data.name,
        description: data.description,
        status: "active",
      },
      initialNodes,
      initialEdges
    );

    revalidatePath("/flows");
    revalidatePath("/agent/flows");
    return { success: true, flowId: flow.id };
  } catch (err) {
    console.error("[createFlowAction error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create flow",
    };
  }
}

/**
 * Load flow and complete graph for editor
 */
export async function getFlowGraphAction(
  flowId: string
): Promise<{ success: boolean; data?: FlowWithGraph; error?: string }> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const data = await getFlowWithGraph(flowId, effectiveUserId);
    if (!data) {
      return { success: false, error: "Flow not found or access denied" };
    }
    return { success: true, data };
  } catch (err) {
    console.error("[getFlowGraphAction error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load flow graph",
    };
  }
}

/**
 * Persist flow graph (nodes, edges, metadata)
 */
export async function saveFlowGraphAction(
  flowId: string,
  payload: {
    name?: string;
    description?: string;
    status?: FlowStatus;
    nodes: FlowCanvasNode[];
    edges: FlowCanvasEdge[];
  }
): Promise<{ success: boolean; data?: FlowWithGraph; error?: string }> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const result = await saveFlowGraph(
      flowId,
      effectiveUserId,
      {
        name: payload.name,
        description: payload.description,
        status: payload.status,
      },
      payload.nodes,
      payload.edges
    );

    if (!result) {
      return { success: false, error: "Failed to save flow: Flow not found" };
    }

    revalidatePath("/flows");
    revalidatePath(`/flows/${flowId}`);
    revalidatePath("/agent/flows");
    revalidatePath(`/agent/flows/${flowId}`);
    return { success: true, data: result };
  } catch (err) {
    console.error("[saveFlowGraphAction error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save flow graph",
    };
  }
}

/**
 * Update basic metadata of flow
 */
export async function updateFlowDetailsAction(
  flowId: string,
  data: { name?: string; description?: string; status?: FlowStatus }
): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const updated = await updateFlowDetails(flowId, effectiveUserId, data);
    if (!updated) {
      return { success: false, error: "Flow not found" };
    }
    revalidatePath("/flows");
    revalidatePath(`/flows/${flowId}`);
    revalidatePath("/agent/flows");
    revalidatePath(`/agent/flows/${flowId}`);
    return { success: true };
  } catch (err) {
    console.error("[updateFlowDetailsAction error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update flow",
    };
  }
}

/**
 * Toggle active / inactive status
 */
export async function toggleFlowStatusAction(
  flowId: string,
  newStatus: FlowStatus
): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const updated = await updateFlowStatus(flowId, effectiveUserId, newStatus);
    if (!updated) {
      return { success: false, error: "Flow not found" };
    }
    revalidatePath("/flows");
    revalidatePath("/agent/flows");
    return { success: true };
  } catch (err) {
    console.error("[toggleFlowStatusAction error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to toggle status",
    };
  }
}

/**
 * Duplicate a flow
 */
export async function duplicateFlowAction(
  flowId: string
): Promise<{ success: boolean; newFlowId?: string; error?: string }> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const cloned = await duplicateFlow(flowId, effectiveUserId);
    if (!cloned) {
      return { success: false, error: "Flow not found" };
    }
    revalidatePath("/flows");
    revalidatePath("/agent/flows");
    return { success: true, newFlowId: cloned.id };
  } catch (err) {
    console.error("[duplicateFlowAction error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to duplicate flow",
    };
  }
}

/**
 * Delete a flow
 */
export async function deleteFlowAction(
  flowId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const ok = await deleteFlow(flowId, effectiveUserId);
    if (!ok) {
      return { success: false, error: "Flow not found or already deleted" };
    }
    revalidatePath("/flows");
    revalidatePath("/agent/flows");
    return { success: true };
  } catch (err) {
    console.error("[deleteFlowAction error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete flow",
    };
  }
}

/**
 * Fetch user's uploaded medias for media picker dialog
 */
export async function getUserMediasAction(): Promise<{
  success: boolean;
  data?: Media[];
  error?: string;
}> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const mediaList = await getMediasByUserId(effectiveUserId);
    return { success: true, data: mediaList };
  } catch (err) {
    console.error("[getUserMediasAction error]:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load media files",
    };
  }
}
