# Spec: Decoupled Meta Ads Authentication & Module Separation

Status: implemented

## Problem Statement

Currently, the portal couples the Meta authentication for WhatsApp Business Cloud API with Meta Ads configurations into an intertwined, friction-heavy setup. When a business tenant connects their WhatsApp account, the platform attempts to request advertising and page management scopes alongside WhatsApp scopes, or assumes WhatsApp Embedded Signup will grant advertising privileges. 

However, Meta strictly separates these permission models:
1. **Scope Incompatibility in Embedded Signup**: Meta's official WhatsApp Embedded Signup flow is designed solely for WABA and phone number onboarding (`whatsapp_business_management`, `whatsapp_business_messaging`). It explicitly rejects or ignores advertising scopes such as `ads_management`, `ads_read`, and `pages_manage_ads`. Consequently, business tenants who onboard via WhatsApp Embedded Signup are left with a token that lacks advertising capabilities.
2. **Confusing and Fragmented Configuration UX**: When a business tenant navigates to the Ads module without having configured an ad account, the portal displays a generic warning banner directing them to visit the WhatsApp profile settings page. On that page, the business tenant is prompted to manually copy and paste an Ad Account ID, Facebook Page ID, and a dedicated Meta System User token from Meta Business Manager. This manual token generation process is technical, confusing, and prone to error for non-developer business owners.
3. **Premature and Irrelevant Permission Demands**: Business tenants who only wish to use the WhatsApp live chat and campaign broadcast features are confronted with warnings about missing ad accounts and marketing scopes. Conversely, digital marketing teams who want to manage Click to WhatsApp ads are blocked if the WhatsApp credentials have not been configured first, because the underlying credential entity enforces non-nullable WhatsApp attributes (`waba_id`, `phone_number_id`, `access_token`).

As a result, business tenants face high abandonment rates during setup, cannot connect their Meta Ad accounts through a clean OAuth experience, and cannot use the WhatsApp and Ads modules independently.

---

## Solution

Decouple the Meta Ads module from the WhatsApp Business module across authentication, permission scopes, user experience, and data persistence:

1. **Progressive Onboarding Gate in the Ads Module**:
   - When a business tenant navigates to the Ads module, the platform evaluates whether an Ad Account is currently connected.
   - If an Ad Account is not connected, the Ads module does not redirect the business tenant to the WhatsApp profile or ask them to manually paste System User tokens. Instead, it presents an integrated, dedicated "Connect Meta Ads" onboarding view.

2. **Isolated Meta Ads OAuth Flow**:
   - The "Connect Meta Ads" action initiates an isolated Meta OAuth flow requesting **only** advertising and page engagement permissions (`ads_management`, `ads_read`, `pages_manage_ads`, `pages_read_engagement`).
   - No WhatsApp permissions (`whatsapp_business_management`, `whatsapp_business_messaging`) and no WhatsApp Embedded Signup parameters are included in this request.
   - WhatsApp onboarding remains completely untouched and isolated, requesting solely WhatsApp permissions.

3. **In-Module Ad Account and Page Selection**:
   - Upon completing the Meta OAuth authorization, the business tenant is redirected directly back to the Ads module.
   - The platform securely exchanges the authorization code for a long-lived Meta Ads access token and queries the Meta Graph API for all active Ad Accounts and Facebook Pages accessible to the authenticated user.
   - If multiple Ad Accounts are found, the business tenant selects their desired Ad Account and linked Facebook Page directly within an in-module setup dialog. If a single active account exists, the platform can auto-select it.

4. **Decoupled Data Persistence**:
   - The credential storage architecture is modified so that Ad Account credentials (`ad_account_id`, `facebook_page_id`, `meta_dataset_id`, `meta_ads_access_token`) can exist independently of WhatsApp Business credentials.
   - A business tenant can connect Meta Ads without first connecting WhatsApp, and can connect WhatsApp without connecting Meta Ads.
   - When publishing a Click to WhatsApp ad, the ad creation orchestrator verifies that both an Ad Account and a WhatsApp sender number are available, guiding the business tenant with a contextual prompt if the destination number is missing.

5. **Independent Account Management & Disconnection**:
   - Business tenants can view their connected Ad Account status, switch accounts, or disconnect their Meta Ads integration directly within the Ads module without disrupting active WhatsApp messaging sessions, webhooks, or templates.

---

## User Stories

