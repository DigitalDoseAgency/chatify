import { eq, and, desc, sql, ilike } from "drizzle-orm";
import { db } from "../index";
import {
  flows,
  flowNodes,
  flowEdges,
  type Flow,
  type NewFlow,
  type FlowStatus,
  type FlowNode,
  type FlowEdge,
} from "../schema";
import {
  type FlowWithGraph,
  type FlowCanvasNode,
  type FlowCanvasEdge,
  type FlowFilterOptions,
  type FlowsListResponse,
  type FlowSummary,
  type StartNodeData,
  type FlowNodeType,
} from "@/lib/types/flows";

/**
 * Default initial start node configuration
 */
export function getDefaultStartNode(flowId?: string): FlowCanvasNode {
  const suffix = flowId
    ? `_${flowId.replace(/-/g, "").slice(0, 12)}`
    : `_${Date.now()}`;
  return {
    id: `node_start${suffix}`,
    type: "start",
    position: { x: 250, y: 120 },
    data: {
      triggers: ["hello", "hi", "start", "menu"],
    } as StartNodeData,
    deletable: false,
  };
}

/**
 * Fetch paginated flows with node counts and start triggers for user dashboard
 */
export async function getFlowsByUserId(
  userId: string,
  options?: FlowFilterOptions
): Promise<FlowsListResponse> {
  const page = Math.max(1, options?.page || 1);
  const limit = Math.max(1, Math.min(100, options?.limit || 9));
  const offset = (page - 1) * limit;
  const search = options?.search?.trim();
  const statusFilter = options?.status;

  // Build where conditions
  const conditions = [eq(flows.userId, userId)];

  if (search) {
    conditions.push(ilike(flows.name, `%${search}%`));
  }

  if (statusFilter && statusFilter !== "all") {
    conditions.push(eq(flows.status, statusFilter));
  }

  const whereClause = and(...conditions);

  // Get total count
  const [totalResult] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(flows)
    .where(whereClause);

  const total = totalResult?.count || 0;
  const totalPages = Math.ceil(total / limit) || 1;

  // Fetch flows
  const flowRows = await db
    .select()
    .from(flows)
    .where(whereClause)
    .orderBy(desc(flows.updatedAt), desc(flows.createdAt))
    .limit(limit)
    .offset(offset);

  if (flowRows.length === 0) {
    return {
      flows: [],
      total,
      page,
      limit,
      totalPages,
    };
  }

  // Fetch associated nodes to extract counts and start node triggers
  const flowIds = flowRows.map((f) => f.id);
  const nodes = await db
    .select()
    .from(flowNodes)
    .where(sql`${flowNodes.flowId} IN ${flowIds}`);

  const edges = await db
    .select()
    .from(flowEdges)
    .where(sql`${flowEdges.flowId} IN ${flowIds}`);

  // Map to summaries
  const flowSummaries: FlowSummary[] = flowRows.map((flow) => {
    const fNodes = nodes.filter((n) => n.flowId === flow.id);
    const fEdges = edges.filter((e) => e.flowId === flow.id);

    const startNode = fNodes.find((n) => n.nodeType === "start");
    let triggers: string[] = [];
    if (startNode?.content && typeof startNode.content === "object") {
      const content = startNode.content as Record<string, unknown>;
      if (Array.isArray(content.triggers)) {
        triggers = content.triggers.map(String);
      }
    }

    return {
      ...flow,
      nodeCount: fNodes.length,
      edgeCount: fEdges.length,
      triggers,
    };
  });

  return {
    flows: flowSummaries,
    total,
    page,
    limit,
    totalPages,
  };
}

/**
 * Fetch a single flow by ID and user ID
 */
export async function getFlowById(
  flowId: string,
  userId: string
): Promise<Flow | undefined> {
  const [flow] = await db
    .select()
    .from(flows)
    .where(and(eq(flows.id, flowId), eq(flows.userId, userId)))
    .limit(1);

  return flow;
}

/**
 * Fetch full flow with all visual nodes and edges
 */
