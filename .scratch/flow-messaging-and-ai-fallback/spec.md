# Spec: Flow Messaging Triggering, Session Continuity, and AI Fallback

Status: implemented

## Problem Statement

Businesses using the WhatsApp SaaS Portal need automated responses to engage prospective and existing customers immediately when they reach out. While visual flows can be designed in the Flow Builder, inbound customer messages currently do not trigger these flows based on configured start node keywords. 

Furthermore, when customers reply to interactive messages or buttons during a flow, session continuation can be fragmented, and if a customer sends a freeform question or message that does not match any configured automated flow, the system leaves the customer with no response unless a human live agent happens to be active and available at that moment.

From the business tenant's perspective:
1. Inbound messages containing trigger keywords (such as "hi", "menu", "support", or custom promotion codes) must automatically initiate the corresponding published flow.
2. If a customer is already in an active flow session, their responses must smoothly continue that session step-by-step.
3. If an incoming message does not trigger any flow and is not part of an active flow step, the system should not leave the customer hanging; it should automatically forward the message to an AI assistant (OpenAI) to generate an intelligent, context-aware text response and send it back immediately via WhatsApp.

---

## Solution

Implement an automated inbound message routing engine that seamlessly coordinates Flow Start Node Triggers, Active Flow Session Progression, and AI (OpenAI) Fallback:

1. **Start Node Keyword Trigger Matching**:
   - When an inbound message is received via the Meta WhatsApp Cloud API webhook, inspect published flows for the business tenant.
   - Match the incoming text against the trigger keywords/phrases configured on the flow's Start Node (e.g. "hi", "hello", "menu", "pricing").
   - If a match is found, initialize a new active flow session and immediately dispatch the flow's first executable node message (text, interactive buttons, list menu, or media).

2. **Active Flow Session Continuity & Progression**:
   - If the customer already has an active flow session:
     - Check if the incoming reply (button click, list item selection, or text response) satisfies an outgoing edge from the session's current node.
     - If matched, advance the session to the target node, dispatch the associated WhatsApp message, and update the session state.
     - If the customer sends a universal cancellation keyword ("exit", "stop", "cancel", "quit", "agent"), cleanly terminate the session.
     - If the reply does not match the active node but matches another flow's start trigger keyword, terminate the previous session and switch to the new flow.

3. **Intelligent AI (OpenAI) Fallback**:
   - If an incoming message neither continues an active flow session nor triggers any flow's start node, route the message to the AI service.
   - Assemble recent conversation history to provide multi-turn context.
   - Generate a concise, WhatsApp-tailored reply using OpenAI Chat Completions.
   - Dispatch the AI response back to the customer via Meta WhatsApp Cloud API, store it in the message history, and broadcast real-time updates to connected agent dashboards via WebSockets.

---

## User Stories

### Flow Triggering & Initiation
1. As a customer, I want to send a keyword like "hello" or "menu" to the business WhatsApp number, so that the corresponding automated flow begins immediately without waiting for human intervention.
2. As a customer, I want trigger keyword matching to be case-insensitive and tolerant of leading/trailing whitespace and punctuation, so that typing "Hello!", "HELLO", or "hello" reliably starts the flow.
3. As a business tenant, I want to configure up to 4 trigger keywords on a flow's Start Node in the Flow Builder, so that diverse customer phrases can activate the same workflow.
4. As a business tenant, I want only active/published flows to be triggered by inbound messages, so that draft or deactivated flows do not execute unexpectedly.
5. As a business tenant, I want the system to enforce that only one flow session is active per customer at any time, so that contradictory automation flows do not run concurrently for the same user.
6. As a customer, I want the first message of a triggered flow (e.g., a welcome greeting with interactive buttons) to be dispatched within milliseconds of sending my trigger message.

### Session Continuity & Flow Interaction
7. As a customer currently inside an active flow session, I want tapping a quick reply button or selecting a list option to advance me to the next step of that flow.
8. As a customer inside an active flow session, I want sending a text reply matching a conditional branch to progress me to the appropriate next node.
9. As a customer inside an active flow session, I want to be able to type "exit", "stop", or "cancel" at any time, so that the automated flow stops and I can speak with an agent.
10. As a customer inside an active flow session, if I send a keyword corresponding to a different flow's start node (such as "menu"), I want the current flow to terminate and the new flow to start smoothly.
11. As a customer reaching the end of an automation flow (a node with no outgoing edges), I want the flow session to automatically mark itself as completed so subsequent messages are treated as new inquiries.
12. As a business tenant, I want flow session state and variable memory to be preserved across steps, so that user selections are tracked for analytics and follow-up.

### AI Fallback Messaging
13. As a customer sending an open-ended question that does not match any flow trigger (such as "What are your office hours?" or "Do you provide home delivery?"), I want to receive an immediate, helpful AI-generated answer rather than radio silence.
14. As a customer chatting with the AI assistant, I want the AI to remember the recent conversation context, so that follow-up questions ("And on weekends?") are answered accurately.
15. As a business tenant, I want the AI assistant to adopt a polite, concise, WhatsApp-friendly tone, so that messages are easy to read on mobile screens without overwhelming walls of text.
16. As a business tenant, I want AI-generated messages to be clearly labeled in the database and live chat dashboard, so that human agents can distinguish bot replies from human replies.
17. As a business tenant, I want the AI assistant to gracefully handle API errors or missing configuration without crashing the webhook or interrupting delivery receipts.
18. As a live agent viewing the conversation in real time, I want AI outbound messages to appear immediately in my chat window via WebSockets, so that I can monitor the conversation seamlessly.

