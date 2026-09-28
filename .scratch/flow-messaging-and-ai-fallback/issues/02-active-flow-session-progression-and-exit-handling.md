# 02: Active Flow Session Progression and Exit Handling

**What to build:**
Enable customers with an active flow session to navigate through subsequent steps of the flow as they interact. When a customer sends a reply (quick reply button tap, list selection, or matching text response), the engine evaluates outgoing edges from the session's current node, updates the session's `current_node_id`, and dispatches the next node's WhatsApp message. If the customer sends a universal cancellation keyword ("exit", "stop", "cancel", "quit", "agent"), the session is cleanly marked as `terminated`. If the customer reaches a terminal node (no outgoing edges), the session is marked as `completed`. If the customer sends a trigger word matching a different flow's start node, the engine terminates the prior session and smoothly transitions to the new flow.

**Blocked by:** 01: Start Node Trigger Matching and Flow Initiation

**Status:** resolved

- [x] Active flow session advances correctly upon receiving button replies (`button_reply`), list selections (`list_reply`), or matching text inputs.
- [x] Next node message (text, interactive buttons, list menu, image, video, document) is dispatched and logged to database.
- [x] Universal exit commands (`exit`, `stop`, `cancel`, `quit`, `agent`) terminate active sessions without progressing the flow.
- [x] Nodes with no outgoing edges transition the session to `completed` status upon execution.
- [x] Discriminated status (`advanced`, `terminated`, `completed`, `unmatched`) is returned so callers know whether the input was consumed by the active flow.
- [x] When input is `unmatched` in the current flow but matches a new flow trigger, previous session is terminated and new flow is launched.
