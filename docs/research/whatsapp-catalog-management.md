# WhatsApp Business Catalog Management & CRUD Integration Guide
**Target System:** WhatsApp SaaS Portal (Graph API v26.0)  
**Primary Source:** Official Meta Graph API, Marketing API & WhatsApp Business Platform Documentation  
**Status:** Comprehensive Technical Research & Architecture Specification

---

## Executive Summary

This document provides complete, primary-source technical research from official Meta developer documentation on how to manage **WhatsApp Business Catalogs** within this platform. 

The integration enables users to:
1. **Discover & Switch Catalogs**: Seamlessly view all catalogs in their Meta Business Portfolio and switch the active catalog linked to their WhatsApp Business Account (WABA).
2. **Perform Full CRUD on Catalogs**: Create, read, update, and delete product catalogs directly via the Meta Graph API.
3. **Perform Full CRUD on Products (Items)**: Create, query, update, and delete individual products within a catalog using Meta's modern `items_batch` and `Product Item` endpoints.
4. **Enforce Compliance & Commerce Settings**: Handle WhatsApp commerce toggles (`is_cart_enabled`, `is_catalog_visible`), inspect product moderation status (`review_status`), and process customer shopping carts via webhooks.

---

## 1. Meta Catalog Architecture & WhatsApp Association Rules

### 1.1 The Meta Asset Hierarchy
In Meta's ecosystem, catalogs are not owned directly by WhatsApp phone numbers. They belong to a **Meta Business Portfolio (Business Manager)** and are linked to WhatsApp Business Accounts:

```
Meta Business Portfolio (Business ID)
 ├── Owned Product Catalogs (owned_product_catalogs)
 ├── WhatsApp Business Account (WABA ID)
 │    └── Connected Product Catalog (product_catalogs) [Max: 1 active]
 │         └── Registered Phone Numbers (phone_number_id)
 │              └── Commerce Settings (whatsapp_commerce_settings)
 └── System User / OAuth User Access Token (catalog_management scope)
```

### 1.2 The One-Catalog-per-WABA Constraint
* **Official Constraint**: A WhatsApp Business Account (WABA) can be connected to **at most ONE active product catalog** at any given time.
* **Error Trigger**: Attempting to link a second catalog without unlinking the existing one throws Graph API **Error 100 / Subcode 2388027**:
  > *"WABA should have maximum one product catalog"*
* **Sharing Across Numbers**: Although a WABA supports only one linked catalog, that single catalog is automatically accessible by all verified phone numbers registered under that WABA.
* **Switching Implication**: To switch catalogs, the application must perform an atomic two-step flow: **unlink (DELETE)** the current catalog, then **link (POST)** the new catalog.

---

## 2. Permissions & OAuth Scopes

To manage catalogs and items programmatically, the access token stored in `business_credentials` must possess specific permissions:

| Permission | Purpose | Required For |
| :--- | :--- | :--- |
| `catalog_management` | Create, read, update, delete catalogs and inventory items | All Catalog and Product CRUD |
| `whatsapp_business_management` | Link and unlink catalogs to/from WABA, read WABA assets | WABA catalog association & switching |
| `whatsapp_business_messaging` | Send single-product, multi-product, and storefront messages | Chat composer catalog messaging |
| `business_management` | Query business portfolio, read owned and client catalogs | Business-wide catalog discovery |

> [!IMPORTANT]
> **Codebase Requirement**: In [lib/meta/constants.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/meta/constants.ts), `catalog_management` must be added to `WHATSAPP_SCOPES`. Additionally, the Meta App Dashboard Embedded Signup Login Configuration must have `catalog_management` requested.

---

## 3. Catalog Discovery & Switching Workflow

### 3.1 Step 1: Resolve Business Portfolio ID
To find all catalogs available to a tenant, resolve the Meta Business ID from the connected WABA:

