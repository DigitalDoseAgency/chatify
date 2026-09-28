# 04: Unified Inbound Orchestration and E2E Testing

**What to build:**
Unify the three tiers (Active Flow Session Progression, Start Node Keyword Triggering, and OpenAI Fallback) into a single, resilient orchestration pipeline connected to the incoming Meta WhatsApp Cloud API webhook handler. Ensure that webhook requests acknowledge Meta with HTTP 200 within milliseconds while the orchestration executes asynchronously in the background. Deliver an end-to-end integration test suite verifying the complete precedence tree: active session advancement, start trigger activation, session exit, flow switching, and AI fallback response.

**Blocked by:** 01: Start Node Trigger Matching and Flow Initiation, 02: Active Flow Session Progression and Exit Handling, 03: OpenAI Conversational Fallback Service

**Status:** resolved

- [x] Unified inbound router `routeInboundCustomerMessage` evaluates messages through Tier 1 (Active Session), Tier 2 (Start Trigger), and Tier 3 (AI Fallback).
- [x] Webhook handler `/api/whatsapp/webhook` delegates to the unified router asynchronously after inbound message storage.
- [x] Fail-safe error boundary prevents downstream automation errors from delaying or failing the HTTP 200 webhook response to Meta.
- [x] End-to-end integration tests verify:
  - Trigger keyword starts flow and sends first node message.
  - Active session continues through interactive buttons, list selections, and text.
  - Exit command stops active session.
  - Unmatched message with no active flow routes to OpenAI and dispatches AI reply.
  - Unmatched message during active session checks start triggers before AI fallback.
