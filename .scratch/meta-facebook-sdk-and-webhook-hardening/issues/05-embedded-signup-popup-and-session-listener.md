# 05: In-Page WhatsApp Embedded Signup Flow with sessionInfoListener

**What to build:** The WhatsApp connection button triggers the official Meta Embedded Signup flow inside a focused popup dialog using `FB.login` rather than full-page redirects. A cross-origin window message listener (`sessionInfoListener`) captures the `WA_EMBEDDED_SIGNUP` event from `https://www.facebook.com`, extracts the exact `waba_id` and `phone_number_id` selected by the business, and cleanly coordinates state with the OAuth authorization code.

**Blocked by:** 04: Facebook JavaScript SDK Asynchronous Loader & Configuration Component

**Status:** resolved

- [x] Upgrade `ConnectWhatsAppButton` to invoke `window.FB.login` with `config_id` from `NEXT_PUBLIC_META_CONFIG_ID`, `response_type: "code"`, `override_default_response_type: true`, and `extras: { feature: "whatsapp_embedded_signup", sessionInfoVersion: "3" }`.
- [x] Implement `sessionInfoListener` via `window.addEventListener('message')` with strict validation verifying `event.origin` matches `https://www.facebook.com` or `https://web.facebook.com`.
- [x] Parse `WA_EMBEDDED_SIGNUP` events to capture `waba_id`, `phone_number_id`, and `current_step` when the user completes signup (`event === "FINISH"`).
- [x] Handle user cancellation (`event === "CANCEL"`) and error events gracefully, resetting button loading state and displaying clear user feedback.
- [x] Coordinate the asynchronous arrival of the authorization code from `FB.login` and the account metadata from `sessionInfoListener`, ensuring both are acquired before submitting to the backend.
- [x] Display responsive loading spinners and state transitions during popup interaction.
- [x] Unit tests verify message origin filtering, payload extraction, and race condition coordination.