---

## Implementation Decisions

### 1. Unified Inbound Message Orchestration Module
We introduce an orchestration pipeline that evaluates all incoming customer messages through a strict three-tier precedence hierarchy:

```
Inbound Customer Message
         │
         ▼
[ Tier 1: Active Flow Session Check ]
         │
         ├── Active session exists & user input matches outgoing edge ──► Advance Session & Send Next Node
         │
         ├── Active session exists & user input is Exit Keyword ─────────► Terminate Session
         │
         ▼ (No active session, or input does not advance session)
[ Tier 2: Flow Start Node Trigger Check ]
         │
         ├── Input matches active flow's Start Node trigger keywords ───► Create Session & Send First Node
         │
         ▼ (No flow triggered)
[ Tier 3: AI Assistant Fallback ]
         │
         └── Forward to OpenAI with conversation history ───────────────► Send AI Text Message to Customer
```

### 2. Start Node Trigger Matcher Service
- Encapsulated in a dedicated matching service.
- Retrieves published flows for the tenant.
- Inspects flow Start Nodes and extracts configured trigger keywords.
- Normalizes incoming text (case-folding, whitespace trimming, stripping edge punctuation).
- Evaluates exact equality and bounded keyword matches against configured triggers.
- Returns the matched flow record and start node ID if a match is found; otherwise returns null.

### 3. Flow Engine Session Advancer Enhancement
- Enhanced to return structured progression status:
  - `advanced`: The input matched a candidate edge; session updated to target node and outbound message dispatched.
  - `terminated`: The customer input was an exit command; session marked terminated.
  - `completed`: The session was already at a terminal node or completed execution.
  - `unmatched`: The customer input did not match any outgoing edge from the current node.
- When an active session returns `unmatched`, the orchestrator checks whether the message triggers a new flow Start Node before falling back to AI.

### 4. AI Chat Assistant Service
- Encapsulated in a dedicated AI responder module.
- Validates the presence of tenant WhatsApp credentials and the OpenAI API key.
- Retrieves the last N messages (e.g. 6 to 10) from the conversation thread to assemble contextual memory.
- Uses a system prompt instructing the model to act as a courteous, concise customer representative formatted for WhatsApp messaging.
- Calls the OpenAI Chat Completions API (`gpt-4o-mini` by default, or configurable via environment variable).
- Sends the resulting text back to the customer's phone number using the tenant's WhatsApp Cloud API credentials.
- Persists the outbound message in the database with status `sent` and metadata marking `aiGenerated: true`.
- Emits real-time WebSocket and Redis Pub/Sub events to synchronize open agent chats.

### 5. Webhook Integration
- Integrated into the existing Meta WhatsApp Cloud API webhook handler.
- Executed asynchronously after persisting the inbound customer message and updating the conversation.
- Structured with fail-safe error isolation to guarantee that Meta Cloud API receives an immediate HTTP 200 acknowledgment even if downstream automation encounters an error.

---

## Testing Decisions

### What Makes a Good Test
- Tests must verify external behavior and system boundaries: given an inbound message, does the correct WhatsApp message get dispatched, is the session created/progressed with the correct status, and does the database record the interaction?
- Tests must never assert against internal implementation details, private function state, or transient variable names.
- Tests must verify all three tiers of the precedence hierarchy:
  1. Start node keyword match triggers flow and sends first node.
  2. Inbound interactive reply or text during active session progresses session and sends next node.
  3. Exit command stops active session.
  4. Unmatched input without active flow triggers OpenAI and sends AI text.
  5. Unmatched input during active session checks start node before AI fallback.

### Testing Seam
- **Primary Seam**: The Inbound Message Orchestration Router.
  - Sits immediately below the HTTP request parser.
  - Receives the tenant ID, conversation record, customer phone number, and message text/metadata.
  - External dependencies (Meta WhatsApp Cloud API dispatch and OpenAI Chat Completions) are injected or mocked at their client boundary.
  - Allows full end-to-end verification of routing logic, database session transitions, and outbound message payload generation.

### Prior Art
- Existing test harness in `scripts/test-redis-pubsub.ts` using Bun runtime.
- Existing referral matching and flow engine unit patterns in `lib/flows/`.

---

## Out of Scope

1. **Complex NLP Intent Classification**: This spec implements keyword and phrase trigger matching on Start Nodes. Full NLU intent training engines (e.g., Dialogflow, Rasa) are out of scope.
2. **Audio/Voice Note Transcription for Flows**: Inbound voice notes are stored as audio media; transcribing voice notes to text for flow triggering or AI prompts is deferred to a future enhancement.
3. **Multi-tenant Custom OpenAI API Keys**: The AI service utilizes the server-configured OpenAI API key; per-tenant OpenAI key management in tenant settings is out of scope for this phase.
4. **Flow Canvas Visual Node Drag-and-Drop Edits**: The visual UI for Start Node trigger keywords is already implemented in `StartNode.tsx` and `NodeEditorSidebar.tsx`; modifying canvas layout primitives is out of scope.

---

## Further Notes

- Meta Cloud API requires webhook requests to receive an HTTP 200 response within 20 seconds (ideally under 1 second). All flow processing, external Meta dispatch calls, and OpenAI calls must execute non-blockingly or within asynchronous event promises so HTTP 200 is returned immediately.
- The 24-hour Customer Care Window is automatically refreshed whenever an inbound customer message is received, allowing both automated flow messages and AI fallback responses to be dispatched freely without requiring template approval.
