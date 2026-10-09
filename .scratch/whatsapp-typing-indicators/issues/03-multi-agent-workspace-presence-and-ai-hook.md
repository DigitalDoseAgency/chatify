# 03: Multi-Agent Real-Time Workspace Presence & AI Responder Integration

**What to build:** Prevents duplicate agent work by broadcasting an internal `agent_typing` WebSocket event to other agents viewing the same conversation in the portal. Additionally, exposes an automation hook for background AI responder bots to trigger typing indicators immediately prior to initiating long-running LLM generation or tool calls.

**Blocked by:** 01: Core Meta Typing Indicator Dispatcher & Conversation Route

**Status:** resolved

- [x] Define `agent_typing` event in `lib/socket/server.ts`, `lib/socket/redis-pubsub.ts`, and `hooks/useSocket.ts`.
- [x] Emit `agent_typing` to the `conversation:{conversationId}` room when `POST /api/conversations/[id]/typing` is invoked.
- [x] Display an unobtrusive "Agent [Name] is typing a reply..." status banner in `components/inbox/ChatWindow.tsx` for other co-workers viewing the thread.
- [x] Export `triggerAITypingIndicator` helper in `lib/meta/whatsapp-messaging.ts` for AI automation services to invoke typing indicators before processing LLM generation.
- [x] Add tests verifying event emission and reception (`tests/api/conversations-typing.test.ts`).

