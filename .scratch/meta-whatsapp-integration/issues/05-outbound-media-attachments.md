# 05: Outbound Media Attachments from Live Chat

**What to build:**
Enable support agents to attach and send photos, PDF documents, and audio files directly to customers on WhatsApp from the live chat composer. Support file selection or drag-and-drop, upload the file to application storage to generate a public HTTPS URL (or upload to Meta's `/media` endpoint to acquire an ID), format the outbound payload matching Meta's Cloud API media specification (`type: "image" | "document" | "audio"`), dispatch to the recipient, and render the sent media item in the active chat conversation.

**Blocked by:** 01: Outbound Dispatch Bugfix and 24-Hour Service Window Enforcement, 04: Inbound Two-Step Media Download Pipeline

**Status:** resolved

- [x] File upload trigger in `MessageComposer` allows selecting images, PDFs, and audio files within Meta size limits.
- [x] Uploads the file to storage and generates a secure URL.
- [x] Calls Meta Cloud API with proper `image`, `document`, or `audio` payload including optional caption.
- [x] Dispatched media message receives a `metaMessageId` from Meta and persists in the database with status `sent`.
- [x] Renders the sent media item immediately in the agent's chat view.
- [x] Rejects outbound media dispatches when the 24-hour service window is closed (directing to media-enabled templates instead).
