# 03: Visibility-Aware Live Chat Auto-Read & Real-Time Checkmark Synchronization

**What to build:** An enhanced live chat inbox experience in `components/inbox/InboxPage.tsx` that eliminates phantom reads. When an inbound message arrives for the currently open conversation, it is only marked as read if the browser document is actively visible (`document.visibilityState === "visible"`). If the tab is minimized or in the background, marking as read is deferred until the agent focuses the window (`visibilitychange` / `window.onfocus`), ensuring customers only see blue checkmarks when an agent is genuinely viewing their messages.

**Blocked by:** 02: Conversation Read Route 30-Day Guard & Database Status Cascade

**Status:** resolved

- [x] In `components/inbox/InboxPage.tsx`, gate automated `/api/conversations/[id]/read` dispatches on `document.visibilityState === "visible"`.
- [x] If an inbound message arrives while the window is hidden, record a pending read state for the active conversation.
- [x] Add event listeners for `visibilitychange` on `document` and `focus` on `window` to immediately dispatch the pending read request when the agent returns to the tab.
- [x] Ensure local message states and sidebar unread badges update cleanly upon receiving real-time read events.
- [x] Add unit / component tests in `tests/inbox/inbox-read-visibility.test.ts` verifying visible vs hidden auto-read behavior.
