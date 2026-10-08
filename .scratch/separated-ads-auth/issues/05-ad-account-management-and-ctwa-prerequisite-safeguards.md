# 05: Ad Account Management & Click to WhatsApp Prerequisite Safeguards

**What to build:**
Account lifecycle management within the Ads module (switching active Ad Accounts and disconnecting the Meta Ads integration) and cross-module prerequisite safeguards in the Ad Creation Wizard. A business tenant can change their active Ad Account or disconnect their Meta Ads integration directly from the Ads module without modifying or resetting their WhatsApp Business credentials, live chat conversations, or incoming webhooks. When creating a Click to WhatsApp ad, the builder validates that a verified WhatsApp phone number is connected to the workspace; if missing, it presents an actionable prompt directing the user to connect WhatsApp to complete the campaign destination.

**Blocked by:** 04: Ads Module Onboarding Gate & Dynamic Connection State

**Status:** resolved

- [x] An "Ads Settings" dialog or menu in the Ads dashboard allows the business tenant to view current connection details (Ad Account ID, Page ID, token status).
- [x] A "Switch Account" action enables changing the selected Ad Account from the list of accessible accounts without re-authorizing on Meta.
- [x] A "Disconnect Ads" action removes the stored Ad Account ID, Facebook Page ID, Meta Dataset ID, and Meta Ads token from the tenant's credentials.
- [x] Disconnecting Ads does not alter or delete the tenant's WhatsApp Business Account (WABA), Phone Number ID, or primary WhatsApp access token.
- [x] The Ad Creation Wizard checks for a connected WhatsApp Business sender number before allowing final campaign publishing.
- [x] If no WhatsApp sender number is connected, the wizard displays a clear prerequisite warning explaining that Click to WhatsApp ads require an active WhatsApp destination, offering a direct link to connect WhatsApp.
- [x] End-to-end tests verify account switching, disconnection isolation, and prerequisite validation behavior.
