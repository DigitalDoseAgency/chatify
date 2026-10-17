# WhatsApp Business Authentication & OTP Message Templates Integration Guide
**Target System:** WhatsApp Cloud Portal & Meta Graph API v26.0  
**Primary Source:** Official Meta Graph API, WhatsApp Business Platform Documentation & Developer Guides  
**Status:** Comprehensive Technical Research & Architecture Specification  

---

## Executive Summary

WhatsApp Business Platform enables enterprises to deliver high-security One-Time Passwords (OTPs), authentication codes, and account recovery credentials using **Authentication Message Templates**. 

Unlike Marketing and Utility templates, Meta enforces **strict algorithmic guardrails and pre-defined formats** on Authentication templates:
1. **Zero Custom Body Text**: Arbitrary marketing slogans, personalized greetings, emojis, or media are strictly prohibited. The body follows a fixed Meta-controlled pattern: `{{1}} is your verification code.`
2. **Security Recommendation Control**: A native boolean flag (`add_security_recommendation: true`) appends Meta's standardized security disclaimer: *"For your security, do not share this code."*
3. **Automated Expiration Footer**: A numerical parameter (`code_expiration_minutes: 1..90`) automatically generates the standardized expiry notice: *"This code expires in <NUM_MINUTES> minutes."* Custom footer text is rejected.
4. **No Headers**: Headers (`TEXT`, `IMAGE`, `VIDEO`, `DOCUMENT`, `LOCATION`) are strictly forbidden. Including a header causes immediate Graph API rejection (`Error 100`).
5. **Three Distinct OTP Interaction Types**:
   - **`COPY_CODE`**: Copies the verification code directly to the user's system clipboard upon tapping the button. Universally supported on all devices (iOS, Android, Web, Desktop).
   - **`ONE_TAP`**: Initiates a cryptographic app-to-app handshake with an Android application using Meta's OTP Android SDK. Automatically presents an autofill dialog. Falls back to a copy button on iOS or ineligible devices.
   - **`ZERO_TAP`**: Delivers the OTP silently via background broadcast receiver without requiring any manual tap in WhatsApp, populating the app directly. Falls back to One-Tap or Copy-Code if background broadcast fails or terms are unaccepted.
6. **Message Delivery TTL**: Configurable delivery time-to-live (`message_send_ttl_seconds`), dropping stale OTPs (e.g. after 300 seconds) if the recipient's handset was offline.

---

## 1. Meta Graph API Endpoints & Specification

### 1.1 Endpoint
```http
POST https://graph.facebook.com/v26.0/{whatsapp_business_account_id}/message_templates
Content-Type: application/json
Authorization: Bearer {waba_system_user_token}
```

### 1.2 Permissions Required
- `whatsapp_business_management`: Create, modify, and delete message templates.
- `whatsapp_business_messaging`: Dispatch approved templates to recipients.

---

## 2. The Three OTP Authentication Template Types

Meta WhatsApp Business Platform recognizes three canonical OTP configurations:

### 2.1 Type 1: Copy Code (`COPY_CODE`)
* **Primary Target:** Universal compatibility (iOS, Android, Desktop, Web).
* **Behavior:** When the customer taps the button, WhatsApp copies the code to the operating system's clipboard and displays a native toast (*"Code copied to clipboard"*). On iOS 16+, keyboard quick-type suggestions can also detect the code from the notification payload.
* **Component Payload:**
```json
{
  "name": "auth_otp_copy_code",
  "language": "en_US",
  "category": "AUTHENTICATION",
  "message_send_ttl_seconds": 300,
  "components": [
    {
      "type": "BODY",
      "add_security_recommendation": true
    },
    {
      "type": "FOOTER",
      "code_expiration_minutes": 10
    },
    {
      "type": "BUTTONS",
      "buttons": [
        {
          "type": "OTP",
          "otp_type": "COPY_CODE",
          "text": "Copy Code"
        }
      ]
    }
  ]
}
```

### 2.2 Type 2: One-Tap Autofill (`ONE_TAP`)
* **Primary Target:** Native Android applications leveraging Meta's OTP Android SDK.
* **Behavior:** The button triggers an Android Intent that launches or wakes the destination application and supplies the OTP token directly into the app's verification form. If the user is on an iOS or desktop device, WhatsApp automatically renders the fallback `text` label ("Copy Code").
* **Requirements:**
  - `package_name`: The Android application package identifier (e.g., `com.company.app`).
  - `signature_hash`: The application's 11-character base64 public signing key hash (generated via keytool).
  - `autofill_text`: Label on the Android autofill button (e.g., "Autofill", max 25 characters).
  - `text`: Fallback button label (e.g., "Copy Code", max 25 characters).
* **Component Payload:**
```json
{
  "name": "auth_otp_one_tap",
  "language": "en_US",
  "category": "AUTHENTICATION",
  "message_send_ttl_seconds": 180,
  "components": [
    {
      "type": "BODY",
      "add_security_recommendation": true
    },
    {
      "type": "FOOTER",
      "code_expiration_minutes": 5
    },
    {
      "type": "BUTTONS",
      "buttons": [
        {
          "type": "OTP",
          "otp_type": "ONE_TAP",
          "text": "Copy Code",
          "autofill_text": "Autofill",
          "package_name": "com.company.app",
          "signature_hash": "4f8a9b2c3d1"
        }
      ]
    }
  ]
}
```

### 2.3 Type 3: Zero-Tap Background Autofill (`ZERO_TAP`)
* **Primary Target:** Zero-friction Android app logins.
* **Behavior:** The OTP token is broadcast directly to the Android app in the background without requiring the user to tap any button inside WhatsApp. If the background handshake cannot be completed (e.g., non-Android, signature mismatch, battery saver restriction), WhatsApp gracefully reveals the One-Tap or Copy-Code fallback buttons.
* **Requirements:**
  - `zero_tap_terms_accepted: true`: Mandatory explicit acceptance of Zero-Tap terms.
  - `supported_apps`: Array of allowed Android applications: `[{ package_name, signature_hash }]`.
  - `autofill_text`: Fallback one-tap button text.
  - `text`: Fallback copy code button text.
