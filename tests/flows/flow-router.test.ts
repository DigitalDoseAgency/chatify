import { describe, it, expect, mock, spyOn } from "bun:test";
import {
  routeInboundCustomerMessage,
  type RouteInboundMessageParams,
} from "@/lib/flows/flow-router";
import * as flowEngine from "@/lib/flows/flow-engine";
import * as triggerMatcher from "@/lib/flows/trigger-matcher";
import * as queries from "@/lib/db/queries";

describe("Inbound Flow Router (routeInboundCustomerMessage)", () => {
  const baseParams: RouteInboundMessageParams = {
    userId: "user-123",
    conversationId: 42,
    customerPhoneNumber: "+15551234567",
    contentText: "Hello there",
  };

  it("returns no_action when phone number is invalid", async () => {
    const outcome = await routeInboundCustomerMessage({
      ...baseParams,
      customerPhoneNumber: "invalid-phone",
    });

    expect(outcome.action).toBe("no_action");
  });

  it("Tier 1: advances active flow session when candidate edge matches", async () => {
    // Mock getActiveFlowSession to return an active session
    const getSessionSpy = spyOn(queries, "getActiveFlowSession").mockResolvedValueOnce({
      id: "session-abc",
      flowId: "flow-xyz",
      userId: "user-123",
      customerPhoneNumber: "15551234567",
      currentNodeId: "node_1",
      status: "active",
      sessionData: {},
      createdAt: new Date(),
      lastInteractionAt: new Date(),
    });

    const advanceSpy = spyOn(flowEngine, "advanceFlowOnInboundMessage").mockResolvedValueOnce({
      status: "advanced",
      session: {
        id: "session-abc",
        flowId: "flow-xyz",
        userId: "user-123",
        customerPhoneNumber: "15551234567",
        currentNodeId: "node_2",
        status: "active",
        sessionData: {},
        createdAt: new Date(),
        lastInteractionAt: new Date(),
      },
    });

    const outcome = await routeInboundCustomerMessage(baseParams);

    expect(outcome.action).toBe("flow_advanced");
    if (outcome.action === "flow_advanced") {
      expect(outcome.sessionId).toBe("session-abc");
      expect(outcome.flowId).toBe("flow-xyz");
    }

    getSessionSpy.mockRestore();
    advanceSpy.mockRestore();
  });

  it("Tier 1: terminates active flow session when user sends exit command", async () => {
    const getSessionSpy = spyOn(queries, "getActiveFlowSession").mockResolvedValueOnce({
      id: "session-abc",
      flowId: "flow-xyz",
      userId: "user-123",
      customerPhoneNumber: "15551234567",
      currentNodeId: "node_1",
      status: "active",
      sessionData: {},
      createdAt: new Date(),
      lastInteractionAt: new Date(),
    });

    const advanceSpy = spyOn(flowEngine, "advanceFlowOnInboundMessage").mockResolvedValueOnce({
      status: "terminated",
      session: {
        id: "session-abc",
        flowId: "flow-xyz",
        userId: "user-123",
        customerPhoneNumber: "15551234567",
        currentNodeId: "node_1",
        status: "terminated",
        sessionData: {},
        createdAt: new Date(),
        lastInteractionAt: new Date(),
      },
    });

    const outcome = await routeInboundCustomerMessage({
      ...baseParams,
      contentText: "stop",
    });

    expect(outcome.action).toBe("flow_terminated");
    if (outcome.action === "flow_terminated") {
      expect(outcome.sessionId).toBe("session-abc");
    }

    getSessionSpy.mockRestore();
    advanceSpy.mockRestore();
  });

  it("Tier 2: starts a new flow when no active session exists and message matches start trigger", async () => {
    const getSessionSpy = spyOn(queries, "getActiveFlowSession").mockResolvedValueOnce(undefined);

    const triggerSpy = spyOn(triggerMatcher, "findMatchingStartNodeFlow").mockResolvedValueOnce({
      flow: {
        id: "flow-welcome",
        userId: "user-123",
        name: "Welcome Flow",
        description: null,
        status: "active",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      triggerNodeId: "node_start_1",
    });

    const startFlowSpy = spyOn(flowEngine, "startFlowForConversation").mockResolvedValueOnce({
      success: true,
      session: {
        id: "new-session-789",
        flowId: "flow-welcome",
        userId: "user-123",
        customerPhoneNumber: "15551234567",
        currentNodeId: "node_msg_1",
        status: "active",
        sessionData: {},
        createdAt: new Date(),
        lastInteractionAt: new Date(),
      },
    });

    const outcome = await routeInboundCustomerMessage({
      ...baseParams,
      contentText: "menu",
    });

    expect(outcome.action).toBe("flow_started");
    if (outcome.action === "flow_started") {
      expect(outcome.flowId).toBe("flow-welcome");
      expect(outcome.sessionId).toBe("new-session-789");
    }

    getSessionSpy.mockRestore();
    triggerSpy.mockRestore();
    startFlowSpy.mockRestore();
  });

  it("returns no_action when message does not match any active flow or start trigger", async () => {
    const getSessionSpy = spyOn(queries, "getActiveFlowSession").mockResolvedValueOnce(undefined);
    const triggerSpy = spyOn(triggerMatcher, "findMatchingStartNodeFlow").mockResolvedValueOnce(null);

    const outcome = await routeInboundCustomerMessage({
      ...baseParams,
      contentText: "What are your business hours?",
    });

    expect(outcome.action).toBe("no_action");

    getSessionSpy.mockRestore();
    triggerSpy.mockRestore();
  });
});