* **Endpoint**: `GET /v26.0/{WABA_ID}?fields=owner_business_info`
* **Response**:
  ```json
  {
    "owner_business_info": {
      "id": "123456789012345",
      "name": "Digital Dose Agency"
    },
    "id": "987654321098765"
  }
  ```

### 3.2 Step 2: List Available Catalogs for Switching
A business may own catalogs directly or have agency partner access to client catalogs:

1. **Owned Catalogs**:
   * **Endpoint**: `GET /v26.0/{BUSINESS_ID}/owned_product_catalogs?fields=id,name,product_count,vertical`
2. **Client / Partner Catalogs**:
   * **Endpoint**: `GET /v26.0/{BUSINESS_ID}/client_product_catalogs?fields=id,name,product_count,vertical`
3. **Response Structure**:
   ```json
   {
     "data": [
       {
         "id": "100200300400500",
         "name": "Summer Collection 2026",
         "product_count": 48,
         "vertical": "commerce"
       },
       {
         "id": "100200300400501",
         "name": "Electronics & Accessories",
         "product_count": 120,
         "vertical": "commerce"
       }
     ]
   }
   ```

### 3.3 Step 3: Inspect Currently Linked Catalog on WABA
Check which catalog is currently active on the WhatsApp Business Account:

* **Endpoint**: `GET /v26.0/{WABA_ID}/product_catalogs`
* **Response**:
  ```json
  {
    "data": [
      {
        "id": "100200300400500",
        "name": "Summer Collection 2026"
      }
    ]
  }
  ```
  *(Returns an empty `data: []` array if no catalog is currently connected).*

### 3.4 Step 4: The Catalog Switcher Execution
When the user selects a different catalog from the UI switcher:

1. **Unlink Existing Catalog (if present)**:
   ```http
   DELETE /v26.0/{WABA_ID}/product_catalogs?catalog_id={OLD_CATALOG_ID}
   Authorization: Bearer {ACCESS_TOKEN}
   ```
   *Response*: `{ "success": true }`

2. **Link New Catalog**:
   ```http
   POST /v26.0/{WABA_ID}/product_catalogs
   Authorization: Bearer {ACCESS_TOKEN}
   Content-Type: application/x-www-form-urlencoded

   catalog_id={NEW_CATALOG_ID}
   ```
   *Response*: `{ "success": true }`

3. **Synchronize Phone Number Commerce Settings**:
   Ensure the business phone number's storefront and cart reflect the newly connected catalog:
   ```http
   POST /v26.0/{PHONE_NUMBER_ID}/whatsapp_commerce_settings?is_catalog_visible=true&is_cart_enabled=true
   Authorization: Bearer {ACCESS_TOKEN}
   ```
   *Response*: `{ "success": true }`

4. **Update Tenant Database Record**:
   Update `selected_catalog_id` in `business_credentials` and mark the active record in the local `catalogs` table.

---

## 4. Product Catalog CRUD Reference

### 4.1 Create a Catalog
Creates a brand-new Commerce Product Catalog under the business portfolio.

* **Endpoint**: `POST /v26.0/{BUSINESS_ID}/owned_product_catalogs`
* **Headers**: `Authorization: Bearer {ACCESS_TOKEN}`, `Content-Type: application/json`
* **Payload**:
  ```json
  {
    "name": "Festive Deals 2026",
    "vertical": "commerce"
  }
  ```
* **Response**:
  ```json
  {
    "id": "112233445566778"
  }
  ```

### 4.2 Read Catalog Metadata
Retrieves statistics, product count, and business ownership for a specific catalog.

* **Endpoint**: `GET /v26.0/{CATALOG_ID}?fields=id,name,product_count,vertical,business,feed_count`
* **Response**:
  ```json
  {
    "id": "112233445566778",
    "name": "Festive Deals 2026",
    "product_count": 0,
    "vertical": "commerce",
    "business": {
      "id": "123456789012345",
      "name": "Digital Dose Agency"
    }
  }
  ```