* **Component Payload:**
```json
{
  "name": "auth_otp_zero_tap",
  "language": "en_US",
  "category": "AUTHENTICATION",
  "message_send_ttl_seconds": 120,
  "components": [
    {
      "type": "BODY",
      "add_security_recommendation": true
    },
    {
      "type": "FOOTER",
      "code_expiration_minutes": 5
    },
    {
      "type": "BUTTONS",
      "buttons": [
        {
          "type": "OTP",
          "otp_type": "ZERO_TAP",
          "text": "Copy Code",
          "autofill_text": "Autofill",
          "zero_tap_terms_accepted": true,
          "supported_apps": [
            {
              "package_name": "com.company.app",
              "signature_hash": "4f8a9b2c3d1"
            }
          ]
        }
      ]
    }
  ]
}
```

---

## 3. Meta Validation Rules & Constraint Matrix

| Component | Marketing / Utility | Authentication (OTP) | Meta API Error If Violated |
| :--- | :--- | :--- | :--- |
| **HEADER** | Text, Image, Video, Doc, Location | **STRICTLY PROHIBITED** | `Header is not allowed for authentication templates.` |
| **BODY** | Freeform text up to 1024 chars with {{1}} | **Fixed structure**. `add_security_recommendation: boolean` | `Custom text is not supported for authentication body.` |
| **FOOTER** | Freeform text up to 60 chars | **Fixed structure**. `code_expiration_minutes: 1..90` | `Custom footer is not supported for authentication.` |
| **BUTTONS** | Up to 10 Quick Replies, URLs, Catalog | **Exactly 1 button of type `OTP`** | `Authentication template must have exactly 1 OTP button.` |
| **TTL** | Not applicable | `message_send_ttl_seconds`: 30..3600 | Invalid TTL parameter |
| **Media / URLs** | Allowed | **Prohibited** | Invalid component format |
| **Emojis** | Allowed | **Prohibited in body/footer** | Meta policy rejection |

---

## 4. Discovered Bugs in Existing Portal Module

During forensic inspection of `components/templates/CreateTemplateModal.tsx`, `lib/meta/templates.ts`, and `app/api/templates/route.ts`, the following regressions were identified:

1. **Incorrect Preset & Payload Format**:
   - The preset `otp_verification` in `CreateTemplateModal.tsx` constructed a standard text body (`"{{1}} is your one-time verification code..."`), a freeform footer (`"This code expires in 10 minutes."`), and button type `COPY_CODE`.
   - When submitted to Meta Graph API, Meta rejected the request because custom body and footer text are invalid for `category: "AUTHENTICATION"`.
2. **Missing OTP-Specific Fields**:
   - The template builder lacked controls for selecting OTP Type (`COPY_CODE`, `ONE_TAP`, `ZERO_TAP`), configuring `code_expiration_minutes`, setting `message_send_ttl_seconds`, and entering Android `package_name` / `signature_hash`.
3. **No Header Lockout on AUTHENTICATION**:
   - When a user switched category to `AUTHENTICATION`, the UI still permitted adding a Header (`TEXT`, `IMAGE`, etc.), which Meta rejects.
4. **Broken Message Preview in Cards & Simulator**:
   - `TemplateCard.tsx` and `TemplatePreviewModal.tsx` read `body?.text` to display previews. For authentic Meta authentication templates where `body.text` is omitted in favor of `add_security_recommendation`, the card displayed `"No message body defined"`.
5. **Backend Route Sanitization Gap**:
   - `app/api/templates/route.ts` validated `CATALOG` buttons but lacked an authentication validator, passing un-sanitized payloads to Meta that triggered API 400 errors.

---

## 5. Architectural Remediation Plan

1. **`lib/meta/templates.ts`**:
   - Extend `MetaTemplateButton` and `CreateTemplatePayload` with `otp_type`, `autofill_text`, `package_name`, `signature_hash`, `zero_tap_terms_accepted`, and `supported_apps`.
   - Add `getTemplatePreviewBodyText()` helper that dynamically generates the official WhatsApp OTP text for templates with category `AUTHENTICATION`.
   - Add template creation sanitizer in `createWabaTemplate()` enforcing Meta Authentication rules.
2. **`components/templates/CreateTemplateModal.tsx`**:
   - Implement dedicated **Authentication / OTP Configuration Mode** whenever `category === "AUTHENTICATION"` is selected.
   - Disable Header configuration with an alert explaining Meta's policy.
   - Provide visual selector for `COPY_CODE`, `ONE_TAP`, and `ZERO_TAP`.
   - Add inputs for `code_expiration_minutes`, `message_send_ttl_seconds`, Android package, signature hash, and Zero-Tap terms acceptance.
   - Update presets to include pre-configured Copy Code, One-Tap Autofill, and Zero-Tap Instant templates.
   - Update Live Phone Simulator to display authentic WhatsApp OTP bubbles and button interactions.
3. **`components/templates/TemplateCard.tsx` & `TemplatePreviewModal.tsx`**:
   - Use `getTemplatePreviewBodyText()` so OTP templates render high-fidelity verification messages.
   - Add full support for `OTP` buttons with type badges (`COPY_CODE`, `ONE_TAP`, `ZERO_TAP`) and interactive clipboard copy actions.
4. **`app/api/templates/route.ts`**:
   - Enforce rigorous server-side validation for `AUTHENTICATION` templates matching Meta v26.0 specifications.
