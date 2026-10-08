# 01: Meta Ads Credentials and Schema Foundation

**What to build:**
Enable tenants to configure and store their Meta Ad Account ID (`act_...`), Facebook Page ID, and Meta Dataset ID alongside existing WhatsApp Business credentials. Extend the database schema with necessary tables and columns for ad entities, referral attribution, and 72-hour free window tracking. Add an asset linkage validation utility in the settings UI that tests access token permissions (`ads_management`, `whatsapp_business_manage_events`) and verifies that the WhatsApp phone number is connected to the Facebook Page before creating ads.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Database schema is extended to support `adAccountId`, `facebookPageId`, and `metaDatasetId` on business credentials.
- [x] Database schema for `conversations` is extended to store `referralSourceId`, `referralHeadline`, `referralBody`, `referralImageUrl`, `ctwaClid`, `isFreeWindowActive`, and `freeWindowExpiresAt`.
- [x] New `meta_ads` database table is created to persist campaigns, ad sets, creatives, status, daily budget, and cached insights.
- [x] Business Settings UI includes inputs for Ad Account ID, Facebook Page ID, and Meta Dataset ID.
- [x] A verification button tests token permissions and verifies that the Facebook Page is linked to the active WhatsApp phone number, displaying clear diagnostic feedback.
