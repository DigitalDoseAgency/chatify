# Spec: Meta Click to WhatsApp (CTWA) Ads Management & Attribution Engine

Status: implemented

## Problem Statement

Businesses using the WhatsApp Portal spend considerable marketing budget running social media ads to generate leads and sales. However, driving traffic to traditional landing pages results in high bounce rates (often 40–70%), slow mobile page loading, and steep drop-offs before any customer conversation starts.

While Meta allows businesses to run **"Ads that Click to WhatsApp" (CTWA)** across Facebook and Instagram to drive users straight into conversations, adopting this workflow today creates severe operational friction:

1. **Disconnected Ad & Chat Lifecycles**: Creating CTWA ads currently requires jumping into Meta Ads Manager, switching between Business Manager, Facebook Pages, and WhatsApp Accounts. Non-technical business owners find the multi-step asset linking and complex ODAX campaign parameters error-prone.
2. **Missing Inbound Context for Agents**: When a prospective customer taps a CTWA ad and enters the chat, support agents in the portal have zero context regarding which ad, product offer, or promotional headline brought the user in. Agents cannot tailor their first response effectively.
3. **Unmonitored 72-Hour Free Conversation Window**: Meta provides a 72-hour zero-fee conversation window for chats initiated via CTWA ads (all service messages and templates sent during this window are completely free). Because the portal does not track or display this window, businesses either underutilize the free window or fear unexpected messaging charges.
4. **Broken Conversion Feedback Loop**: After a lead chats with an agent and converts (qualifies as a lead, books a call, or completes a sale), this conversion event is never reported back to Meta. Without this feedback loop via Meta's Conversions API (CAPI), Meta's ad algorithm continues optimizing for random clickers rather than high-value paying customers, resulting in high Cost Per Acquisition (CPA) and wasted budget.

---

## Solution

Build a native, end-to-end **Click to WhatsApp (CTWA) Ads Management, Referral Ingestion, and Attribution Engine** directly into the WhatsApp Portal:

1. **Native Ad Creation & Campaign Management**:
   - A streamlined 4-step wizard allowing businesses to configure campaigns, budgets, targeting demographics, media creatives, and WhatsApp-specific greetings directly from `/dashboard/ads`.
   - Native support for both **Autofill Greetings** (pre-filling the customer's text bar) and **Interactive Icebreakers** (up to 4 quick-action question pills).
   - Lifecycle management allowing users to pause, activate, or adjust daily budgets in real time.

2. **Full-Duplex Inbound Referral Ingestion**:
   - Webhook pipeline enhancement in the messaging engine to ingest `messages[0].referral` data from Meta Cloud API.
   - Extracts and persists the Meta Ad ID, headline, body copy, media banner preview, and the cryptographic Click ID (`ctwa_clid`).
   - Identifies and activates the **72-Hour Free Conversation Window**, displaying a live countdown timer and zero-fee badge in the agent's chat interface.

3. **Closed-Loop Conversions API (CAPI) for Business Messaging**:
   - A server-to-server CAPI dispatcher that pushes downstream conversion events (`Lead`, `Purchase`, `Schedule`, `Contact`) back to Meta using the stored `ctwa_clid` and hashed customer phone number.
   - Directly trains Meta's machine learning ad delivery algorithms to target lookalike high-intent buyers.

4. **Performance Telemetry & ROAS Analytics**:
   - Real-time synchronization with Meta's Insights API to display impressions, reach, spend, conversations started, and cost per conversation started inside the portal dashboard.

5. **Conversational Flow Builder Trigger**:
   - Seamless integration with the visual Flow Builder (`@xyflow/react`), introducing an **"On Ad Referral"** trigger node that automatically kicks off designated qualification bots when leads arrive from specific ads.

---

## User Stories

### Campaign Setup & Ad Creation
1. As a business owner, I want to connect my Meta Ad Account and Facebook Page to my portal credentials, so that I can manage WhatsApp ads without leaving the application.
2. As a business owner, I want the portal to verify that my WhatsApp Business number is properly linked to my Facebook Page, so that I don't encounter rejection errors when publishing ads.
3. As a marketing manager, I want to create a new Click to WhatsApp ad campaign through a simple step-by-step wizard, so that I don't have to navigate the complex Meta Ads Manager interface.
4. As a marketing manager, I want to set a daily budget in my account currency, so that I can control my advertising spend predictably.
5. As a marketing manager, I want to select target countries, age ranges, and genders for my ad campaign, so that my ads are shown only to relevant prospective customers.
6. As a marketing manager, I want to select Facebook and Instagram placement surfaces (Feeds, Stories, Reels), so that my ad creative appears where my audience is most active.
7. As a marketing manager, I want to upload image or video creatives directly from the portal, so that they are automatically uploaded to Meta's Ad Library.
8. As a marketing manager, I want to write ad copy including primary text, a catchy headline, and a description, so that prospects understand my offer clearly.
9. As a marketing manager, I want to configure an Autofill welcome message, so that when a prospect taps the ad, their WhatsApp chat opens with an inquiry message already typed out.
10. As a marketing manager, I want to configure up to 4 interactive Icebreaker buttons (e.g. "Request Quote", "View Catalog"), so that prospects can start the conversation with a single tap.
11. As a marketing manager, I want to publish the ad in `ACTIVE` or `PAUSED` state, so that I can review or schedule campaigns before they go live.
12. As a marketing manager, I want to pause or resume an ad with one click from the dashboard, so that I can pause spending instantly if needed.
13. As a marketing manager, I want to update the daily budget of an existing ad set, so that I can scale winning campaigns without recreating them.

### Inbound Chat & Live Support
14. As an end customer, I want to tap "Send WhatsApp Message" on an Instagram or Facebook ad and be taken directly into a chat with the business, so that I can ask questions instantly.
15. As an end customer, I want my selected icebreaker or pre-filled message to send automatically into the chat, so that I don't have to manually type out my question.
16. As a live support agent, I want to see an "Ad Lead" badge on conversations that originated from an ad, so that I can prioritize high-intent incoming leads.
17. As a live support agent, I want to view an Ad Referral card in the chat sidebar showing the ad headline, image thumbnail, and primary text, so that I know exactly which promotion or product the customer is asking about.
18. As a live support agent, I want to see a live 72-hour countdown timer showing how much time remains in the free conversation window, so that I know I can engage the customer without incurring per-message fees.
19. As a live support agent, I want to send approved marketing or utility templates freely within the 72-hour free window, so that I can follow up with the lead at zero cost.

### Conversions & Machine Learning Optimization
20. As a sales agent, I want to click "Mark as Qualified Lead" on an ad-referred contact, so that an automated `Lead` event is sent to Meta's Conversions API with their Click ID.
21. As an e-commerce manager, I want the portal to automatically dispatch a `Purchase` event with currency and order value to Meta CAPI when an order is completed, so that Meta optimizes for customers with high purchasing power.
22. As a marketing manager, I want downstream conversion events to be matched using Meta's `ctwa_clid`, so that our ad attribution is 100% accurate and immune to browser cookie loss or iOS tracking restrictions.
23. As a system administrator, I want phone numbers sent in CAPI payloads to be cryptographically hashed with SHA-256 according to Meta privacy specifications, so that customer data remains secure.

### Analytics & Automation
24. As a marketing manager, I want to see key metrics for each ad (Impressions, Reach, Total Spend, Conversations Started, and Cost per Conversation Started), so that I can measure the return on ad spend.
25. As a marketing manager, I want analytics data to sync automatically from Meta Insights, so that my metrics are always up to date.
26. As a flow builder creator, I want an "On Ad Click" trigger node in the visual flow canvas, so that I can route ad leads into specific automated conversational funnels based on the Ad ID.

---

## Implementation Decisions

### 1. Module Hierarchy & Architectural Boundaries

We establish 4 distinct modules across the application architecture:

- **Ad Management & Graph API Client Module**: Handles outbound calls to Meta Marketing API (`act_{AD_ACCOUNT_ID}/campaigns`, `adsets`, `adcreatives`, `ads`, `adimages`). Handles token authorization, ODAX parameter validation, and error translation.
- **Inbound Referral Ingestion Engine**: Integrated directly into the existing Webhook route handler. Responsible for extracting `messages[0].referral` on first inbound messages, computing the 72-hour window, and updating the conversation record.
- **Conversions API (CAPI) Service**: Dedicated service for assembling and dispatching server-to-server conversion payloads to Meta's Dataset `/events` endpoint with `action_source: "business_messaging"`.
- **Ads Dashboard & Live Chat UX Layer**: Provides the 4-step ad builder, analytics table, live chat ad context drawer, and 72-hour countdown widget.

### 2. Schema Decisions (Drizzle ORM)

#### Extension to `business_credentials`
We expand the existing credentials table with Meta Ads and CAPI asset identifiers:
- `adAccountId`: Meta Ad Account identifier (e.g., `act_1234567890`).
- `facebookPageId`: The Page ID linked to the WhatsApp phone number.
- `metaDatasetId`: The Meta Dataset (Events Manager) ID used for CAPI tracking.
- `metaAccessToken`: System user token or long-lived OAuth token possessing the requisite Marketing API and CAPI scopes.

#### Extension to `conversations`
We enrich the conversation entity to store persistent attribution data captured from the one-shot inbound webhook:
- `referralSourceType`: String (`"ad"` or `"post"`).
- `referralSourceId`: String storing the Meta Ad ID or Post ID.
- `referralSourceUrl`: URL string pointing to the ad preview.
- `referralHeadline`: Headline copy from the ad.
- `referralBody`: Body copy from the ad.
- `referralMediaType`: String (`"image"` or `"video"`).
- `referralImageUrl`: URL of the creative thumbnail/image.
- `ctwaClid`: Cryptographic Click-to-WhatsApp ID (`ctwa_clid`).
- `isFreeWindowActive`: Boolean flag indicating whether the 72-hour window is currently active.
- `freeWindowExpiresAt`: Timestamp indicating the exact expiration time of the 72-hour free window.

#### New Entity: `meta_ads`
A dedicated table tracking ads created or managed from the portal:
```typescript
// Conceptual schema shape (Drizzle ORM)
export interface MetaAdEntity {
  id: string; // UUID primary key
  userId: string; // Tenant reference
  metaCampaignId: string; // Meta Campaign ID
  metaAdSetId: string; // Meta Ad Set ID
  metaCreativeId: string; // Meta Ad Creative ID
  metaAdId: string; // Meta Ad ID
  name: string;
  objective: "OUTCOME_ENGAGEMENT" | "OUTCOME_LEADS" | "OUTCOME_SALES" | "OUTCOME_TRAFFIC";
  status: "ACTIVE" | "PAUSED" | "ARCHIVED";
  dailyBudget: number; // In account currency smallest unit (cents/paise)
  currency: string;
  headline: string;
  primaryText: string;
  mediaUrl: string;
  mediaType: "image" | "video";
  welcomeMessageType: "autofill" | "ice_breakers";
  welcomeMessagePayload: Record<string, unknown>; // JSON representation
  cachedInsights?: {
    impressions: number;
    reach: number;
    spend: number;
    conversationsStarted: number;
    costPerConversation: number;
    lastSyncedAt: string;
  };
  createdAt: Date;
  updatedAt: Date;
}
```

### 3. API Contracts & Payload Standards

#### Ad Set Destination Contract
When dispatching to `POST /v26.0/act_{AD_ACCOUNT_ID}/adsets`:
- `destination_type` MUST be `"WHATSAPP"`.
- `optimization_goal` MUST be `"CONVERSATIONS"`.
- `billing_event` MUST be `"IMPRESSIONS"`.
- `promoted_object` MUST be `{ "page_id": "<PAGE_ID>", "whatsapp_phone_number": "<PHONE_E164>" }`.

#### Ad Creative Welcome Message Standards
- Max greeting length: 300 characters.
- Max icebreaker title: 80 characters.
- Max icebreaker response payload: 300 characters.
- Max icebreakers per creative: 4 items.

#### Conversions API (CAPI) Contract
Dispatches to `POST /v26.0/{DATASET_ID}/events`:
- `action_source` MUST be `"business_messaging"`.
- `messaging_channel` MUST be `"whatsapp"`.
- `user_data` MUST contain `ctwa_clid` (when available) and SHA-256 hashed phone number (`ph`).
- Supported event names: `Lead`, `Purchase`, `Schedule`, `Contact`.

### 4. Inbound Referral Ingestion & Idempotency Rules

- **One-Shot Ingestion**: Meta sends `messages[0].referral` ONLY in the very first incoming message of an ad-initiated chat. The ingestion logic must atomically write all referral fields to the `conversations` record during the first message pass.
- **72-Hour Window Calculation**: `freeWindowExpiresAt = new Date(inboundMessageTimestamp * 1000 + 72 * 60 * 60 * 1000)`.
- **Real-Time Notification**: An event is emitted via Redis PubSub / Socket.io (`conversation:ad_referral`) so open agent chat windows render the Ad Lead badge and preview card without requiring a browser refresh.

---

## Testing Decisions

### What Makes a Good Test
Tests in this feature must evaluate **observable external behavior at system boundaries**, never private implementation details:
1. When a valid ad payload is submitted to the ad creation orchestrator, it produces the expected Meta Graph API request chain, persists the resulting entities, and returns the unified Ad ID.
2. When an inbound webhook containing a `referral` object is received, the database conversation record is updated with attribution data and an active 72-hour window.
3. When a conversion trigger fires, a properly hashed and formatted CAPI event is dispatched to Meta's `/events` endpoint.
4. When Meta rejects a request (e.g. unlinked WhatsApp number, subcode 1487246), the system translates the error into a clear, actionable user message without crashing.

### Proposed Testing Seams

We define three high-level testing seams:

#### Seam 1: Ad Creation & Lifecycle Service Seam
- **Location**: The service boundary responsible for `createClickToWhatsAppAd(userId, config)`.
- **Inputs**: High-level ad specification (name, budget, targeting, creative media, copy, welcome message).
- **Verification**: With a mocked Meta Graph API adapter, verify that the 4 API requests (image upload, campaign, ad set, creative, ad) are executed in the proper sequence with strictly required Meta fields (`destination_type: WHATSAPP`, `promoted_object`, etc.), and the database record in `meta_ads` is correctly saved.

#### Seam 2: Webhook Referral Ingestion Seam
- **Location**: The HTTP Webhook Route Handler (`POST /api/whatsapp/webhook`).
- **Inputs**: Synthesized Meta Webhook JSON containing `messages[0].referral` with valid HMAC-SHA256 signature.
- **Verification**: Verify that:
  - The conversation is created/updated with `ctwaClid`, `referralHeadline`, and `referralSourceId`.
  - `isFreeWindowActive` is `true`.
  - `freeWindowExpiresAt` is exactly 72 hours from the message timestamp.
  - A real-time socket event is dispatched.

#### Seam 3: Conversions API Dispatch Seam
- **Location**: The CAPI client function `sendWhatsAppConversionEvent(...)`.
- **Inputs**: Conversion event name, contact phone number, `ctwa_clid`, and optional revenue values.
- **Verification**: Verify that the phone number is correctly SHA-256 hashed, the `action_source` is set to `"business_messaging"`, and the payload is successfully accepted by the endpoint mock.

---

## Out of Scope

1. **Meta Ad Spend Billing & Payment Gateways**: Billing for advertising spend is handled directly through the tenant's Meta Ad Account and payment methods configured in Meta Business Manager. The portal does not process ad budget payments.
2. **Multi-Destination Messaging Ads**: Ads that dynamically route between Messenger, Instagram Direct, and WhatsApp based on user propensity (Omni-messaging) are excluded; this spec focuses exclusively on single-destination WhatsApp ads (`destination_type: WHATSAPP`).
3. **WhatsApp Status Banner Ads / Channels Promotion**: Meta does not provide public APIs for advertising within WhatsApp Status or Channels.
4. **Automated AI Budget Bidding Bots**: Dynamic algorithmic budget reallocation across multiple campaigns is deferred to a future optimization release.

---

## Further Notes

- **Meta App Review Dependency**: If deployed as a multi-tenant SaaS where tenants connect external Meta accounts via OAuth, the app must obtain Advanced Access for `ads_management`, `pages_manage_ads`, and `whatsapp_business_manage_events`. When used as an internal enterprise tool via a System User token, App Review is not required.
- **Dataset / WABA Pre-requisite**: Tenants must associate their WhatsApp Business Account with their Meta Dataset in Events Manager prior to dispatching CAPI events, or Meta will return error subcode 100 indicating missing WABA dataset association.
