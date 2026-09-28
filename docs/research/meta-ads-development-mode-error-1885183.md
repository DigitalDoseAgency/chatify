# Meta Marketing API Research: Resolving Error 1885183 (App in Development Mode)

## 1. Executive Summary

When creating an ad creative using the Meta Marketing API (`POST /act_<AD_ACCOUNT_ID>/adcreatives`) with an inline `object_story_spec`, Meta returns the following OAuth error if the Meta App is in **Development Mode**:

```json
{
  "message": "Invalid parameter",
  "type": "OAuthException",
  "code": 100,
  "error_subcode": 1885183,
  "is_transient": false,
  "error_user_title": "Ads creative post was created by an app that is in development mode",
  "error_user_msg": "Ads creative post was created by an app that is in development mode. It must be in public to create this ad.",
  "fbtrace_id": "AHKIqeqOYFhF2-wf9XOnQmm"
}
```

This document investigates the root cause against official Meta documentation and provides primary-source actionable solutions for creating and testing ads.

---

## 2. Root Cause Analysis

### How Meta Ad Creative Creation Works Under the Hood
1. When calling `POST /act_<AD_ACCOUNT_ID>/adcreatives` with `object_story_spec` (e.g. `link_data` containing `page_welcome_message` for Click-to-WhatsApp ads), Meta generates an **unpublished Page Post** (commonly referred to as a "dark post") on behalf of the application on the specified Facebook Page.
2. Under Meta Platform Policy, any post created by an app in **Development Mode** is treated as a private development artifact and is restricted to visibility by users with an App Role (Admins, Developers, Testers).
3. The Meta Ads delivery engine requires that all ad creative posts be **publicly deliverable** to Facebook and Instagram users in the target audience.
4. Because a Development Mode app cannot create a public-facing Page post, Meta's Ads Integrity Guardrail rejects the creative with **Error 100, Subcode 1885183**.

---

## 3. Official Meta Solutions

### Solution 1: Switch the Meta App from Development Mode to Live Mode (Recommended)

This is the standard, official resolution documented by Meta for apps managing marketing campaigns.

#### Crucial Myth: "Does Live Mode Require Meta App Review?"
**NO, not for managing your own business assets.**
- **Standard Access / Limited Access Tier**: When you create a Meta App and add the **Marketing API** product, your app is automatically granted **Standard Access** (now known as the *Marketing API Limited Access Tier*).
- Standard Access allows **full management of Ad Accounts, Facebook Pages, and WhatsApp Business Numbers** that belong to your own Meta Business Portfolio (via System User tokens or Business Admin tokens).
- **Advanced Access / App Review** is **only** required if you intend to offer public multi-tenant OAuth login to third-party businesses outside your Meta Business Manager.

#### Steps to Switch to Live Mode:
1. Open the [Meta App Dashboard](https://developers.facebook.com/apps).
2. Select your App.
3. In the left sidebar, navigate to **App Settings** -> **Basic**:
   - Provide a valid **Privacy Policy URL** (Meta will test this URL; it must return HTTP `200 OK`).
   - Select an **App Category** (e.g., *Business and Pages* or *Utility*).
   - Provide a contact email.
4. In the top navbar, toggle the switch from **In development** to **Live**.
5. Save changes.
6. Once Live, `POST /act_<AD_ACCOUNT_ID>/adcreatives` will successfully publish the inline creative posts without subcode 1885183.

---

### Solution 2: Use an Existing Public Page Post via `object_story_id` (If App Must Remain in Dev Mode)

If company policy strictly forbids putting the Meta App in Live Mode during staging, you can avoid inline post creation by referencing an already-published public Page post.

#### Implementation:
1. Create and publish a post manually on your Facebook Page using the Facebook Page interface or Meta Business Suite.
2. Note the post ID. The post identifier format is `<PAGE_ID>_<POST_ID>`.
3. In your `AdCreative` payload, specify `object_story_id` instead of `object_story_spec`:

```json
{
  "name": "Campaign Ad Creative",
  "object_story_id": "123456789012345_987654321098765"
}
```

*Trade-off for Click-to-WhatsApp*: When using `object_story_id`, the post uses the standard timeline post content, whereas `object_story_spec.link_data` allows dynamic inline `page_welcome_message` (autofill greeting & icebreakers). Therefore, **Solution 1** is strongly recommended for full CTWA functionality.

---

### Solution 3: Verify Business Asset & App Role Permissions

When testing in development or live mode, ensure the token's identity has proper authorization across all 3 Meta asset layers:

1. **Meta App Role**:
   - Go to **App Dashboard** -> **Roles** -> **Roles**.
   - Ensure the user or System User is added as an **Administrator** or **Developer**.
2. **Business Portfolio System User**:
   - Go to **Meta Business Settings** -> **System Users**.
   - Assign the System User permissions:
     - **Pages**: Full Control / Create Ads (`pages_manage_ads`, `pages_read_engagement`).
     - **Ad Accounts**: Manage Campaigns (`ads_management`).
     - **WhatsApp Business Accounts**: Manage WhatsApp Account.
3. **Facebook Page <-> WhatsApp Linkage**:
   - In Meta Business Suite -> **Page Settings** -> **Linked Accounts** -> **WhatsApp**, verify the WhatsApp phone number is connected to the Facebook Page.

---

## 4. Summary Matrix

| Approach | App Mode | App Review Required? | Supports Custom CTWA Welcome Messages? | Solves Error 1885183? |
| :--- | :--- | :--- | :--- | :--- |
| **Switch App to Live Mode (Standard Access)** | **Live** | **No** (for own business assets) | **Yes (Full Support)** | **Yes (100% Solved)** |
| **Promote Existing Page Post (`object_story_id`)** | **Development** | **No** | **Partial** (timeline post format) | **Yes** |
| **Inline Creative (`object_story_spec`) in Dev Mode** | **Development** | N/A | Yes | **Fails with 1885183** |

---

## 5. Primary Source References
- [Meta Marketing API: AdCreative Reference (`object_story_spec` vs `object_story_id`)](https://developers.facebook.com/docs/marketing-api/reference/ad-creative)
- [Meta App Development: Access Levels & App Review Overview](https://developers.facebook.com/docs/development/create-an-app/access-levels)
- [Meta Marketing API: Access Tiers and Rate Limits](https://developers.facebook.com/docs/marketing-api/access-levels)
- [Meta Graph API Error Handling Guide: OAuthException 100 / Subcode 1885183](https://developers.facebook.com/docs/graph-api/guides/error-handling)
