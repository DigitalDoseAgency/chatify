# 06: Conversational Flow Builder Ad Referral Trigger

**What to build:**
Introduce an "On Ad Referral" trigger node into the visual Flow Builder canvas (`@xyflow/react`). When an inbound customer message contains a referral object matching a configured Meta Ad ID (or matching any ad referral), the flow engine automatically triggers the associated conversational workflow. This enables businesses to automatically qualify leads, present interactive product catalogs, or assign leads to designated sales reps the moment they tap an ad, delivering an automated, instant response.

**Blocked by:** 02: Inbound Webhook Referral Ingestion and 72-Hour Free Window

**Status:** resolved

- [x] New custom node type `adReferralTrigger` registered in the Flow Builder sidebar and canvas.
- [x] Node configuration panel allows filtering by specific Ad ID or triggering on all ad-referred conversations.
- [x] Flow execution engine (`lib/flows/flow-engine.ts`) intercepts inbound referral webhooks and evaluates ad referral trigger nodes.
- [x] Referral context variables (ad headline, ad ID, creative URL) are exposed as dynamic variables within downstream flow message nodes.
- [x] Automated execution gracefully hands off to live support agents if the customer asks for a human or completes the flow.