### 4.3 Update Catalog Name
Updates the administrative name of the catalog.

* **Endpoint**: `POST /v26.0/{CATALOG_ID}`
* **Payload**:
  ```json
  {
    "name": "Festive Deals & Mega Offers 2026"
  }
  ```
* **Response**: `{ "success": true }`

### 4.4 Delete a Catalog
Permanently deletes a catalog and its associated items.

* **Endpoint**: `DELETE /v26.0/{CATALOG_ID}`
* **Response**: `{ "success": true }`
* **Restrictions**: Cannot delete a catalog if it is actively connected to an active Instagram/Facebook shop. It must first be disconnected.

---

## 5. Product (Item) CRUD Reference

Meta provides two primary methods for managing products:
1. **The Modern Catalog Items Batch API (`/{catalog_id}/items_batch`)**: Meta's recommended high-performance standard for creating, updating, and deleting items (handles single items and batches up to 5,000 items). *Note: The legacy `/{catalog_id}/batch` endpoint is deprecated.*
2. **Direct Product Item Node (`/{product-item-id}`)**: For individual updates, direct reads, and deletes.

### 5.1 Product Field Specifications (WhatsApp Compliance)
Every product destined for WhatsApp must include the following attributes:

| Field | Type | Required | Description / Example |
| :--- | :--- | :--- | :--- |
| `id` / `retailer_id` | string | **Yes** | Unique merchant SKU (e.g. `"SKU-PRO-001"`). |
| `title` / `name` | string | **Yes** | Product display name (max 150 chars). |
| `description` | string | **Yes** | Product description (supports emojis, max 5,000 chars). |
| `price` | string | **Yes** | Decimal price with ISO currency code (e.g. `"149.99 USD"` or `"2999.00 INR"`). |
| `currency` | string | **Yes** | 3-letter ISO 4217 code (e.g. `"USD"`, `"INR"`). |
| `availability` | enum | **Yes** | `"in stock"`, `"out of stock"`, `"preorder"`, `"available for order"`. |
| `condition` | enum | **Yes** | `"new"`, `"refurbished"`, `"used"`. |
| `image_link` / `image_url`| string | **Yes** | Public HTTPS image URL (min 500x500px, JPEG or PNG). |
| `link` / `url` | string | **Yes** | Public product landing page URL. |
| `brand` | string | Recommended | Brand or manufacturer name. |
| `category` | string | Optional | Google/Facebook product taxonomy category string. |

---

### 5.2 Create Product (via `items_batch`)

* **Endpoint**: `POST /v26.0/{CATALOG_ID}/items_batch`
* **Headers**: `Authorization: Bearer {ACCESS_TOKEN}`, `Content-Type: application/json`
* **Request Payload**:
  ```json
  {
    "item_type": "PRODUCT_ITEM",
    "requests": [
      {
        "method": "CREATE",
        "data": {
          "id": "SKU-PRO-001",
          "title": "Noise-Cancelling Over-Ear Headphones",
          "description": "Ergonomic Bluetooth 5.3 headphones with 45-hour battery life and fast charging.",
          "price": "149.99 USD",
          "currency": "USD",
          "availability": "in stock",
          "condition": "new",
          "link": "https://companydigitaldose.com/products/headphones-001",
          "image_link": "https://companydigitaldose.com/assets/headphones-001.jpg",
          "brand": "DigitalDose Audio"
        }
      }
    ]
  }
  ```
* **Response**:
  ```json
  {
    "handles": [
      "AQZ_batch_handle_string_here..."
    ]
  }
  ```

#### Checking Batch Status & Error Diagnostics
Query the batch status using the returned handle:
* **Endpoint**: `GET /v26.0/{CATALOG_ID}/check_batch_request_status?handle={HANDLE}`
* **Response**:
  ```json
  {
    "status": "Finished",
    "num_persisted_items": 1,
    "num_invalid_items": 0,
    "errors": []
  }
  ```
  *(Status transitions: `Scheduled` &rarr; `Dispatched` &rarr; `Started` &rarr; `Finished` or `Error`).*