### Navigation & Discovery
1. As a business tenant, I want to navigate to the Ads module and immediately see whether my Meta Ad account is connected, so that I understand my current advertising capabilities.
2. As a business tenant without a connected ad account, I want to see a clear, welcoming "Connect Meta Ads" call to action inside the Ads module, so that I know how to get started with advertising.
3. As a business tenant, I want the Ads module to explain which permissions are needed and why before I authenticate with Meta, so that I feel confident granting access.
4. As a business tenant who only uses WhatsApp chat, I want the WhatsApp module to never ask for advertising permissions, so that my onboarding remains simple and fast.

### Meta Authentication & Consent
5. As a marketing manager, I want to click "Connect Meta Ads" and be directed to Meta's secure authorization dialog, so that I can grant permissions using my existing Facebook account.
6. As a marketing manager, I want the Meta authentication dialog to request only `ads_management`, `ads_read`, `pages_manage_ads`, and `pages_read_engagement`, so that I am not asked for irrelevant WhatsApp or personal permissions.
7. As a security officer, I want the OAuth initiation to use a cryptographically secure CSRF state parameter, so that our account is protected against cross-site request forgery.
8. As a marketing manager, I want to be redirected back directly to the Ads module after authorizing on Meta, so that my workflow is not interrupted.
9. As a marketing manager, I want a clear error explanation if I decline any required Meta permissions, so that I know how to re-attempt the connection with the necessary privileges.

### Ad Account & Asset Resolution
10. As a business tenant with multiple Meta Ad accounts, I want to see a list of my accessible ad accounts showing their account name, currency, and status, so that I can choose the correct account for my campaigns.
11. As a business tenant with only one active Meta Ad account, I want the system to automatically identify and pre-select my account, so that setup requires minimal effort.
12. As a business tenant, I want to select the Facebook Page associated with my brand directly in the Ads module setup, so that my ads are published under the correct business identity.
13. As a business tenant, I want the system to automatically detect and link any existing Meta Dataset (Pixel) associated with my selected ad account, so that conversion tracking is set up automatically.
14. As a business tenant whose ad account has a pending review or settlement issue, I want the system to show a warning badge, so that I can resolve billing or compliance issues before attempting to launch ads.

### Decoupled Lifecycle & State Management
15. As a business tenant, I want to connect my Meta Ad account before connecting my WhatsApp Business account, so that I have flexibility in how I configure my workspace.
16. As a business tenant, I want to connect WhatsApp Business before connecting Meta Ads, so that my chat operations are never blocked by advertising setup.
17. As a marketing manager, I want to switch my connected Meta Ad account to a different account at any time from the Ads module, so that I can manage campaigns across multiple client accounts or business units.
18. As a business tenant, I want to disconnect my Meta Ad account from the Ads module without affecting my active WhatsApp number, live conversations, or automated flows, so that messaging remains uninterrupted.
19. As a business tenant, I want to disconnect my WhatsApp number without losing my connected Meta Ad account or campaign history, so that my advertising configurations are preserved.
20. As a business tenant, I want to re-authenticate with Meta Ads when an access token expires, so that my ads dashboard and campaign insights continue to synchronize.

### Ad Creation & Cross-Module Safeguards
21. As a marketing manager creating a Click to WhatsApp ad, I want the ad builder to verify that a verified WhatsApp phone number is connected to the workspace, so that I am not allowed to publish an ad with an invalid destination.
22. As a marketing manager creating a Click to WhatsApp ad without a connected WhatsApp account, I want an inline prompt offering to connect WhatsApp, so that I can complete the missing prerequisite without losing my ad draft.
23. As a marketing manager, I want the ad builder to verify that the selected Facebook Page is linked to the WhatsApp phone number in Meta Business Manager, so that Meta does not reject the ad set creation.
24. As a marketing manager, I want to view my advertising spend, impressions, and conversations started in the Ads module immediately after connecting my ad account, so that I have immediate visibility into campaign performance.

### Administration & Security
25. As an administrator, I want to inspect a business tenant's connection status to see independent indicators for WhatsApp status and Meta Ads status, so that I can provide targeted technical support.
26. As a system operator, I want all Meta Ads access tokens to be encrypted and securely stored with strict tenant row-level isolation, so that credentials cannot be accessed across different business tenants.
27. As a business tenant, I want OAuth session cookies used during the Ads connection flow to have short expiration periods and strict SameSite policies, so that authorization sessions cannot be hijacked.

---

## Implementation Decisions

### 1. Module Boundaries & Architectural Separation

The platform architecture enforces a strict boundary between two autonomous integration modules:

- **WhatsApp Messaging & Automation Module**:
  - Responsible for WABA management, phone number registration, message dispatch, live chats, webhooks, templates, and conversational flows.
  - Authentication: Initiated via `/api/whatsapp/connect` and handled via `/api/whatsapp/callback`.
  - Scopes: Exclusively `whatsapp_business_management`, `whatsapp_business_messaging`, and basic profile. Uses Embedded Signup extras where appropriate.
  - Zero coupling with advertising accounts, Facebook Pages, or ad creative assets.

- **Meta Ads & Marketing Attribution Module**:
  - Responsible for Click to WhatsApp ad campaigns, ad sets, creatives, media asset hashing, ad insights telemetry, and Conversions API (CAPI) events.
  - Authentication: Initiated via a dedicated ads auth endpoint (e.g. `/api/ads/auth/connect`) and completed via a dedicated callback (e.g. `/api/ads/auth/callback`).
  - Scopes: Exclusively `ads_management`, `ads_read`, `pages_manage_ads`, `pages_read_engagement`.
  - No embedded signup extras, no WABA creation parameters, and no WhatsApp messaging scopes.

### 2. Ads Module User Experience & State Machine

The top-level Ads module view implements a deterministic state machine based on connection status:

```typescript
// Conceptual state representation for the Ads Module
export type AdsModuleConnectionState =
  | { status: "unauthenticated" }
  | { status: "selecting_account"; availableAccounts: AdAccountSummary[]; availablePages: PageSummary[] }
  | { status: "connected"; adAccountId: string; pageId?: string; datasetId?: string };
```

- **State 1: `unauthenticated`**: Rendered when the business tenant does not have a valid Meta Ads access token or configured ad account. Displays an onboarding splash card with feature highlights (72-hour zero-fee messaging, live CAPI attribution, automated ad creation) and a primary action button: **"Connect Meta Ads"**.
- **State 2: `selecting_account`**: Rendered immediately following successful OAuth callback if the tenant has multiple accessible ad accounts. Allows the user to select their target Ad Account and linked Facebook Page, then saves the selection.
- **State 3: `connected`**: Rendered when the tenant has an active ad account and token. Displays the full Ads Dashboard (KPI cards, active campaign filters, campaign analytics table, and the "Create Ad Campaign" wizard button). Includes an "Ads Settings" modal or dropdown allowing the user to switch accounts or disconnect.

### 3. Dedicated Ads OAuth Workflow & Token Lifecycle

- **OAuth Initiation**:
  - When the user clicks "Connect Meta Ads", the application redirects to a dedicated endpoint that crafts a Facebook OAuth dialog URL with:
    - Client ID: The application's Meta App ID.
    - Redirect URI: The dedicated ads callback URL.
    - Scopes: `ads_management`, `ads_read`, `pages_manage_ads`, `pages_read_engagement`.
    - Response Type: `code`.
    - State: A tamper-proof, timestamped, cryptographically signed token encoding the tenant's user ID.
- **OAuth Callback**:
  - Validates the CSRF state parameter and matches it against the secure HTTP-only cookie.
  - Exchanges the temporary authorization code for a short-lived access token via Meta Graph API.
  - Immediately trades the short-lived token for a long-lived User Access Token (approximately 60 days validity).
  - Fetches the user's accessible Ad Accounts (`GET /v26.0/me/adaccounts`) and Facebook Pages (`GET /v26.0/me/accounts`).
  - Stores the long-lived token as the dedicated Ads access token for the business tenant.
  - Redirects the browser back to the Ads module with a query indicator prompting account selection if multiple accounts exist.

### 4. Credential Storage & Schema Decoupling

The underlying credential model must be decoupled so that WhatsApp credentials and Meta Ads credentials can be established, updated, and deleted independently:

- **Independent Nullability**:
  - In the business credentials schema, WhatsApp-specific columns (`waba_id`, `phone_number_id`, `access_token`) must be made nullable, or the schema must allow creating a credentials record that holds only Meta Ads information (`meta_ads_access_token`, `ad_account_id`, `facebook_page_id`, `meta_dataset_id`).
  - Upsert and update queries must be structured so that saving Meta Ads tokens and account IDs does not overwrite or require dummy values for WhatsApp fields, and vice versa.
- **Token Resolution Priority**:
  - All marketing API calls (campaigns, ad sets, creatives, insights, CAPI) strictly utilize the dedicated Meta Ads access token.
  - The fallback to the primary WhatsApp access token is removed, eliminating permission mismatch errors caused by Embedded Signup tokens.

