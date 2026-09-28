# 04: Ads Module Onboarding Gate & Dynamic Connection State

**What to build:**
An onboarding state gate at the entry of the Ads module that dynamically renders the appropriate user experience based on the business tenant's advertising connection status. When an unauthenticated business tenant visits the Ads module, they are greeted by a dedicated "Connect Meta Ads" onboarding view highlighting core advertising features (72-hour zero-fee messaging, closed-loop conversion attribution, automated campaign builder) and a prominent "Connect Meta Ads" call to action. Clicking this initiates the dedicated Ads OAuth flow. Once connected, the module transitions into the active Ads Dashboard displaying real-time KPI metrics, active campaigns, and campaign creation tools.

**Blocked by:** 02: Dedicated Meta Ads OAuth Initiation & Token Exchange Flow, 03: In-Module Ad Account & Facebook Page Discovery and Selection

**Status:** resolved

- [x] Navigating to the Ads module checks whether the current business tenant has a configured Ad Account and active Ads token.
- [x] If not connected, the Ads module displays a dedicated onboarding card with clear feature explanations and a "Connect Meta Ads" button.
- [x] Clicking "Connect Meta Ads" redirects the user to the dedicated Ads OAuth initiation flow.
- [x] Returning from a successful OAuth authorization displays the in-module account selector or seamlessly transitions into the active dashboard.
- [x] If connected, the full Ads dashboard (KPI cards, campaign filters, campaign analytics table, and creation wizard) renders without requiring visits to the WhatsApp settings page.
- [x] The generic missing credentials warning banner and redirect to WhatsApp profile settings are removed from the Ads dashboard.
- [x] UI and component tests verify that both unauthenticated and authenticated states render their corresponding views correctly.
