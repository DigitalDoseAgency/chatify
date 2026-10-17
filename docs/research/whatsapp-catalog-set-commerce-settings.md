# WhatsApp Business Catalog: Set Commerce Settings Guide
**Target System:** WhatsApp SaaS Portal (Graph API v26.0)  
**Primary Source:** Official Meta Graph API, WhatsApp Business Platform (Cloud API & Business Management API)  
**Topic:** Catalog Set Commerce Settings (`whatsapp_commerce_settings`)  
**Status:** Complete Technical Research & Implementation Specification  

---

## Executive Summary

In Meta's WhatsApp Business Platform, **Commerce Settings** govern how end-customers discover, browse, and order from a merchant's product catalog within the WhatsApp native client. While a catalog is associated with a WhatsApp Business Account (WABA), the actual customer-facing storefront and cart interactions are configured on a **per-phone-number basis** using the `whatsapp_commerce_settings` edge of the Meta Graph API.

In **Graph API v26.0**, Meta provides two fundamental controls:
1. **`is_catalog_visible`** (Storefront Visibility): Controls whether the shopping bag storefront icon appears in chat headers and on the business profile, and whether direct `wa.me/c/<phone_number>` links work.
2. **`is_cart_enabled`** (Shopping Cart & Ordering): Controls whether customers see the cart icon, can add multiple items to a cart, and can dispatch native WhatsApp `order` messages.

This document contains primary-source research from official Meta developer documentation, exact HTTP request/response specifications for Graph API v26.0, required OAuth permissions, customer client UX implications, error handling, and the end-to-end implementation architecture for this repository.

---

## 1. Primary Source Documentation & Endpoints Index

All technical specifications in this guide originate from official Meta developer documentation:

