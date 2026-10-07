# WhatsApp Catalog Management & Meta Graph API Integration Guide

**Document Version:** 2.0  
**Target Graph API Version:** Meta Graph API `v26.0` (also compatible with `v24.0+`)  
**Applicability:** WhatsApp Business Platform (Cloud API & On-Premises), Meta Commerce Manager, Meta Marketing API  
**Status:** Approved Reference Specification for WhatsApp Catalog Selection, Product CRUD & App Permissions  

---

## 1. Executive Summary & Core Architecture

A WhatsApp Catalog allows businesses to showcase inventory, share products in conversations, and enable shopping carts inside WhatsApp. 

In Meta's architecture:
1. **Inventory is owned by Meta Commerce Manager / Product Catalog**: WhatsApp does not maintain its own separate product database. All items reside within a **Product Catalog** node under the Meta Business Portfolio.
2. **Catalog is linked to the WhatsApp Business Account (WABA)**: A WABA can be linked to **exactly ONE** active product catalog at a time.
3. **Commerce capabilities are enabled per phone number**: Once linked to the WABA, the storefront button and cart icon can be toggled on or off per phone number using the `whatsapp_commerce_settings` endpoint.
4. **Product CRUD is handled via Meta Catalog APIs**: Creating, updating, and deleting products is performed on the Catalog node directly (via `items_batch` or single product endpoints).
5. **Policy Review**: Every product submitted undergoes automated Meta Commerce Policy review before it is visible or sendable on WhatsApp.

### Entity Relationship Diagram

```
Meta Business Portfolio / Business Manager (business_id)
 ├── User / System User (Granted "Manage Catalog" & "Manage WABA" permissions)
 │
 ├── Product Catalogs (catalog_id)
 │    ├── Product Items (CRUD via /{catalog_id}/items_batch or /{catalog_id}/products)
 │    ├── Product Sets (Collections for Multi-Product Messages)
 │    └── Diagnostics (Policy approval status, errors, warnings)
 │
 └── WhatsApp Business Account (waba_id)
      ├── product_catalogs Edge [Associates catalog_id <-> waba_id (1 catalog limit)]
      │
      └── Phone Numbers (phone_number_id)
           ├── whatsapp_commerce_settings (is_cart_enabled, is_catalog_visible)
           ├── Interactive Messages (Catalog Messages, Single-Product, Multi-Product)
           └── Inbound Order Webhook (messages[] of type: "order")
```

---

## 2. Meta App Permissions & Requirements

To manage catalogs and link them to WhatsApp Business Accounts via the Meta Graph API, your Meta App, Access Tokens, and Business Portfolio must have specific permissions and access levels.

### 2.1 Required Meta App Permissions (Scopes)

| Permission Scope | Scope Purpose | Why It Is Required | Access Level Required |
|---|---|---|---|
| `catalog_management` | Create, read, update, and delete product catalogs, feeds, and catalog items. | Required for listing catalogs, reading products, and executing product CRUD (`items_batch`, `products`). | **Advanced Access** (for multi-tenant / client users). Standard Access works for app developers/testers. |
| `whatsapp_business_management` | Manage WhatsApp Business Account assets, phone settings, templates, and configurations. | Required to link/unlink catalogs to the WABA (`/{waba_id}/product_catalogs`) and toggle commerce settings (`/{phone_number_id}/whatsapp_commerce_settings`). | **Advanced Access** (via App Review) |
| `whatsapp_business_messaging` | Send messages and receive webhooks for WhatsApp Business accounts. | Required to send Single-Product Messages, Multi-Product Messages, Catalog Messages, and receive inbound order webhooks (`type: "order"`). | **Advanced Access** (via App Review) |
| `business_management` | Read and manage business assets and portfolios in Business Manager. | Required to list product catalogs owned by the business portfolio (`/{business_id}/owned_product_catalogs`). | **Advanced Access** (via App Review) |

