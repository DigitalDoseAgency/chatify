# Spec: Full User-Controlled Meta Ads Placements, Targeting & Campaign Builder

## Problem Statement

Currently, the Click-to-WhatsApp ad creation flow relies on hardcoded internal defaults for placements, positions, publisher platforms, and audience automation. Advertisers cannot customize where their ads appear (e.g. choosing Instagram Reels only vs Facebook Feed only), which device platforms are targeted (Mobile vs Desktop), whether to use Advantage+ placements vs Manual placements, or whether to enable Advantage+ audience automation vs strict demographic boundaries.

Advertisers need total control over every aspect of their Meta Ad Set and Campaign configuration so they can tailor campaigns precisely to their business goals without the platform making opaque or restrictive assumptions on their behalf.

## Solution

Provide a comprehensive, user-controlled ad creation experience where the user explicitly chooses:
1. **Placements & Delivery Channels**: Toggle between **Advantage+ Placements (Automatic)** and **Manual Placements** with granular controls for:
   - Publisher Platforms: Facebook, Instagram, Messenger, Audience Network.
   - Specific Positions: Feed, Stories, Reels, Explore, Search, Marketplace, Right Hand Column, In-Stream.
   - Device Platforms: All Devices, Mobile Only, Desktop Only.
2. **Audience & Automation Controls**:
   - Audience Mode: Toggle between **Advantage+ Audience** (AI expansion) and **Manual / Original Audience** (strict age, gender, and geographic constraints).
   - Demographics: Granular Age Range (`age_min` / `age_max`), Gender filtering (All, Men, Women), and Meta Geolocation Search targeting (Countries, Regions, Cities with custom radius, Zips).
3. **Optimization & Delivery**:
   - Campaign Objective selection (Engagement / Messaging, Leads, Traffic, Sales).
   - Optimization Goal (Conversations, Link Clicks, Impressions, Daily Unique Reach).
   - Bid Strategy & Budgeting (Daily Budget, ABO vs CBO configuration).
4. **Ad Creative & Interactive WhatsApp Experience**:
   - Media upload with persistent image asset library.
   - Primary text copy, headline, link description.
   - WhatsApp Welcome Message: Autofill quick-start greeting or up to 4 interactive Icebreaker question-and-answer prompts.

All user selections from the UI are passed directly through the API and orchestrator pipeline to Meta's Marketing API without overriding them with hardcoded internal defaults.

## User Stories

1. As an advertiser, I want to choose between Advantage+ Placements and Manual Placements, so that I can decide whether Meta distributes my ad automatically or only on channels I select.
2. As an advertiser, I want to select specific publisher platforms (Facebook, Instagram, Messenger), so that my Click-to-WhatsApp ads only run on apps relevant to my brand.
3. As an advertiser, I want to select specific ad placement positions (such as Instagram Reels, Instagram Stories, Facebook Feed, Facebook Reels, Explore), so that my creatives are formatted and displayed in optimal contexts.
4. As an advertiser, I want to select device platforms (All Devices, Mobile Only, Desktop Only), so that I can focus my WhatsApp click campaigns on mobile phone users who already have WhatsApp installed.
5. As an advertiser, I want to toggle between Advantage+ Audience and Manual Audience, so that I can choose whether Meta's algorithm expands targeting or strictly enforces my exact demographic rules.
6. As an advertiser, I want to define exact minimum and maximum age ranges, so that my product is advertised only to age-appropriate demographics.
7. As an advertiser, I want to select gender targeting (All, Men only, Women only), so that gender-specific product lines reach the intended audience.
8. As an advertiser, I want to search and select locations (cities with custom radius in miles/km, regions, postal codes, and countries) using Meta's official Geolocation API, so that my local services target customers in reachable proximity.
9. As an advertiser, I want to select the campaign objective (Engagement / Conversations, Leads, Traffic), so that Meta optimizes delivery according to my primary conversion KPI.
10. As an advertiser, I want to select the optimization goal (Conversations, Link Clicks, Impressions), so that the ad set bids for the specific outcome I value most.
11. As an advertiser, I want to configure the daily budget in my ad account's native currency, so that I maintain full control over advertising expenditures.
12. As an advertiser, I want to upload custom image media and preview how the creative looks across Facebook and Instagram placements, so that I can ensure visual quality before publishing.
13. As an advertiser, I want to write custom ad headlines, primary copy, and optional link descriptions, so that the value proposition is clearly communicated.
14. As an advertiser, I want to configure an automated WhatsApp greeting message with customer autofill text or custom interactive icebreaker buttons, so that incoming customer conversations start with relevant context.
15. As an advertiser, I want to review a complete summary of all chosen placements, targeting criteria, budget settings, and creative copy before launching, so that I can verify my selections before spending budget.
16. As an advertiser, I want clear error feedback if any combination of placement or targeting violates Meta's rules, so that I can correct issues immediately without orphaned campaign spend.

