# 02: Inbound Webhook Referral Ingestion and 72-Hour Free Window

**What to build:**
Enhance the WhatsApp Cloud API webhook handler to intercept `messages[0].referral` on incoming customer messages. Atomically persist the Meta Ad ID, ad headline, body text, media thumbnail, and the Click ID (`ctwa_clid`) to the conversation record. Calculate the 72-hour free conversation window (`freeWindowExpiresAt = inboundTimestamp + 72 hours`), mark `isFreeWindowActive = true`, and broadcast a real-time event. Render an "Ad Lead" badge, ad creative preview card, and a live countdown timer in the live chat interface so agents know the customer's origin and can take advantage of zero-fee messaging.

**Blocked by:** 01: Meta Ads Credentials and Schema Foundation

**Status:** resolved

- [x] Webhook handler extracts `referral` object from incoming messages when present (`source_id`, `source_type`, `headline`, `body`, `image_url`, `ctwa_clid`).
- [x] Referral metadata and `ctwa_clid` are atomically persisted to the conversation record on the first inbound message.
- [x] The 72-hour free window expiration timestamp is computed and saved, with `isFreeWindowActive` set to true.
- [x] A real-time socket event broadcasts the referral event to active chat sessions.
- [x] The live chat sidebar renders an "Ad Lead" card displaying the ad headline, creative thumbnail, and a live countdown timer showing remaining free hours.
- [x] The chat composer clearly indicates when messages and templates can be sent at zero Meta conversation cost.