* **Official Meta Guide**: [WhatsApp Business Platform > Cloud API > Guides > Set Commerce Settings](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/set-commerce-settings) / [Business Messaging > Catalogs Overview](https://developers.facebook.com/docs/business-messaging/whatsapp/catalogs/catalogs-overview)
* **Official API Reference**: [WhatsApp Business Platform > Cloud API Reference > WhatsApp Commerce Settings](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/whatsapp-commerce-settings)
* **WABA Catalog Association**: [WhatsApp Business Management API > Manage Catalogs](https://developers.facebook.com/docs/whatsapp/business-management-api/manage-catalogs)
* **Interactive Messages & Orders**: [WhatsApp Cloud API > Guides > Interactive Messages (SPM/MPM)](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages#interactive-messages)

### Summary of Graph API v26.0 Endpoints

| Action | HTTP Method | Endpoint | Required OAuth Permission |
| :--- | :--- | :--- | :--- |
| **Get Commerce Settings** | `GET` | `/v26.0/{phone-number-id}/whatsapp_commerce_settings` | `whatsapp_business_management` |
| **Set / Update Commerce Settings** | `POST` | `/v26.0/{phone-number-id}/whatsapp_commerce_settings` | `whatsapp_business_management` |
| **Inspect WABA Attached Catalog** | `GET` | `/v26.0/{waba-id}/product_catalogs` | `whatsapp_business_management`, `catalog_management` |
| **Attach Catalog to WABA** | `POST` | `/v26.0/{waba-id}/product_catalogs` | `whatsapp_business_management`, `catalog_management` |
| **Detach Catalog from WABA** | `DELETE` | `/v26.0/{waba-id}/product_catalogs?catalog_id={id}` | `whatsapp_business_management`, `catalog_management` |

---

## 2. Meta Asset Hierarchy & Architectural Relationship

To properly implement commerce settings, it is essential to understand where `whatsapp_commerce_settings` resides in Meta's asset hierarchy:

```
Meta Business Portfolio (Business Manager ID)
 ├── Product Catalogs (owned_product_catalogs / client_product_catalogs)
 └── WhatsApp Business Account (WABA ID)
      ├── Attached Product Catalog (Max: 1 active catalog per WABA)
      └── Verified Phone Numbers (phone_number_id)
           └── whatsapp_commerce_settings  <--- CONFIGURED HERE (Per Phone Number)
                ├── is_catalog_visible (Storefront bag icon, Profile preview)
                └── is_cart_enabled    (Cart header icon, "Add to Cart" button, Order webhook)
```

### Key Architectural Rules:
1. **Configured on Phone Number, Not WABA**: While catalogs are attached at the WABA level (`/{waba-id}/product_catalogs`), commerce settings are managed per individual phone number (`/{phone-number-id}/whatsapp_commerce_settings`).
2. **Multi-Number Flexibility**: A business with multiple phone numbers under the same WABA (e.g., a "Sales & Orders" number and a "Customer Support" number) can enable catalog visibility and cart on the sales line, while disabling them on the support line.
3. **Prerequisite Catalog Dependency**: Setting `is_catalog_visible=true` requires an active, approved catalog linked to the parent WABA. If no catalog is linked, customers navigating to the storefront will encounter an empty or invalid state, and template/message sending will fail.

---

## 3. Parameter Specifications & Client UX Impact

Meta Graph API v26.0 exposes two boolean flags on the `whatsapp_commerce_settings` node:

### 3.1 `is_catalog_visible` (Storefront Visibility)

* **Data Type:** `boolean`
* **Default Value:** `false` (catalog is hidden by default upon number registration)
* **Scope:** Controls the public visibility of the catalog on the WhatsApp client.

| State | Customer Experience in WhatsApp |
| :--- | :--- |
| **`true` (Enabled)** | • **Storefront Icon**: A shopping bag icon appears in the top chat header next to the call button.<br>• **Business Profile**: A "Catalog" section with item previews appears on the business contact card.<br>• **Direct Links**: `https://wa.me/c/<phone_number>` links open the merchant's full catalog.<br>• **Message Buttons**: "View catalog" buttons inside catalog messages open the inventory list seamlessly. |
| **`false` (Disabled)** | • **Storefront Icon**: Hidden from the top chat bar.<br>• **Business Profile**: The Catalog preview section is hidden.<br>• **Direct Links**: Clicking `wa.me/c/<phone_number>` displays an **"Invalid catalog link"** error to the customer.<br>• **Message Buttons**: Tapping "View catalog" prompts an error saying the catalog is unavailable. |

> [!NOTE]
> Even if `is_catalog_visible` is `false`, businesses can still send Single-Product Messages (SPM) and Multi-Product Messages (MPM) directly to customers. However, customers will not be able to browse the entire storefront on their own.

---

### 3.2 `is_cart_enabled` (Shopping Cart & In-Chat Ordering)

* **Data Type:** `boolean`
* **Default Value:** `true` (shopping cart is enabled by default)
* **Scope:** Controls whether shopping cart buttons and cart submission flows are active.

| State | Customer Experience in WhatsApp |
| :--- | :--- |
| **`true` (Enabled)** | • **Cart Icon**: A shopping cart icon appears in the chat header, inside product detail pages (PDP), and in catalog views.<br>• **"Add to Cart" Button**: Displayed on every approved product card.<br>• **Cart Management**: Customers can increment quantities, inspect line-item totals, and add multiple products from the catalog.<br>• **In-Chat Checkout**: The customer taps "Send Cart", which delivers an interactive `order` message to the business and fires the inbound `messages` webhook (`type: "order"`). |
| **`false` (Disabled)** | • **Cart Icon**: Completely hidden across all views in WhatsApp.<br>• **Action Replacement**: The "Add to Cart" button is replaced by a **"Message Business"** button.<br>• **Customer Flow**: Customers cannot build a multi-item cart. Tapping "Message Business" quotes the product in a standard text chat, allowing the agent to converse manually.<br>• **Orders**: No inbound `order` webhooks are generated. |

---

## 4. Graph API v26.0 Technical Specification

### 4.1 Authentication & Permissions
All calls require an access token with the following OAuth scopes:
* **`whatsapp_business_management`**: Required to read and update commerce settings.
* **`catalog_management`**: Required to associate, verify, and mutate product items in the catalog.
* **Access Level**: In production for multi-tenant SaaS / BSPs, `whatsapp_business_management` requires **Advanced Access** via Meta App Review.

---

### 4.2 Get Commerce Settings (`GET`)

Retrieves the current commerce configuration for a given WhatsApp business phone number.

#### HTTP Request
```http
GET /v26.0/{phone-number-id}/whatsapp_commerce_settings HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer {ACCESS_TOKEN}
Accept: application/json
```

#### cURL Example
```bash
curl -X GET "https://graph.facebook.com/v26.0/106850078877666/whatsapp_commerce_settings" \
  -H "Authorization: Bearer EAAJB..." \
  -H "Accept: application/json"
```

#### Success Response (HTTP 200 OK)
Meta returns a JSON object with a `data` array containing the settings record:
```json
{
  "data": [
    {
      "id": "106850078877666",
      "is_cart_enabled": true,
      "is_catalog_visible": true
    }
  ]
}
```

> [!IMPORTANT]
> The `id` returned inside the `data` array is the `phone-number-id` or the internal Meta commerce settings node ID. If commerce settings have never been customized, Meta returns default values (`is_cart_enabled: true`, `is_catalog_visible: false`).

---

### 4.3 Set / Update Commerce Settings (`POST`)

Updates one or both commerce flags for a specific phone number.

#### HTTP Request
Meta accepts parameters as URL query parameters or `application/x-www-form-urlencoded` form data.

```http
POST /v26.0/{phone-number-id}/whatsapp_commerce_settings?is_cart_enabled={boolean}&is_catalog_visible={boolean} HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer {ACCESS_TOKEN}
Accept: application/json
```

#### Supported Request Parameters
| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `is_cart_enabled` | `boolean` (`true` \| `false`) | Optional | Set to `true` to enable cart and checkout; `false` to disable. |
| `is_catalog_visible` | `boolean` (`true` \| `false`) | Optional | Set to `true` to display catalog storefront icon; `false` to hide. |

#### cURL Examples

**1. Enable Both Storefront & Shopping Cart:**
```bash
curl -X POST "https://graph.facebook.com/v26.0/106850078877666/whatsapp_commerce_settings?is_catalog_visible=true&is_cart_enabled=true" \
  -H "Authorization: Bearer EAAJB..." \
  -H "Accept: application/json"
```

**2. Turn Off Shopping Cart (Catalog Browsing Only, Inquiry-Based Mode):**
```bash
curl -X POST "https://graph.facebook.com/v26.0/106850078877666/whatsapp_commerce_settings?is_cart_enabled=false" \
  -H "Authorization: Bearer EAAJB..." \
  -H "Accept: application/json"
```

**3. Completely Hide Storefront (Direct Messaging Only):**
```bash
curl -X POST "https://graph.facebook.com/v26.0/106850078877666/whatsapp_commerce_settings?is_catalog_visible=false" \
  -H "Authorization: Bearer EAAJB..." \
  -H "Accept: application/json"
```

#### Success Response (HTTP 200 OK)
```json
{
  "success": true
}
```

---

## 5. Error Handling, Edge Cases & Troubleshooting

### 5.1 Common Graph API Errors

#### 1. Missing Permission (`whatsapp_business_management`)
* **HTTP Code:** `403 Forbidden` / `400 Bad Request`
* **Response Body:**
  ```json
  {
    "error": {
      "message": "(#200) Requires whatsapp_business_management permission to access this endpoint",
      "type": "OAuthException",
      "code": 200,
      "fbtrace_id": "ABc123DeF456"
    }
  }
  ```
* **Resolution:** Re-authenticate the tenant using Embedded Signup or OAuth dialog ensuring `whatsapp_business_management` is requested and granted.

#### 2. Invalid Parameter Type
* **HTTP Code:** `400 Bad Request`
* **Response Body:**
  ```json
  {
    "error": {
      "message": "(#100) Param is_catalog_visible must be a boolean",
      "type": "OAuthException",
      "code": 100,
      "fbtrace_id": "XYZ789"
    }
  }
  ```
* **Resolution:** Ensure values are strictly formatted as `"true"` or `"false"` strings when constructing query parameters.

#### 3. Attempting to Enable Visibility with No Connected Catalog
* **Symptom:** Setting `is_catalog_visible=true` succeeds on the API, but customers tapping the storefront receive an *"Invalid catalog link"* or empty catalog screen.
* **Cause:** The parent WABA (`/{waba-id}/product_catalogs`) has no catalog linked, or the linked catalog contains 0 approved items.
* **Resolution:** Enforce a validation check in the application layer: before permitting `is_catalog_visible=true`, verify that `GET /{waba-id}/product_catalogs` returns an active catalog ID.

#### 4. Multiple Phone Numbers under Single WABA
* **Symptom:** Merchant switches catalog, but only one phone number updates.
* **Cause:** Commerce settings are scoped to individual `phone_number_id`s, not the WABA.
* **Resolution:** When switching catalogs or updating global commerce preferences, query `GET /{waba-id}/phone_numbers` and loop through all verified phone numbers to synchronize commerce settings uniformly.

---

## 6. Downstream Integration: Orders & Webhooks

When `is_cart_enabled` is set to `true`, customers can assemble items and submit their cart. Meta delivers this via an inbound webhook event:

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "987654321098765",
      "changes": [
        {
          "field": "messages",
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15550269874",
              "phone_number_id": "106850078877666"
            },
            "contacts": [
              {
                "profile": { "name": "Jane Doe" },
                "wa_id": "14155552671"
              }
            ],
            "messages": [
              {
                "from": "14155552671",
                "id": "wamid.HBgLM...",
                "timestamp": "1773489000",
                "type": "order",
                "order": {
                  "catalog_id": "100200300400500",
                  "text": "Please deliver after 3 PM.",
                  "product_items": [
                    {
                      "product_retailer_id": "SKU-PRO-001",
                      "quantity": 2,
                      "item_price": 129.99,
                      "currency": "USD"
                    }
                  ]
                }
              }
            ]
          }
        }
      ]
    }
  ]
}
```

* If `is_cart_enabled` is set to `false`, the customer client never presents the cart UI, preventing `type: "order"` messages from being sent. Customers can only send standard chat inquiries.

---

## 7. Recommended Implementation Architecture for WhatsApp Portal

### 7.1 Database Schema
The tenant's commerce settings state is tracked in PostgreSQL via Drizzle ORM in `business_credentials`:

```typescript
// lib/db/schema/credentials.ts
export const businessCredentials = pgTable("business_credentials", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  wabaId: varchar("waba_id", { length: 255 }),
  phoneNumberId: varchar("phone_number_id", { length: 255 }),
  accessToken: text("access_token"),
  selectedCatalogId: varchar("selected_catalog_id", { length: 255 }),
  
  // WhatsApp Commerce Settings
  isCartEnabled: boolean("is_cart_enabled").default(true).notNull(),
  isCatalogVisible: boolean("is_catalog_visible").default(true).notNull(),

  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});