---

### 5.3 Read Products from Catalog

#### Query All Products (Paginated)
* **Endpoint**: 
  ```http
  GET /v26.0/{CATALOG_ID}/products?fields=id,retailer_id,name,description,price,sale_price,currency,availability,condition,image_url,url,brand,category,review_status,review_rejection_reasons&limit=100
  ```
* **Response**:
  ```json
  {
    "data": [
      {
        "id": "789123456789012",
        "retailer_id": "SKU-PRO-001",
        "name": "Noise-Cancelling Over-Ear Headphones",
        "description": "Ergonomic Bluetooth 5.3 headphones...",
        "price": "149.99 USD",
        "availability": "in stock",
        "condition": "new",
        "image_url": "https://companydigitaldose.com/assets/headphones-001.jpg",
        "url": "https://companydigitaldose.com/products/headphones-001",
        "brand": "DigitalDose Audio",
        "review_status": "approved",
        "review_rejection_reasons": []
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

#### Product Policy Moderation Status (`review_status`)
Meta runs automated and manual checks against WhatsApp Commerce Policy:
* **`approved`**: Eligible to be sent in WhatsApp messages and viewed in storefront.
* **`pending`**: Under review by Meta. Cannot be shared in WhatsApp until approved.
* **`rejected`**: Violates WhatsApp Commerce Policy. Inspected via `review_rejection_reasons`. Can be appealed in Meta Commerce Manager.
* **`outdated`**: Modified and requires re-approval.

---

### 5.4 Update Product

#### Direct Update (Single Item Node)
* **Endpoint**: `POST /v26.0/{PRODUCT_ITEM_ID}`
* **Payload**:
  ```json
  {
    "title": "Noise-Cancelling Over-Ear Headphones (Updated Edition)",
    "price": "129.99 USD",
    "availability": "in stock"
  }
  ```
* **Response**: `{ "success": true }`

#### Batch Update (via `items_batch`)
* **Endpoint**: `POST /v26.0/{CATALOG_ID}/items_batch`
* **Payload**:
  ```json
  {
    "item_type": "PRODUCT_ITEM",
    "requests": [
      {
        "method": "UPDATE",
        "data": {
          "id": "SKU-PRO-001",
          "price": "129.99 USD",
          "availability": "in stock"
        }
      }
    ]
  }
  ```

---

### 5.5 Delete Product

#### Direct Delete (Single Item Node)
* **Endpoint**: `DELETE /v26.0/{PRODUCT_ITEM_ID}`
* **Response**: `{ "success": true }`

#### Batch Delete (via `items_batch`)
* **Endpoint**: `POST /v26.0/{CATALOG_ID}/items_batch`
* **Payload**:
  ```json
  {
    "item_type": "PRODUCT_ITEM",
    "requests": [
      {
        "method": "DELETE",
        "data": {
          "id": "SKU-PRO-001"
        }
      }
    ]
  }
  ```

---

## 6. WhatsApp Commerce Settings & Customer Interactivity

### 6.1 WhatsApp Commerce Settings Endpoint
Controls storefront and shopping cart configuration on a registered WhatsApp phone number:

* **Endpoint**: `GET` / `POST /v26.0/{PHONE_NUMBER_ID}/whatsapp_commerce_settings`
* **Parameters**:
  * `is_cart_enabled` (boolean): `true` displays the shopping cart icon in WhatsApp chat header.
  * `is_catalog_visible` (boolean): `true` shows the storefront shopping bag icon on the business profile.

---

### 6.2 Sending Catalog Messages in Chats
Once a catalog is connected to the WABA and products are approved, interactive messages can be dispatched using helpers in [lib/meta/whatsapp-messaging.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts):

1. **Single Product Message (SPM)** (`type: "product"`):
   ```json
   {
     "type": "product",
     "body": { "text": "Check out our top recommendation!" },
     "action": {
       "catalog_id": "100200300400500",
       "product_retailer_id": "SKU-PRO-001"
     }
   }
   ```
2. **Multi-Product Message (MPM)** (`type: "product_list"`):
   Allows sending sections with up to 30 products.
   ```json
   {
     "type": "product_list",
     "header": { "type": "text", "text": "Featured Audio Deals" },
     "body": { "text": "Tap below to browse deals:" },
     "action": {
       "catalog_id": "100200300400500",
       "sections": [
         {
           "title": "Headphones",
           "product_items": [{ "product_retailer_id": "SKU-PRO-001" }]
         }
       ]
     }
   }
   ```
3. **Storefront Catalog Message** (`type: "catalog_message"`):
   Opens the merchant's entire WhatsApp storefront.

---

### 6.3 Customer Order Inbound Webhook
When a customer sends their cart, Meta dispatches an inbound webhook message of type `order` to the platform's webhook handler:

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
            "messages": [
              {
                "from": "14155552671",
                "id": "wamid.HBgL...",
                "timestamp": "1773489000",
                "type": "order",
                "order": {
                  "catalog_id": "100200300400500",
                  "text": "Please deliver between 2-4 PM",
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
*(The platform captures this payload in `whatsapp_orders` table via schema in [lib/db/schema/orders.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/schema/orders.ts)).*

---

## 7. Recommended Implementation Architecture for This Platform

### 7.1 Database Schema Design
To provide high-speed UI interaction, autocomplete in chat composers, and offline caching while remaining in sync with Meta:

1. **`catalogs` Table**:
   * `id`: Serial primary key
   * `userId`: Tenant UUID foreign key
   * `catalogId`: Meta Catalog ID (varchar, unique per tenant)
   * `name`: Catalog name
   * `vertical`: string (`"commerce"`)
   * `productCount`: integer default 0
   * `isActive`: boolean (whether currently linked to tenant's WABA)
   * `createdAt`, `updatedAt`: Timestamps

2. **`catalog_products` Table**:
   * `id`: Serial primary key
   * `catalogId`: Reference to Meta Catalog ID
   * `userId`: Tenant UUID
   * `productItemId`: Meta Node ID (varchar)
   * `retailerId`: Merchant SKU (varchar, unique per catalog)
   * `name`: Product title
   * `description`: Product text
   * `price`: Numeric decimal
   * `currency`: varchar (`"USD"`, `"INR"`)
   * `availability`: varchar (`"in stock"`, `"out of stock"`)
   * `condition`: varchar (`"new"`)
   * `imageUrl`: Public HTTPS image link
   * `url`: Product landing page link
   * `reviewStatus`: varchar (`"approved"`, `"pending"`, `"rejected"`)
   * `rejectionReasons`: jsonb array
   * `createdAt`, `updatedAt`: Timestamps

3. **`business_credentials` Table**:
   * Add `selectedCatalogId`: varchar nullable (tracks the active catalog for the tenant).

---

### 7.2 Backend Service Architecture (`lib/meta/catalog.ts`)
Create a dedicated client module with strongly typed functions:

```typescript
// Core Catalog Management
export async function getBusinessCatalogs(businessId: string, accessToken: string);
export async function getWabaConnectedCatalog(wabaId: string, accessToken: string);
export async function linkWabaCatalog(wabaId: string, catalogId: string, accessToken: string);
export async function unlinkWabaCatalog(wabaId: string, catalogId: string, accessToken: string);
export async function switchWabaCatalog(wabaId: string, oldCatalogId: string | null, newCatalogId: string, phoneNumberId: string, accessToken: string);