> **Primary Source:** [Meta Permissions Reference](https://developers.facebook.com/docs/permissions/reference) and [Meta WhatsApp Business Management API](https://developers.facebook.com/docs/whatsapp/business-management-api/get-started)

---

### 2.2 Meta App Dashboard Configuration & App Review Lifecycle

1. **App Type**: The Meta App should be created as a **Business App** (`type: "BUSINESS"`).
2. **Products Added to App**:
   - **WhatsApp**: Add the WhatsApp product to configure Cloud API, webhooks, and phone numbers.
   - **Marketing API / Catalog API**: Enables catalog management endpoints and token scopes.
3. **App Review Requirements**:
   - **In Development Mode (Standard Access)**:
     - The app can only access WhatsApp Business Accounts and Catalogs that belong to users who are registered as **Admins, Developers, or Testers** in the Meta App Dashboard.
     - Does **not** require Meta App Review while testing in this sandbox environment.
   - **In Live Mode (Advanced Access)**:
     - **Mandatory App Review**: You must submit `catalog_management`, `whatsapp_business_management`, and `whatsapp_business_messaging` for App Review.
     - Review submission requires a screen recording (video walkthrough) demonstrating how the app connects the catalog and manages products, plus test credentials.
   - **Business Verification**:
     - The Meta Business Portfolio that owns the Meta App must complete **Meta Business Verification** (submitting official company incorporation certificates and verifying a business domain).
   - **Tech Provider Access Verification (For SaaS Platforms)**:
     - If you are building a multi-tenant platform where third-party clients log in and connect their own catalogs/WABAs, you must undergo **Access Verification** to be recognized as a Meta Tech Provider.

---

### 2.3 Business Portfolio & Access Token Permissions

Even with the correct app permissions, the **Access Token** passed to the Graph API must have the appropriate roles in the Meta Business Portfolio:

1. **Catalog Task Assignment**: The user or System User generating the token must be granted the **"Manage Catalog" (Full Control)** task on the specific Product Catalog in Meta Commerce Manager / Business Settings.
2. **WABA Task Assignment**: The user or System User must be granted **"Manage WhatsApp Business Account" (Full Control)** on the WABA.
3. **System User vs. User OAuth Token**:
   - For internal/single-tenant usage: Create a **System User** with Admin role in Meta Business Portfolio, assign both the Catalog and WABA to the System User, and generate a permanent 60-day or non-expiring System User Token with scopes `catalog_management,whatsapp_business_management,whatsapp_business_messaging,business_management`.
   - For multi-tenant / client-facing apps: Use **Meta Embedded Signup** or **Facebook Login for Business** requesting the scopes above, returning a User Access Token.

---

## 3. Catalog Selection & WABA Association Flow

In your application UI, the onboarding experience for users should follow this workflow:
1. List all available catalogs owned by the user's Business Portfolio.
2. Allow the user to select one catalog.
3. Check if the WABA already has a connected catalog.
4. Connect the selected catalog to the WABA.
5. Configure WhatsApp phone number commerce settings (enable storefront & cart).

---

### 3.1 Step 1: List Owned Catalogs for a Business Portfolio

Retrieve all product catalogs belonging to the business portfolio so the user can select one from a dropdown:

- **Method:** `GET`
- **Endpoint:** `https://graph.facebook.com/v26.0/{business_id}/owned_product_catalogs`
- **Query Parameters:** `fields=id,name,product_count,vertical&limit=100`

#### Example Request:
```bash
curl -X GET "https://graph.facebook.com/v26.0/{business_id}/owned_product_catalogs?fields=id,name,product_count,vertical&limit=100" \
  -H "Authorization: Bearer EAAB..."
```

#### Example Response:
```json
{
  "data": [
    {
      "id": "123456789012345",
      "name": "Electronics Main Catalog",
      "product_count": 45,
      "vertical": "commerce"
    },
    {
      "id": "987654321098765",
      "name": "Summer Fashion 2026",
      "product_count": 120,
      "vertical": "commerce"
    }
  ],
  "paging": {
    "cursors": {
      "before": "QVFIU...",
      "after": "QVFIU..."
    }
  }
}
```

> **Primary Source:** [Meta Graph API: Business Owned Product Catalogs](https://developers.facebook.com/docs/graph-api/reference/business/owned_product_catalogs)

---

### 3.2 Step 2: Check Currently Connected Catalogs for the WABA

Retrieve any catalogs already linked to the user's WhatsApp Business Account:

- **Method:** `GET`
- **Endpoint:** `https://graph.facebook.com/v26.0/{waba_id}/product_catalogs`
- **Query Parameters:** `fields=id,name,vertical`

#### Example Request:
```bash
curl -X GET "https://graph.facebook.com/v26.0/{waba_id}/product_catalogs?fields=id,name,vertical" \
  -H "Authorization: Bearer EAAB..."
```

#### Example Response:
```json
{
  "data": [
    {
      "id": "123456789012345",
      "name": "Electronics Main Catalog",
      "vertical": "commerce"
    }
  ]
}
```

> **Important Constraint:** Meta supports **only 1 catalog per WABA**. If a catalog is already linked, `data` contains 1 item. If none is linked, `data` is empty `[]`.

> **Primary Source:** [Meta Graph API: WABA Product Catalogs](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/product_catalogs)

---

### 3.3 Step 3: Link a Catalog to the WABA

When the user selects a catalog from the list and clicks **"Connect to WhatsApp"**:

- **Method:** `POST`
- **Endpoint:** `https://graph.facebook.com/v26.0/{waba_id}/product_catalogs`
- **Request Body / Form Data:** `catalog_id={catalog_id}`

#### Example Request:
```bash
curl -X POST "https://graph.facebook.com/v26.0/{waba_id}/product_catalogs" \
  -H "Authorization: Bearer EAAB..." \
  -H "Content-Type: application/json" \
  -d '{"catalog_id": "123456789012345"}'
```

#### Example Response:
```json
{
  "success": true
}
```

#### Common Error Codes:
- **Error 200 (Permission Denied):** The user or token does not have `Manage Catalog` or `Manage WABA` permission.
- **Error 100 (Invalid Parameter):** `catalog_id` does not exist or has already been linked.
- **Conflict:** A WABA cannot link multiple catalogs simultaneously. If another catalog is already connected, disconnect it first before linking the new one.

---

### 3.4 Step 4: Disconnect / Unlink a Catalog from the WABA

If the user wishes to switch catalogs or remove the catalog connection:

- **Method:** `DELETE`
- **Endpoint:** `https://graph.facebook.com/v26.0/{waba_id}/product_catalogs?catalog_id={catalog_id}`

#### Example Request:
```bash
curl -X DELETE "https://graph.facebook.com/v26.0/{waba_id}/product_catalogs?catalog_id=123456789012345" \
  -H "Authorization: Bearer EAAB..."
```

#### Example Response:
```json
{
  "success": true
}
```

---

## 4. WhatsApp Phone Number Commerce Settings

Connecting a catalog to a WABA links the inventory at the account level. To control customer visibility in WhatsApp conversations, configure the settings for each phone number under that WABA.

### 4.1 Read Phone Number Commerce Settings

- **Method:** `GET`
- **Endpoint:** `https://graph.facebook.com/v26.0/{phone_number_id}/whatsapp_commerce_settings`

#### Response:
```json
{
  "data": [
    {
      "id": "{phone_number_id}",
      "is_cart_enabled": true,
      "is_catalog_visible": true
    }
  ]
}
```

---

### 4.2 Update Phone Number Commerce Settings

Enable or disable the shopping cart and catalog storefront visibility on the customer's WhatsApp interface:

- **Method:** `POST`
- **Endpoint:** `https://graph.facebook.com/v26.0/{phone_number_id}/whatsapp_commerce_settings`
- **Parameters:**
  - `is_cart_enabled` (boolean): Controls whether the cart icon and "Add to cart" buttons appear in chat.
  - `is_catalog_visible` (boolean): Controls whether the business profile displays the catalog storefront icon.

#### Example Request:
```bash
curl -X POST "https://graph.facebook.com/v26.0/{phone_number_id}/whatsapp_commerce_settings" \
  -H "Authorization: Bearer EAAB..." \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "is_cart_enabled=true&is_catalog_visible=true"
```

#### Response:
```json
{
  "success": true
}
```

> **Primary Source:** [Meta Graph API: WhatsApp Commerce Settings](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account-to-number-current-status/whatsapp_commerce_settings)

---

## 5. Product Inventory CRUD Operations

In Meta Graph API v26.0, managing product inventory inside a catalog can be performed using two complementary approaches:
1. **Catalog Items Batch API (`/{catalog_id}/items_batch`)**: Meta's **standard and recommended** mechanism for high-volume inventory management, upserts, and bulk mutations.
2. **Single Product Node Operations (`/{catalog_id}/products` and `/{product_item_id}`)**: Direct individual item management.

---

### 5.1 Product Schema & Required Fields for WhatsApp

To be approved by Meta Commerce Policy and displayed accurately on WhatsApp, each product must adhere to the following schema:

| Field Name | Type | Required? | Constraints & Format | WhatsApp Specific Rules |
|---|---|---|---|---|
| `retailer_id` | String | **Yes** | Alphanumeric SKU, max 100 characters. Unique within the catalog. | Permanent identifier used by WhatsApp interactive messages and order webhooks. |
| `name` | String | **Yes** | Max 150 characters. | Clean, concise product title. Do not include URLs or excessive capitalization. |
| `description` | String | **Yes** | Max 5,000 characters. | Plain text description. Formatting and emojis supported. |
| `price` | String / Number | **Yes** | Number or cents representation (e.g. `"149.99"`). | Must be greater than 0. |
| `currency` | String | **Yes** | ISO 4217 3-letter currency code (e.g. `USD`, `INR`, `EUR`, `AED`, `GBP`). | Must match recipient/business pricing currency. |
| `availability` | Enum | **Yes** | `in stock`, `out of stock`, `preorder`, `available for order`, `discontinued`, `pending`, `mark_as_sold` | WhatsApp will hide products marked `out of stock` or `discontinued`. |
| `condition` | Enum | **Yes** | `new`, `refurbished`, `used`, `used_like_new`, `used_good`, `used_fair`, `cpo`, `open_box_new` | Typically `"new"`. |
| `image_url` | String | **Yes** | Valid HTTPS image URL. | Minimum 500x500 pixels. Square 1:1 aspect ratio recommended (1024x1024 px). JPEG or PNG only. Must be publicly accessible without authentication. |
| `url` | String | **Yes** | Valid HTTPS URL. | Website product page. Required even if selling purely via WhatsApp. |
| `brand` | String | Optional | Max 100 characters. | Manufacturer or brand name. |
| `category` | String | Optional | Google Product Category or Meta Taxonomy string. | E.g., `"Apparel & Accessories > Clothing"`. Helps in automated policy classification. |

> **Primary Source:** [Meta Graph API: Product Item Node](https://developers.facebook.com/docs/graph-api/reference/product-item/)

---

### 5.2 Create & Update Products (Items Batch API with Upsert)

The `items_batch` API handles creates, updates, and deletes in an atomic batch. Setting `"allow_upsert": true` creates non-existing SKUs or updates existing ones.

- **Method:** `POST`
- **Endpoint:** `https://graph.facebook.com/v26.0/{catalog_id}/items_batch`
- **Batch Size Limit:** Up to 5,000 items per call (recommended: batches of 100-300 items to avoid timeouts).
- **Max Payload Size:** 30 MB.

#### Example: Create a New Product
```bash
curl -X POST "https://graph.facebook.com/v26.0/{catalog_id}/items_batch" \
  -H "Authorization: Bearer EAAB..." \
  -H "Content-Type: application/json" \
  -d '{
    "allow_upsert": true,
    "requests": [
      {
        "method": "CREATE",
        "retailer_id": "SKU-HEADPHONES-001",
        "data": {
          "name": "Wireless Noise Cancelling Headphones",
          "description": "High-fidelity studio audio with 35-hour battery life and rapid USB-C charging.",
          "price": "149.99",
          "currency": "USD",
          "availability": "in stock",
          "condition": "new",
          "image_url": "https://cdn.example.com/products/headphones-pro.jpg",
          "url": "https://example.com/products/headphones-001",
          "brand": "AudioPro",
          "category": "Electronics > Audio > Headphones"
        }
      }
    ]
  }'
```

#### Example: Update an Existing Product
To update specific fields (e.g., price or stock availability), send an `UPDATE` request specifying only the changed fields:
```json
{
  "requests": [
    {
      "method": "UPDATE",
      "retailer_id": "SKU-HEADPHONES-001",
      "data": {
        "price": "129.99",
        "availability": "in stock"
      }
    }
  ]
}
```

#### Batch Response Structure:
```json
{
  "handles": [
    "EAAB..."
  ],
  "validation_status": [
    {
      "retailer_id": "SKU-HEADPHONES-001",
      "errors": []
    }
  ]
}
```

> **Primary Source:** [Meta Ads & Commerce: Catalog Batch API](https://developers.facebook.com/documentation/ads-commerce/catalog/guides/manage-catalog-items/catalog-batch-api)

---

### 5.3 Read / Query Products from Catalog

Retrieve product inventory for display, search, and pagination in your UI:

- **Method:** `GET`
- **Endpoint:** `https://graph.facebook.com/v26.0/{catalog_id}/products`
- **Fields:** `id,retailer_id,name,description,price,currency,image_url,url,availability,condition,brand,category,review_status`
- **Pagination:** Cursor-based pagination with `limit` (max 100 per page) and `after`.

#### Example Request:
```bash
curl -X GET "https://graph.facebook.com/v26.0/{catalog_id}/products?fields=id,retailer_id,name,description,price,currency,image_url,availability,review_status&limit=50" \
  -H "Authorization: Bearer EAAB..."
```

#### Example Response:
```json
{
  "data": [
    {
      "id": "998877665544332",
      "retailer_id": "SKU-HEADPHONES-001",
      "name": "Wireless Noise Cancelling Headphones",
      "description": "High-fidelity studio audio with 35-hour battery life...",
      "price": "149.99",
      "currency": "USD",
      "availability": "in stock",
      "image_url": "https://cdn.example.com/products/headphones-pro.jpg",
      "review_status": "approved"
    }
  ],
  "paging": {
    "cursors": {
      "before": "...",
      "after": "..."
    }
  }
}
```

---

### 5.4 Delete Products from Catalog

To delete a product from the catalog, send a `DELETE` operation in the `items_batch` endpoint:

- **Method:** `POST`
- **Endpoint:** `https://graph.facebook.com/v26.0/{catalog_id}/items_batch`

#### Example Request:
```json
{
  "requests": [
    {
      "method": "DELETE",
      "retailer_id": "SKU-HEADPHONES-001"
    }
  ]
}
```

Or delete using the product item ID node directly:
- **Method:** `DELETE`
- **Endpoint:** `https://graph.facebook.com/v26.0/{product_item_id}`

---

## 6. Meta Commerce Policy Review & Diagnostics

When products are created or updated, Meta performs automated policy enforcement before allowing the product to be used in WhatsApp commerce.

### 6.1 Review Status States
- `approved`: The product passed policy review and is active on WhatsApp.
- `pending`: Under automated evaluation (usually takes 5 to 15 minutes, but can take up to 24 hours).
- `rejected`: The item violates Meta's Commerce Policy (e.g. prohibited goods, healthcare claims, counterfeit goods, adult products, weapons, drugs).

### 6.2 Checking Catalog Diagnostics
To diagnose why products are rejected or why a catalog cannot be shown:

- **Method:** `GET`
- **Endpoint:** `https://graph.facebook.com/v26.0/{catalog_id}/diagnostics`

Returns details on affected entities, specific error codes, and suggested mitigations.

> **Primary Source:** [Meta Commerce Policy Reference](https://www.facebook.com/policies_center/commerce)

---

## 7. Sending Catalog & Product Messages in WhatsApp

Once products are approved and the catalog is connected, use the WhatsApp Cloud API messaging endpoint:  
`POST https://graph.facebook.com/v26.0/{phone_number_id}/messages`

### 7.1 Single-Product Message (SPM)
Highlights a specific product with an interactive "View" button opening the product sheet.

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "+15551234567",
  "type": "interactive",
  "interactive": {
    "type": "product",
    "body": {
      "text": "Check out our newest noise-cancelling headphones:"
    },
    "footer": {
      "text": "Limited stock available"
    },
    "action": {
      "catalog_id": "123456789012345",
      "product_retailer_id": "SKU-HEADPHONES-001"
    }
  }
}
```

---

### 7.2 Multi-Product Message (MPM)
Showcases up to **30 products** grouped into distinct sections (e.g. "Audio", "Smart Watches"):

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "+15551234567",
  "type": "interactive",
  "interactive": {
    "type": "product_list",
    "header": {
      "type": "text",
      "text": "Featured Gadgets"
    },
    "body": {
      "text": "Browse top picks from our electronics collection:"
    },
    "footer": {
      "text": "Tap below to view items"
    },
    "action": {
      "catalog_id": "123456789012345",
      "sections": [
        {
          "title": "Audio",
          "product_items": [
            { "product_retailer_id": "SKU-HEADPHONES-001" },
            { "product_retailer_id": "SKU-EARBUDS-002" }
          ]
        },
        {
          "title": "Smart Watches",
          "product_items": [
            { "product_retailer_id": "SKU-WATCH-003" }
          ]
        }
      ]
    }
  }
}
```

---

### 7.3 Catalog Message (Storefront)
Sends a "View catalog" button that opens the business's full WhatsApp storefront:

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "+15551234567",
  "type": "interactive",
  "interactive": {
    "type": "catalog_message",
    "body": {
      "text": "Welcome to our store! Browse our entire catalog below:"
    },
    "action": {
      "name": "catalog_message",
      "parameters": {
        "thumbnail_product_retailer_id": "SKU-HEADPHONES-001"
      }
    },
    "footer": {
      "text": "Tap below to view products"
    }
  }
}
```

> **Primary Source:** [WhatsApp Cloud API: Interactive Messages](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages#interactive-messages)

---

## 8. Inbound Order & Cart Webhook Processing

When a customer browses the catalog, adds products to their cart, and taps **"Send order to business"**, WhatsApp sends an inbound webhook payload with `type: "order"`.

### Inbound Webhook Payload (`type: "order"`)
```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "{waba_id}",
      "changes": [
        {
          "field": "messages",
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15551234567",
              "phone_number_id": "100200300400500"
            },
            "contacts": [
              {
                "profile": { "name": "Alice Smith" },
                "wa_id": "15559876543"
              }
            ],
            "messages": [
              {
                "from": "15559876543",
                "id": "wamid.HBgLMTE1NTU5...",
                "timestamp": "1728000000",
                "type": "order",
                "order": {
                  "catalog_id": "123456789012345",
                  "text": "Please deliver to 123 Main St, Apt 4B.",
                  "product_items": [
                    {
                      "product_retailer_id": "SKU-HEADPHONES-001",
                      "quantity": 1,
                      "item_price": 149.99,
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

> **Primary Source:** [Meta Webhooks: WhatsApp Order Messages](https://developers.facebook.com/docs/whatsapp/on-premises/webhooks/inbound/order-messages)

---

## 9. Current Implementation in this Codebase

The repository already has the complete architectural foundation and implementation for this flow:

1. **Database Schemas (`lib/db/schema/`)**:
   - `catalogs.ts`: Tracks Meta catalogs (`id`, `businessId`, `userId`, `name`, `vertical`, `productCount`, `isLinkedToWaba`).
   - `catalog-products.ts`: Local cached products table (`catalogId`, `retailerId`, `name`, `price`, `currency`, `imageUrl`, `availability`, `condition`).
   - `whatsapp-orders.ts`: Persists inbound orders from WhatsApp carts.
2. **Meta API Clients (`lib/meta/`)**:
   - `catalog.ts`: Implements `listOwnedCatalogs`, `getWabaConnectedCatalogs`, `connectCatalogToWaba`, `disconnectCatalogFromWaba`, `fetchCatalogProducts`, and `dispatchItemsBatch`.
   - `commerce-settings.ts`: Implements `getWhatsAppCommerceSettings` and `updateWhatsAppCommerceSettings`.
   - `whatsapp-messaging.ts`: Implements `buildSingleProductMessage`, `buildMultiProductMessage`, and `buildCatalogMessage`.
3. **API Routes (`app/api/catalogs/`)**:
   - `GET /api/catalogs`: Lists owned & connected catalogs.
   - `POST /api/catalogs/connect`: Links a selected catalog to the user's WABA.
   - `POST /api/catalogs/disconnect`: Unlinks the catalog from WABA.
   - `GET & POST /api/catalogs/[catalogId]/products`: Fetches products with pagination and creates/upserts products via `items_batch`.
   - `PATCH & DELETE /api/catalogs/[catalogId]/products/[productId]`: Updates or deletes single products via `items_batch`.
   - `GET & POST /api/commerce-settings`: Gets and toggles cart/storefront visibility on the phone number.
4. **UI Dashboard View**:
   - `app/(dashboard)/catalog/page.tsx` & `components/catalog/CatalogManagementView.tsx`: Complete UI for catalog selection, WABA connection, live product catalog browsing, filtering, search, add product modal, edit modal, delete action, and commerce toggle switches.

---

## 10. Summary Checklist for Production Readiness

To enable this for production end-users:

- [ ] **Meta App Scopes in App Dashboard**:
  - Request `catalog_management`
  - Request `whatsapp_business_management`
  - Request `whatsapp_business_messaging`
  - Request `business_management`
- [ ] **App Review Submission**:
  - Prepare a 2–3 minute video demo of your catalog view in action (showing catalog selection, product creation, and WhatsApp chat receipt).
  - Submit permissions for Advanced Access.
- [ ] **Meta Business Verification**:
  - Ensure the owning Meta Business Portfolio is verified under Meta Business Settings > Security Center.
- [ ] **Commerce Policy Compliance**:
  - Ensure product inventory avoids prohibited items (pharmaceuticals, tobacco, weapons, adult products, digital currencies).
- [ ] **Product Image Hosting**:
  - Ensure image URLs are valid HTTPS, publicly accessible, and minimum 500x500 px.
- [ ] **Rate Limits**:
  - Keep `items_batch` calls to ≤ 30 requests/minute per catalog.

---

## 11. Primary Source Documentation Citations

1. **Meta Commerce Platform & Catalogs:**  
   <https://developers.facebook.com/docs/commerce-platform/catalog>
2. **Catalog Items Batch API Documentation:**  
   <https://developers.facebook.com/documentation/ads-commerce/catalog/guides/manage-catalog-items/catalog-batch-api>
3. **Graph API Reference: Product Item Node:**  
   <https://developers.facebook.com/docs/graph-api/reference/product-item/>
4. **Graph API Reference: WhatsApp Business Account Product Catalogs:**  
   <https://developers.facebook.com/docs/graph-api/reference/whatsapp-business-account/product_catalogs/>
5. **Graph API Reference: WhatsApp Commerce Settings:**  
   <https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account-to-number-current-status/whatsapp_commerce_settings>
6. **WhatsApp Cloud API: Interactive Messages Guide (SPM, MPM, Catalog):**  
   <https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages#interactive-messages>
7. **WhatsApp Business API: Order Messages Inbound Webhook:**  
   <https://developers.facebook.com/docs/whatsapp/on-premises/webhooks/inbound/order-messages>
8. **Meta Graph API Permissions Reference:**  
   <https://developers.facebook.com/docs/permissions/reference>
9. **Meta Commerce Policy:**  
   <https://www.facebook.com/policies_center/commerce>