```

---

### 7.2 Backend Client Module (`lib/meta/catalog.ts`)

```typescript
export interface MetaCommerceSettings {
  is_cart_enabled: boolean;
  is_catalog_visible: boolean;
}

/**
 * Retrieve WhatsApp commerce settings for a phone number
 */
export async function getWhatsAppCommerceSettings(
  phoneNumberId: string,
  accessToken: string
): Promise<MetaCommerceSettings> {
  const url = `https://graph.facebook.com/v26.0/${phoneNumberId}/whatsapp_commerce_settings?access_token=${encodeURIComponent(
    accessToken
  )}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const json = await res.json();

  if (res.ok && Array.isArray(json.data) && json.data.length > 0) {
    const settings = json.data[0];
    return {
      is_cart_enabled: Boolean(settings.is_cart_enabled),
      is_catalog_visible: Boolean(settings.is_catalog_visible),
    };
  }

  // Fallback defaults according to Meta specification
  return { is_cart_enabled: true, is_catalog_visible: false };
}

/**
 * Set WhatsApp commerce settings for a phone number
 */
export async function updateWhatsAppCommerceSettings(
  phoneNumberId: string,
  settings: Partial<MetaCommerceSettings>,
  accessToken: string
): Promise<{ success: boolean }> {
  const params = new URLSearchParams();
  if (settings.is_cart_enabled !== undefined) {
    params.set("is_cart_enabled", String(settings.is_cart_enabled));
  }
  if (settings.is_catalog_visible !== undefined) {
    params.set("is_catalog_visible", String(settings.is_catalog_visible));
  }

  const url = `https://graph.facebook.com/v26.0/${phoneNumberId}/whatsapp_commerce_settings?${params.toString()}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(
      json.error?.message || `Failed to update commerce settings for phone ${phoneNumberId}`
    );
  }

  return { success: true };
}
```

---

### 7.3 API Route Handler (`app/api/catalogs/commerce-settings/route.ts`)

* **`GET /api/catalogs/commerce-settings`**: Fetches real-time settings from Meta Graph API v26.0, synchronizes local DB state, and returns configuration to frontend.
* **`POST /api/catalogs/commerce-settings`**:
  1. Validates that user has configured WABA credentials and connected phone number.
  2. If `is_catalog_visible: true` is requested, validates that `selectedCatalogId` or a connected catalog exists.
  3. Sends `POST /v26.0/{phoneNumberId}/whatsapp_commerce_settings`.
  4. Updates local DB record in `business_credentials`.
  5. Returns updated status.

---

### 7.4 Frontend UI Component (`components/catalogs/CommerceSettingsCard.tsx`)

The UI should present an intuitive control card inside the Catalog Management area (`/catalog` or `/settings/whatsapp`):

1. **Storefront Visibility Toggle (`is_catalog_visible`)**:
   * Label: *"WhatsApp Catalog Storefront"*
   * Description: *"Display the storefront shopping bag icon in WhatsApp chats and showcase your catalog on your WhatsApp business profile."*
   * Warning badge if no catalog is currently connected to the WABA.
2. **Shopping Cart & Checkout Toggle (`is_cart_enabled`)**:
   * Label: *"In-Chat Shopping Cart"*
   * Description: *"Allow customers to add multiple products to a shopping cart and send native orders directly inside WhatsApp. When turned off, customers will see a 'Message Business' button."*
3. **Interactive Mobile Simulator**:
   * Visual preview showing the WhatsApp chat header and profile card updating in real time as the merchant toggles the switches.

---

## 8. Verification & Test Plan

### 8.1 Automated Test Verification
Automated test suites verify:
1. `GET /v26.0/{phone_number_id}/whatsapp_commerce_settings` correctly parses the `data[0]` response.
2. `POST /v26.0/{phone_number_id}/whatsapp_commerce_settings` passes parameters as valid boolean query strings.
3. Fallback logic preserves database state if Meta is temporarily unavailable.
4. Atomic catalog switcher (`switchWabaCatalog`) automatically syncs commerce settings across all verified phone numbers under the WABA.

### 8.2 End-to-End Live Check
```bash
# 1. Verify Current Settings
curl -X GET "https://graph.facebook.com/v26.0/$PHONE_NUMBER_ID/whatsapp_commerce_settings" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

