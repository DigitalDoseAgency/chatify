# 03: Automated WABA Webhook Subscription Engine

**What to build:** Whenever a business connects, updates, or synchronizes their WhatsApp Business credentials (WABA ID and System User Access Token), the platform automatically calls the Meta Graph API endpoint `POST /{WABA_ID}/subscribed_apps` to subscribe the WABA to the application. A diagnostic utility module provides functions to inspect subscription state (`GET /{WABA_ID}/subscribed_apps`) and trigger subscriptions on demand.

**Blocked by:** 01 (Resilient Webhook Security and Signature Sanitization)

**Status:** resolved

- [x] A dedicated Meta Graph API helper (`subscribeWabaToApp`) issues a `POST /{WABA_ID}/subscribed_apps` request using the tenant's access token.
- [x] A subscription status inspector (`checkWabaSubscriptionStatus`) issues a `GET /{WABA_ID}/subscribed_apps` request and parses the subscribed app list.
- [x] Saving or updating business credentials in the database automatically triggers `subscribeWabaToApp` in the background.
- [x] If the Graph API returns an error during subscription (e.g. invalid permissions or expired token), the error is surfaced in the credential sync response.
- [x] The subscription status (subscribed vs unsubscribed) is cached or stored with credentials for quick dashboard access.
- [x] Automated unit tests verify both successful and failed subscription flows using mock Meta Graph API responses.