## Implementation Decisions

### 1. Wizard UI Placement & Delivery Step
- Add a dedicated **Placements & Devices** sub-section in Step 2 of the Ad Creation Wizard:
  - **Placements Mode Toggle**:
    - `Advantage+ Placements (Recommended)`: Automatically targets all eligible platforms and positions.
    - `Manual Placements`: Reveals interactive checkboxes for platforms and granular positions:
      - **Facebook**: Feed, Stories, Reels, Marketplace, Right Column, Search.
      - **Instagram**: Feed / Stream, Stories, Reels, Explore, Explore Grid.
      - **Messenger**: Inbox, Stories.
  - **Device Targeting**: Segmented button selector: `All Devices`, `Mobile Only`, `Desktop Only`.
  - **Audience Targeting Mode**: Toggle between `Advantage+ Audience` (AI expansion) and `Original / Manual Audience` (Strict boundaries).

### 2. Payload Schema & API Contract
- Update `/api/whatsapp/ads` request body to accept structured placement and delivery configurations:
  - `placementType`: `"AUTOMATIC"` | `"MANUAL"`
  - `publisherPlatforms`: `string[]` (e.g. `["facebook", "instagram"]`)
  - `facebookPositions`: `string[]` (e.g. `["feed", "facebook_reels", "story"]`)
  - `instagramPositions`: `string[]` (e.g. `["stream", "reels", "story", "explore"]`)
  - `messengerPositions`: `string[]` (e.g. `["messenger_home", "story"]`)
  - `devicePlatforms`: `string[]` (e.g. `["mobile"]` or `["mobile", "desktop"]`)
  - `targetingAutomation`: `{ advantage_audience: 0 | 1 }`
  - `optimizationGoal`: `"CONVERSATIONS"` | `"LINK_CLICKS"` | `"IMPRESSIONS"`
  - `bidStrategy`: `"LOWEST_COST_WITHOUT_CAP"` | `"COST_CAP"`

### 3. Orchestrator Pipeline (`lib/meta/ads-orchestrator.ts`)
- Eliminate all hardcoded fallback arrays for `publisher_platforms`, `facebook_positions`, and `instagram_positions`.
- In `createMarketingAdSet`:
  - If user selects Advantage+ Placements (`placementType === "AUTOMATIC"` or positions omitted), do not send restricted position arrays, allowing Meta's automatic placement engine full scope.
  - If user selects Manual Placements, build `targetingPayload` strictly from user-selected `publisher_platforms`, `facebook_positions`, `instagram_positions`, `messenger_positions`, and `device_platforms`.
  - Compile `targeting_automation: { advantage_audience: userSelectedFlag }`.
  - Honor `optimization_goal` and `bid_strategy` from parameters.

### 4. Database Schema Synchronization
- Ensure ad records in `meta_ads` persist the full user configuration snapshot (selected placements, positions, devices, audience mode) in `targetAudience` JSON column for historical audit and analytics.

## Testing Decisions

- **Testing Seams**:
  1. **Payload Compilation Seam**: Unit tests in `tests/meta/ads-orchestrator-payloads.test.ts` verifying that custom publisher platforms, specific position arrays, device filters, and audience automation modes are compiled strictly from user inputs without internal defaults.
  2. **API Route Seam**: Integration tests in `tests/meta/ads-creation-api.test.ts` testing `POST /api/whatsapp/ads` with diverse placement configurations (Mobile only, Instagram Reels only, Facebook only, Advantage+ automatic vs manual).
  3. **Targeting Validation Seam**: Testing age clamping rules when Advantage+ audience is explicitly enabled vs disabled.
- **Good Test Criteria**: Test external request-to-payload compilation and API responses without mocking internal business logic.

## Out of Scope

- Video creative generation / automatic video transcoding (static image creatives and verified media URLs are supported).
- Lookalike audience creation from CRM CSV uploads (Meta Graph API custom audience upload wizard is a separate module).
- Dynamic Creative optimization (multiple headline/text permutations).

## Further Notes

- Meta Marketing API v26.0 requires Click-to-WhatsApp ads to have `destination_type: "WHATSAPP"` and `promoted_object: { page_id }`.
- When Manual Placements are selected, at least one eligible placement supporting WhatsApp CTA must remain checked.
