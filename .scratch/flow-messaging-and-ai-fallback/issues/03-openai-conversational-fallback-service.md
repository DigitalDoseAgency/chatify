# 03: OpenAI Conversational Fallback Service

**What to build:**
Enable automated, intelligent AI responses for inbound customer messages that do not trigger any flow and are not part of an active flow session. When a customer sends a freeform message or question, the system retrieves recent conversation history (last 6–10 messages) to maintain conversational context, calls the OpenAI Chat Completions API (`gpt-4o-mini`) with a polite and concise WhatsApp assistant prompt, and dispatches the generated text message back to the customer's device via Meta WhatsApp Cloud API. Outbound AI messages are saved in the database with `aiGenerated: true` metadata and broadcast in real time to connected agent dashboards.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] AI chat assistant module formats multi-turn message history and system prompt for OpenAI chat completions.
- [x] Uses OpenAI API key from environment configuration (`OPENAI_API_KEY`) and defaults to `gpt-4o-mini`.
- [x] Outbound AI reply is dispatched via Meta WhatsApp Cloud API text message endpoint.
- [x] Outbound message is saved to `messages` with `aiGenerated: true` metadata and conversation's `lastMessage` is updated.
- [x] Live chat agent interface is updated in real time via Socket.IO and Redis Pub/Sub events.
- [x] Missing API keys, network timeouts, or OpenAI API errors fail gracefully with diagnostic logging without interrupting webhook operations.