# 2. Enable Storefront and Cart
curl -X POST "https://graph.facebook.com/v26.0/$PHONE_NUMBER_ID/whatsapp_commerce_settings?is_catalog_visible=true&is_cart_enabled=true" \
  -H "Authorization: Bearer $ACCESS_TOKEN"

# 3. Verify WhatsApp Client Appearance
# - Check Business Profile in WhatsApp: Storefront icon and Catalog should be visible
# - Check Product Details: "Add to Cart" button should be present
```

---

## 9. References & Canonical Source URLs

1. Meta for Developers: [Set Commerce Settings](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/set-commerce-settings)
2. Meta Graph API Reference: [WhatsApp Commerce Settings Node](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/whatsapp-commerce-settings)
3. Meta for Developers: [WhatsApp Catalogs Overview & Messages](https://developers.facebook.com/docs/business-messaging/whatsapp/catalogs/catalogs-overview)
4. Meta for Developers: [Manage Product Catalogs with WhatsApp Business Management API](https://developers.facebook.com/docs/whatsapp/business-management-api/manage-catalogs)
5. Repository Implementation Files:
   * [lib/meta/catalog.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/meta/catalog.ts)
   * [app/api/catalogs/commerce-settings/route.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/catalogs/commerce-settings/route.ts)
   * [lib/db/queries/business-credentials.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/queries/business-credentials.ts)
   * [tests/meta/catalog-crud-and-switching.test.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/tests/meta/catalog-crud-and-switching.test.ts)