// Catalog CRUD
export async function createCatalog(businessId: string, name: string, accessToken: string);
export async function updateCatalog(catalogId: string, name: string, accessToken: string);
export async function deleteCatalog(catalogId: string, accessToken: string);

// Product CRUD
export async function getCatalogProducts(catalogId: string, accessToken: string, limit?: number);
export async function createProductItemBatch(catalogId: string, product: ProductInput, accessToken: string);
export async function updateProductItem(productItemId: string, updateData: Partial<ProductInput>, accessToken: string);
export async function deleteProductItem(productItemId: string, accessToken: string);
export async function checkBatchStatus(catalogId: string, handle: string, accessToken: string);
```

---

### 7.3 Frontend UI/UX Structure
1. **Catalog Switcher & Header Bar**:
   * Dropdown selector displaying all accessible catalogs for the tenant.
   * Visual badge showing `"Active on WhatsApp Storefront"`.
   * Switching action with confirmation modal (warning that only 1 catalog can be live on WhatsApp at a time).
2. **Catalog Management Modal**:
   * Create New Catalog (Name input & vertical preset).
   * Rename Catalog.
   * Delete Catalog (with safety check if currently active).
3. **Product Inventory Management View (`/catalog`)**:
   * Searchable, filterable data table displaying thumbnail, SKU, name, price, stock status, and `review_status` badge.
   * "Add Product" modal with image preview and currency selector.
   * "Edit Product" modal with real-time Meta sync.
   * "Sync with Meta" button to reconcile local cache against Graph API.
4. **Chat Composer Product Selector**:
   * Quick-send modal inside `/inbox` enabling agents to search active catalog items and send Single-Product or Multi-Product interactive cards in 1 click.

---

## 8. Summary Table of Official Meta Endpoints

| Operation | HTTP Method | Endpoint | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **Resolve Business ID** | `GET` | `/v26.0/{waba_id}?fields=owner_business_info` | Bridges WABA to Meta Business Portfolio ID |
| **List Owned Catalogs** | `GET` | `/v26.0/{business_id}/owned_product_catalogs` | Gets all catalogs owned by the business |
| **List Client Catalogs** | `GET` | `/v26.0/{business_id}/client_product_catalogs` | Gets catalogs shared with business as agency |
| **Get WABA Active Catalog** | `GET` | `/v26.0/{waba_id}/product_catalogs` | Returns currently connected catalog on WhatsApp |
| **Connect Catalog to WABA** | `POST` | `/v26.0/{waba_id}/product_catalogs` | Associates catalog with WABA (`catalog_id` form param) |
| **Disconnect Catalog from WABA** | `DELETE` | `/v26.0/{waba_id}/product_catalogs?catalog_id={id}` | Unlinks catalog from WABA to allow switching |
| **Commerce Settings** | `GET` / `POST` | `/v26.0/{phone_number_id}/whatsapp_commerce_settings` | Toggles `is_cart_enabled` and `is_catalog_visible` |
| **Create Catalog** | `POST` | `/v26.0/{business_id}/owned_product_catalogs` | Creates a new catalog (`name`, `vertical: "commerce"`) |
| **Update Catalog** | `POST` | `/v26.0/{catalog_id}` | Updates catalog name |
| **Delete Catalog** | `DELETE` | `/v26.0/{catalog_id}` | Deletes catalog and all items |
| **List Catalog Products** | `GET` | `/v26.0/{catalog_id}/products` | Queries items, prices, images, and `review_status` |
| **Batch Products (Create/Update/Delete)** | `POST` | `/v26.0/{catalog_id}/items_batch` | Modern batch endpoint for inventory mutations |
| **Check Batch Status** | `GET` | `/v26.0/{catalog_id}/check_batch_request_status?handle={h}` | Monitors async batch progress and error reports |
| **Single Product Update** | `POST` | `/v26.0/{product_item_id}` | Updates single product attributes |
| **Single Product Delete** | `DELETE` | `/v26.0/{product_item_id}` | Deletes a single product from catalog |