export async function getFlowWithGraph(
  flowId: string,
  userId: string
): Promise<FlowWithGraph | null> {
  const flow = await getFlowById(flowId, userId);
  if (!flow) return null;

  const rawNodes = await db
    .select()
    .from(flowNodes)
    .where(eq(flowNodes.flowId, flowId));

  const rawEdges = await db
    .select()
    .from(flowEdges)
    .where(eq(flowEdges.flowId, flowId));

  // Convert raw DB nodes to ReactFlow nodes
  const nodes: FlowCanvasNode[] = rawNodes.map((n) => ({
    id: n.id,
    type: n.nodeType as FlowNodeType,
    position: { x: n.posX, y: n.posY },
    data: (n.content || {}) as any,
    deletable: n.nodeType !== "start",
  }));

  // If no start node exists for some reason, ensure default start node is present
  if (!nodes.some((n) => n.type === "start")) {
    nodes.unshift(getDefaultStartNode(flowId));
  }

  // Convert raw DB edges to ReactFlow edges
  const edges: FlowCanvasEdge[] = rawEdges.map((e) => ({
    id: e.id,
    source: e.sourceNodeId,
    target: e.targetNodeId,
    sourceHandle: e.sourceHandle || null,
    targetHandle: null,
    animated: true,
    data: {
      conditionType: e.conditionType || "default",
      conditionValue: e.conditionValue || "",
    },
  }));

  return {
    flow,
    nodes,
    edges,
  };
}

/**
 * Create a new flow with default initial start node
 */
export async function createFlow(
  userId: string,
  data: { name: string; description?: string; status?: FlowStatus },
  initialNodes?: FlowCanvasNode[],
  initialEdges?: FlowCanvasEdge[]
): Promise<Flow> {
  const [newFlow] = await db
    .insert(flows)
    .values({
      userId,
      name: data.name.trim(),
      description: data.description?.trim() || null,
      status: data.status || "active",
    })
    .returning();

  const nodesToInsert = initialNodes && initialNodes.length > 0
    ? initialNodes
    : [getDefaultStartNode(newFlow.id)];

  // Insert nodes
  if (nodesToInsert.length > 0) {
    await db.insert(flowNodes).values(
      nodesToInsert.map((n) => ({
        id: n.id,
        flowId: newFlow.id,
        nodeType: n.type,
        posX: n.position.x,
        posY: n.position.y,
        content: n.data as Record<string, unknown>,
      }))
    );
  }

  // Insert edges if provided
  if (initialEdges && initialEdges.length > 0) {
    await db.insert(flowEdges).values(
      initialEdges.map((e) => ({
        id: e.id,
        flowId: newFlow.id,
        sourceNodeId: e.source,
        targetNodeId: e.target,
        sourceHandle: e.sourceHandle || "default",
        conditionType: e.data?.conditionType || "default",
        conditionValue: e.data?.conditionValue || "",
      }))
    );
  }

  return newFlow;
}

/**
 * Transactionally save full flow graph (nodes, edges, metadata)
 */
