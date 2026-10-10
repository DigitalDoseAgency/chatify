# 04: Live Composer URL Detection & Dismissible Preview Badge

**What to build:** In the chat composer, detect URLs in real time as the agent types or pastes. Fetch the link preview and display a compact preview badge above the composer input area. Allow the agent to dismiss the preview badge (`✕`) to send the message as a plain link without generating a preview card.

**Blocked by:** 01: Core Outbound Link Preview Dispatch & API Configuration, 02: Secure Open Graph Metadata Scraper & SSRF Protection API

**Status:** ready-for-agent

- [x] Update `components/inbox/MessageComposer.tsx` to detect URLs using `extractFirstUrl` on text input changes.
- [x] Render a compact preview chip above the textarea showing image thumbnail, title, domain, and a dismiss button (`✕`).
- [x] Track local `previewUrlEnabled` state in `MessageComposer`: resetting to enabled when a new URL is typed, or disabled if dismissed.
- [x] Pass `previewUrl: boolean` into `onSendMessage` and forward it through to the message dispatch action.
- [x] Add unit / integration tests in `tests/inbox/composer-link-preview.test.ts` verifying composer link detection and dismiss behavior.

