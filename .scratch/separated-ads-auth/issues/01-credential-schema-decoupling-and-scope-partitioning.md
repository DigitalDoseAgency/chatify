# 01: Credential Schema Decoupling & OAuth Scope Partitioning

**What to build:**
Decouple the tenant credentials database layer and the OAuth permission scope configuration so that Meta Ads credentials can be stored, updated, and queried independently of WhatsApp credentials. Make WhatsApp-specific fields nullable in the persistence model so a business tenant can authenticate and link an advertising account without needing a pre-existing WhatsApp Business Account (WABA) or sender phone number. Separate the default Meta OAuth scope definitions into distinct, purpose-specific sets: a WhatsApp messaging scope set and an advertising-only scope set.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] WhatsApp-specific fields in the business credentials database schema (WABA ID, Phone Number ID, Access Token) are modified to be nullable, allowing standalone Ads credentials to be persisted.
- [x] Database helper queries allow creating or updating a business tenant's Meta Ads credentials (ad account ID, Facebook Page ID, Meta dataset ID, dedicated ads access token) without requiring pre-existing WhatsApp credentials.
- [x] Centralized OAuth scope constants are partitioned into dedicated sets: WhatsApp scopes (`whatsapp_business_management`, `whatsapp_business_messaging`, `public_profile`) and Ads scopes (`ads_management`, `ads_read`, `pages_manage_ads`, `pages_read_engagement`).
- [x] Existing WhatsApp-related queries and webhook lookups continue to function without regression when WhatsApp credentials exist.
- [x] Automated database and query tests verify that a business tenant can store standalone Ads credentials, standalone WhatsApp credentials, or both concurrently.