export async function saveFlowGraph(
  flowId: string,
  userId: string,
  flowData: { name?: string; description?: string; status?: FlowStatus },
  nodes: FlowCanvasNode[],
  edges: FlowCanvasEdge[]
): Promise<FlowWithGraph | null> {
  const existingFlow = await getFlowById(flowId, userId);
  if (!existingFlow) return null;

  // Update flow table
  const [updatedFlow] = await db
    .update(flows)
    .set({
      ...(flowData.name ? { name: flowData.name.trim() } : {}),
      ...(flowData.description !== undefined
        ? { description: flowData.description ? flowData.description.trim() : null }
        : {}),
      ...(flowData.status ? { status: flowData.status } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(flows.id, flowId), eq(flows.userId, userId)))
    .returning();

  // Delete existing nodes & edges for clean graph replacement
  await db.delete(flowEdges).where(eq(flowEdges.flowId, flowId));
  await db.delete(flowNodes).where(eq(flowNodes.flowId, flowId));

  // Ensure at least 1 start node exists
  let graphNodes = [...nodes];
  if (!graphNodes.some((n) => n.type === "start")) {
    graphNodes.unshift(getDefaultStartNode(flowId));
  }

  // Insert new nodes
  if (graphNodes.length > 0) {
    await db.insert(flowNodes).values(
      graphNodes.map((n) => ({
        id: n.id,
        flowId,
        nodeType: n.type,
        posX: n.position.x,
        posY: n.position.y,
        content: (n.data || {}) as Record<string, unknown>,
      }))
    );
  }

  // Insert new edges
  if (edges.length > 0) {
    await db.insert(flowEdges).values(
      edges.map((e) => ({
        id: e.id,
        flowId,
        sourceNodeId: e.source,
        targetNodeId: e.target,
        sourceHandle: e.sourceHandle || "default",
        conditionType: e.data?.conditionType || "default",
        conditionValue: e.data?.conditionValue || "",
      }))
    );
  }

  return {
    flow: updatedFlow,
    nodes: graphNodes,
    edges,
  };
}

/**
 * Update basic flow details (name, description)
 */
export async function updateFlowDetails(
  flowId: string,
  userId: string,
  data: { name?: string; description?: string; status?: FlowStatus }
): Promise<Flow | undefined> {
  const [updated] = await db
    .update(flows)
    .set({
      ...(data.name ? { name: data.name.trim() } : {}),
      ...(data.description !== undefined
        ? { description: data.description ? data.description.trim() : null }
        : {}),
      ...(data.status ? { status: data.status } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(flows.id, flowId), eq(flows.userId, userId)))
    .returning();

  return updated;
}

/**
 * Toggle flow status (active / inactive)
 */
export async function updateFlowStatus(
  flowId: string,
  userId: string,
  status: FlowStatus
): Promise<Flow | undefined> {
  const [updated] = await db
    .update(flows)
    .set({
      status,
      updatedAt: new Date(),
    })
    .where(and(eq(flows.id, flowId), eq(flows.userId, userId)))
    .returning();

  return updated;
}

/**
 * Duplicate an existing flow with all its nodes and edges
 */
export async function duplicateFlow(
  flowId: string,
  userId: string
): Promise<Flow | null> {
  const existing = await getFlowWithGraph(flowId, userId);
  if (!existing) return null;

  // Create new flow
  const newName = `${existing.flow.name} (Copy)`;
  const [newFlow] = await db
    .insert(flows)
    .values({
      userId,
      name: newName.slice(0, 255),
      description: existing.flow.description,
      status: "active",
    })
    .returning();

  // Create ID mapping for cloned nodes
  const idMap = new Map<string, string>();
  const clonedNodes: FlowCanvasNode[] = existing.nodes.map((node, index) => {
    const newId =
      node.type === "start" ? `node_start_${Date.now()}` : `node_${Date.now()}_${index}`;
    idMap.set(node.id, newId);
    return {
      ...node,
      id: newId,
      position: { x: node.position.x + 30, y: node.position.y + 30 },
    };
  });

  // Clone edges with mapped IDs
  const clonedEdges: FlowCanvasEdge[] = existing.edges
    .filter((e) => idMap.has(e.source) && idMap.has(e.target))
    .map((e, index) => ({
      ...e,
      id: `edge_${Date.now()}_${index}`,
      source: idMap.get(e.source)!,
      target: idMap.get(e.target)!,
    }));

  // Insert cloned nodes
  if (clonedNodes.length > 0) {
    await db.insert(flowNodes).values(
      clonedNodes.map((n) => ({
        id: n.id,
        flowId: newFlow.id,
        nodeType: n.type,
        posX: n.position.x,
        posY: n.position.y,
        content: n.data as Record<string, unknown>,
      }))
    );
  }

  // Insert cloned edges
  if (clonedEdges.length > 0) {
    await db.insert(flowEdges).values(
      clonedEdges.map((e) => ({
        id: e.id,
        flowId: newFlow.id,
        sourceNodeId: e.source,
        targetNodeId: e.target,
        sourceHandle: e.sourceHandle || "default",
        conditionType: e.data?.conditionType || "default",
        conditionValue: e.data?.conditionValue || "",
      }))
    );
  }

  return newFlow;
}

/**
 * Delete a flow by ID and user ID
 */
export async function deleteFlow(
  flowId: string,
  userId: string
): Promise<boolean> {
  const deleted = await db
    .delete(flows)
    .where(and(eq(flows.id, flowId), eq(flows.userId, userId)))
    .returning();

  return deleted.length > 0;
}