### 5. Cross-Module Prerequisites for Ad Publishing

While authentication and account connections are decoupled, publishing a Click to WhatsApp ad inherently requires a WhatsApp sender number as the conversation destination:

- The Ad Creation Wizard evaluates prerequisites before allowing campaign submission:
  1. Is a Meta Ad Account connected with active delivery status?
  2. Is a verified WhatsApp sender phone number present in the workspace?
  3. Is the Facebook Page linked to the WhatsApp sender?
- If the WhatsApp sender is missing, the wizard displays an actionable prerequisite banner: *"To publish Click to WhatsApp ads, connect your WhatsApp Business phone number in the WhatsApp module."* with a direct navigation link.

---

## Testing Decisions

### What Makes a Good Test
Tests must evaluate **observable external behavior at system boundaries**, avoiding private implementation details:
1. When a business tenant initiates the Ads connection flow, the generated authorization URL contains strictly the advertising scopes and redirects to the dedicated ads callback, without any WhatsApp scopes or embedded signup configurations.
2. When an OAuth code is exchanged via the callback handler, the resulting long-lived token and ad account list are saved against the business tenant's credentials without requiring pre-existing WhatsApp credentials.
3. When an unauthenticated business tenant visits the Ads module, the UI renders the dedicated Ads connection prompt rather than a broken dashboard or an error message.
4. When a business tenant disconnects their Meta Ad account, only the ads credentials and associated account IDs are cleared; all WhatsApp credentials, webhook registrations, and live chats remain intact.

### Testing Seams

#### Seam 1: Ads OAuth Flow & Callback Controller Seam (Highest Backend Seam)
- **Location**: The HTTP Route Handlers for Ads OAuth initiation and callback handling (`/api/ads/auth/connect` and `/api/ads/auth/callback`).
- **Inputs**: HTTP GET requests initiating auth and receiving simulated Meta authorization codes with signed state parameters.
- **Verification**: With a mocked Meta Graph API server, verify:
  - The authorization URL construction uses exact ads scopes (`ads_management,ads_read,pages_manage_ads,pages_read_engagement`).
  - Code exchange produces long-lived token persistence in the database.
  - Ad account resolution lists accounts and handles zero-account and multi-account payloads gracefully.
  - CSRF state mismatch or expiration returns an HTTP 400 with a descriptive error.

#### Seam 2: Ads Module View State & Prerequisite Seam (Highest UI Seam)
- **Location**: The Ads Module Page Component (`/ads` or `/dashboard/ads`).
- **Inputs**: Mock tenant sessions with various credential states:
  - Case A: Neither WhatsApp nor Ads connected.
  - Case B: WhatsApp connected, Ads disconnected.
  - Case C: Ads connected, WhatsApp disconnected.
  - Case D: Both connected.
- **Verification**:
  - In Cases A and B: The Ads onboarding view is displayed with the "Connect Meta Ads" call to action.
  - In Case C: The Ads dashboard renders, but the Ad Creation Wizard alerts the user to link a WhatsApp phone number before publishing CTWA ads.
  - In Case D: The full Ads dashboard and Ad Creation Wizard are fully active.

---

## Out of Scope

1. **Ad Campaign Creation Orchestrator Internals**: The multi-step creation of ODAX campaigns, CTWA ad sets, and welcome message creatives is already implemented and remains unchanged.
2. **Meta Ads Billing & Payment Methods**: Management of credit cards, credit lines, and billing invoices within Meta Business Manager is handled directly by Meta.
3. **Non-WhatsApp Ad Objectives**: Creating lead ads with Facebook instant forms or driving traffic to external website landing pages is out of scope; all ads created in this module are Click to WhatsApp ads.
4. **WhatsApp Business Cloud API Webhook Ingestion**: Webhook handshake, payload HMAC verification, and inbound message processing remain solely within the WhatsApp module.

---

## Further Notes

- **Meta App Review & Permissions**:
  - In production multi-tenant environments, the Meta App must have approved Advanced Access for `ads_management`, `pages_manage_ads`, and `pages_read_engagement` to allow external business tenants to authenticate via OAuth.
  - In development and internal testing modes, developers and test users added to the Meta App in Meta App Dashboard can connect immediately without App Review approval.
- **Decoupled Settings UI**:
  - The manual input card for Meta Ads in the WhatsApp profile view will be streamlined or replaced with an indicator linking directly to the Ads module, consolidating all advertising configuration into the Ads module itself.
