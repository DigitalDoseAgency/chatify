# 02: Agent Chat Composer Keystroke Hook with 20s Throttling & Auto-Clear

**What to build:** Automatic typing signaling from the portal inbox to the customer's WhatsApp mobile app. As soon as a support agent types the first character in the chat composer, the customer sees the animated "typing..." indicator and blue read ticks. An intelligent 20-second client-side throttle ensures subsequent keystrokes don't flood Meta's API, refreshes the indicator if drafting exceeds 20 seconds (preventing Meta's 25s auto-expiration), and clears immediately upon message send.

**Blocked by:** 01: Core Meta Typing Indicator Dispatcher & Conversation Route

**Status:** resolved

- [x] Create or update typing trigger in the live chat composer (`components/inbox/MessageComposer.tsx`).
- [x] Implement a 20-second cooldown timer using a React ref so keystrokes within 20s are suppressed.
- [x] Dispatch `POST /api/conversations/[id]/typing` on initial input event and after 20s cooldown elapses if still typing.
- [x] Reset the timer immediately upon message dispatch / submission.
- [x] Ensure non-blocking failure (silently catch network errors so agent typing is never interrupted).
- [x] Add tests verifying observable throttling behavior (`tests/inbox/typing-throttle.test.ts`).

