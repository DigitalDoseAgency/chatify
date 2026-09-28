# 04: WhatsApp Health and Webhook Diagnostic Dashboard Panel

**What to build:** In the WhatsApp settings dashboard, administrators and tenants have access to an interactive Health & Diagnostic panel that checks the complete inbound messaging chain in real time: WABA Subscription status (`subscribed_apps`), Phone Number Cloud API status (`CONNECTED`, `UNVERIFIED`, `PENDING`), legacy phone webhook overrides (`override_callback_uri`), and App Mode status (Live vs Development). If a WABA is unsubscribed or an override is detected, a one-click "Repair Subscription" action resolves the issue immediately.

**Blocked by:** 02 (Unmapped Inbound Payload Telemetry), 03 (Automated WABA Webhook Subscription Engine)

**Status:** resolved

- [x] An API endpoint or server action runs a preflight diagnostic check for the authenticated tenant's credentials.
- [x] Diagnostic check queries:
  - WABA subscription status (`GET /{WABA_ID}/subscribed_apps`).
  - Phone number registration status (`GET /{PHONE_NUMBER_ID}?fields=status,code_verification_status`).
  - Phone-level webhook override (`GET /{PHONE_NUMBER_ID}?fields=webhook_configuration`).
- [x] The Settings / WhatsApp Credentials UI renders a visual diagnostic card with green/amber/red status badges for each component.
- [x] If the WABA is not subscribed, a prominent "Repair Webhook Subscription" button calls the repair action and refreshes the badge to green upon success.
- [x] If the Meta App is detected in Development Mode, an informative advisory reminds the user that external numbers are blocked until the app is made Live.
- [x] If a legacy third-party `override_callback_uri` is detected on the phone number, the panel alerts the user and provides a button to clear the override.
