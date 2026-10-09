# 02: Outbound Free-Form Text Contextual Reply from Portal Inbox

**What to build:** An agent in the portal inbox can click a "Reply" action on any message to draft a contextual response. The composer displays a dismissible preview banner showing who they are replying to. When sent, the dispatch route snapshots the quoted message, sends `context: { message_id }` to Meta Cloud API, persists the outbound message with `metadata.replyTo`, and displays the outbound quote card with optimistic UI.

**Blocked by:** 01: Inbound Quoted Message Ingestion & Quote Bubble Display

**Status:** resolved

- [x] Message bubbles feature a hover/menu "Reply" action button that triggers quoting mode.
- [x] Message composer renders a dismissible "Replying to [Sender]" banner with a snippet and cancel button.
- [x] Pressing Escape or clicking 'X' cancels the active reply and clears quoting state.
- [x] `handleSendMessage` in `InboxPage.tsx` passes `replyToMessageId` to `/api/messages/send`.
- [x] Send API route looks up the quoted message, builds the `QuotedMessageContext` snapshot, and sends `context: { message_id: replyToMessageId }` to Meta.
- [x] Outbound message is saved with `metadata.replyTo` and rendered with optimistic UI in the chat timeline.
