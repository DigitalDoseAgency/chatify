# 03: Outbound Message Templates Dynamic Parameter Dispatch

**What to build:**
Enable support agents to browse, select, and send approved Meta WhatsApp Message Templates (Utility, Marketing, Authentication) directly from the live chat interface. When an agent selects a template, show a live preview of the template with dynamic variable inputs (e.g. `{{1}}` for customer name, `{{2}}` for order ID). When sent, format the payload according to Meta's Cloud API component structure, dispatch to Meta, save the dispatched template message in the conversation history, and broadcast it over real-time sockets.

**Blocked by:** 02: 24-Hour Customer Care Window Live Indicator and Template Switcher UI

**Status:** resolved

- [x] Agents can view and search through approved message templates associated with their WhatsApp Business Account.
- [x] Selecting a template displays a preview with input fields for all required dynamic parameters (header/body variables).
- [x] Dispatched template payloads strictly match Meta's `type: "template"` component array specification.
- [x] Successful template dispatches create a message record in the database with `messageType: "template"`, the resolved text content, and the Meta message ID.
- [x] Template messages render clearly in the live chat timeline with a distinct template pill/badge.
- [x] Dispatched templates re-engage the customer; once the customer responds, the 24-hour window resets.
