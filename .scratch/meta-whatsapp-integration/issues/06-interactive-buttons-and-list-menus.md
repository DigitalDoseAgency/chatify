# 06: Interactive Quick-Reply Buttons and List Menus

**What to build:**
Implement support for sending and receiving Meta WhatsApp Interactive Messages. Support dispatching Quick Reply buttons (up to 3 action buttons) and List Menus (up to 10 categorized items) for conversational choices and bot workflows. In the inbound webhook processor, parse incoming `button_reply` and `list_reply` payload types, extract their human-readable title and underlying developer ID, record the reply as an inbound message, and display the customer's selection in the chat view.

**Blocked by:** 01: Outbound Dispatch Bugfix and 24-Hour Service Window Enforcement

**Status:** resolved

- [x] Outbound messaging library and send API route support formatting `type: "interactive"` with `interactive.type: "button"` (max 3 buttons).
- [x] Outbound messaging library supports `interactive.type: "list"` (max 10 rows across sections).
- [x] Inbound webhook correctly identifies `msg.type === "interactive"` and extracts both `button_reply` (`id`, `title`) and `list_reply` (`id`, `title`, `description`).
- [x] Inbound button/list clicks are stored in `messages` with clear visual representation indicating the chosen option.
- [x] Automated bot triggers or agents can see the exact button ID selected to trigger workflow state transitions.
