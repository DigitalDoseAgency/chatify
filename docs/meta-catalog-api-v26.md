# Meta Catalog API Research & Specification (Graph API v26.0)

**Document Version:** 1.0  
**Target Meta Graph API:** `v26.0`  
**Applicability:** WhatsApp Business Platform (Cloud API), Meta Commerce Platform, Meta Marketing API  
**Status:** Canonical Reference for Product Catalog Implementation  

---

## 1. Executive Summary & Architecture Overview

Meta's Commerce and Catalog ecosystem enables businesses to showcase inventory, deliver interactive shopping experiences in WhatsApp conversations, manage shopping carts, and receive customer order submissions.

In **Graph API v26.0** (released July 29, 2026), Meta completed significant consolidations across its commerce APIs:
- **Commerce Order Management Deprecation:** The legacy on-platform Facebook/Instagram Shops Order Management endpoints (`/{commerce-order-id}/...`) are permanently deprecated and blocked in v26.0+.
- **Catalog Batch API Standard:** The legacy `/{catalog_id}/batch` endpoint is deprecated; the mandatory endpoint for all catalog item operations is `/{catalog_id}/items_batch`.
- **WhatsApp Commerce Model:** WhatsApp operates on a hybrid commerce model where catalogs are stored in Meta Commerce Manager / Product Catalog nodes, attached to a WhatsApp Business Account (WABA), exposed via WhatsApp Business Phone Numbers, and transacted either through inbound Order Webhooks (`type: "order"`) or native WhatsApp Payments (`order_details`).

### Hierarchy & Entity Relationships

```
Meta Business Portfolio / Business Manager (business_id)
 ├── Owned Product Catalogs (catalog_id)
 │    ├── Product Items (product_items via items_batch)
 │    ├── Product Sets (collections/groupings)
 │    └── Diagnostics (policy & feed health)
 │
 └── WhatsApp Business Account (waba_id)
      ├── product_catalogs (Edge linking catalog_id -> WABA) [1 catalog per WABA]
      └── Phone Numbers (phone_number_id)
           ├── whatsapp_commerce_settings (is_cart_enabled, is_catalog_visible)
           └── messages (Sends SPM, MPM, Catalog Messages, receives "order" webhooks)
```

---

## 2. Required Permissions & Access Tokens

All API calls to Meta Graph API v26.0 for catalog and commerce operations require a **System User** or **Admin User Access Token** associated with the Meta Business Manager, containing the following scopes:

| Permission Scope | Purpose | Required For |
|---|---|---|
| `catalog_management` | Full CRUD access to product catalogs, items, feeds, and sets | `owned_product_catalogs`, `items_batch`, `products`, `product_sets` |
| `whatsapp_business_management` | Manage WABA settings, phone numbers, and link product catalogs | `/{waba_id}/product_catalogs`, `/{phone_number_id}/whatsapp_commerce_settings` |
| `whatsapp_business_messaging` | Send interactive product messages and receive order webhooks | `/{phone_number_id}/messages` (SPM, MPM, catalog messages) |
| `business_management` | Read and list businesses, assets, and owned entities | `/{business_id}/owned_product_catalogs` |

> **Source:** [Meta Graph API Permissions Reference](https://developers.facebook.com/docs/permissions/reference)

---

## 3. Catalog Discovery & Management API

### 3.1 List Owned Catalogs for a Business
Retrieve all product catalogs belonging to the business.

- **Method:** `GET`
- **Endpoint:** `https://graph.facebook.com/v26.0/{business_id}/owned_product_catalogs`
- **Query Parameters:**
  - `fields`: `id,name,product_count,vertical,catalog_store`
  - `limit`: (e.g. `100`)

#### Example Request:
```bash
curl -X GET "https://graph.facebook.com/v26.0/1234567890/owned_product_catalogs?fields=id,name,product_count,vertical&limit=50&access_token=EAAB..."
```

#### Example Response:
```json
{
  "data": [
    {
      "id": "987654321012345",
      "name": "Acme Retail Store Catalog",
      "product_count": 142,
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

> **Source:** [Meta Commerce Platform: Business Owned Product Catalogs](https://developers.facebook.com/docs/graph-api/reference/business/owned_product_catalogs)

---

### 3.2 Create a New Product Catalog
To create a catalog programmatically under a business portfolio:

- **Method:** `POST`
- **Endpoint:** `https://graph.facebook.com/v26.0/{business_id}/owned_product_catalogs`
- **Request Body:**
  ```json
  {
    "name": "Digital Dose Store Catalog",
    "vertical": "commerce"
  }
  ```

---

## 4. Connecting Catalogs to WhatsApp Business Accounts (WABA)

A catalog must be explicitly linked to a WhatsApp Business Account before any product messages can be sent or before the storefront can appear on WhatsApp.

> **Important Constraint:** In Meta's architecture, a WhatsApp Business Account (WABA) can typically be linked to **only one** active product catalog at a time. Attempting to link another catalog without unlinking the existing one will result in an error or a stale association.

### 4.1 Get Catalogs Connected to a WABA
- **Method:** `GET`
- **Endpoint:** `https://graph.facebook.com/v26.0/{waba_id}/product_catalogs`

#### Example Request:
```bash
curl -X GET "https://graph.facebook.com/v26.0/{waba_id}/product_catalogs?access_token=EAAB..."
```

#### Example Response:
```json
{
  "data": [
    {
      "id": "987654321012345",
      "name": "Acme Retail Store Catalog",
      "vertical": "commerce"
    }
  ]
}
```

### 4.2 Link a Catalog to a WABA
- **Method:** `POST`
- **Endpoint:** `https://graph.facebook.com/v26.0/{waba_id}/product_catalogs`
- **Body / URL-encoded parameters:**
  - `catalog_id`: The ID of the catalog to attach.

#### Example Request:
```bash
curl -X POST "https://graph.facebook.com/v26.0/{waba_id}/product_catalogs" \
  -H "Authorization: Bearer EAAB..." \
  -d "catalog_id=987654321012345"
```

#### Response:
```json
{
  "success": true
}
```

> **Source:** [Meta Graph API: WABA Product Catalogs](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/product_catalogs)

---

## 5. WhatsApp Commerce Settings per Phone Number

Once the catalog is linked at the WABA level, commerce capabilities (the shopping cart button and catalog storefront visibility) are enabled or toggled **per business phone number**.

### 5.1 Read Commerce Settings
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

### 5.2 Update Commerce Settings
Toggle the cart or catalog storefront visibility on the customer's WhatsApp chat UI.

- **Method:** `POST`
- **Endpoint:** `https://graph.facebook.com/v26.0/{phone_number_id}/whatsapp_commerce_settings`
- **Parameters:**
  - `is_cart_enabled`: `true` | `false` (Controls whether the cart icon and "Add to cart" buttons appear)
  - `is_catalog_visible`: `true` | `false` (Controls whether the business profile displays the catalog storefront icon)

#### Example Request:
```bash
curl -X POST "https://graph.facebook.com/v26.0/{phone_number_id}/whatsapp_commerce_settings" \
  -H "Authorization: Bearer EAAB..." \
  -d "is_cart_enabled=true" \
  -d "is_catalog_visible=true"
```

#### Response:
```json
{
  "success": true
}
```

> **Source:** [WhatsApp Business Platform: Commerce Settings Reference](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account-to-number-current-status/whatsapp_commerce_settings)

---

## 6. Product Inventory Management (Items Batch API)

Meta mandates the use of the **Catalog Items Batch API** for inserting, updating, and deleting products.

- **Endpoint:** `POST https://graph.facebook.com/v26.0/{catalog_id}/items_batch`
- **Batch Size Limit:** Up to 300 items per request.
- **Recommended Frequency:** Maximum 30 calls/minute per catalog to stay within rate limits.

### 6.1 Creating & Updating Products (Upsert)

The `allow_upsert: true` flag automatically creates items that do not exist, or updates them if they do exist based on `retailer_id`.

#### Request Structure:
```json
POST https://graph.facebook.com/v26.0/{catalog_id}/items_batch
Content-Type: application/json
Authorization: Bearer EAAB...

{
  "allow_upsert": true,
  "requests": [
    {
      "method": "CREATE",
      "retailer_id": "SKU-HEADPHONES-001",
      "data": {
        "name": "Wireless Noise Cancelling Headphones",
        "description": "High-fidelity audio with active noise cancellation and 30-hour battery life.",
        "availability": "in stock",
        "condition": "new",
        "price": "14999",
        "currency": "INR",
        "image_url": "https://cdn.example.com/products/headphones-black.jpg",
        "url": "https://example.com/products/headphones-001",
        "brand": "AcousticPro",
        "category": "Electronics > Audio > Headphones"
      }
    },
    {
      "method": "UPDATE",
      "retailer_id": "SKU-WATCH-002",
      "data": {
        "price": "4999",
        "availability": "in stock"
      }
    }
  ]
}
```

### 6.2 Deleting Products
To delete an item from the catalog:

```json
POST https://graph.facebook.com/v26.0/{catalog_id}/items_batch
Content-Type: application/json

{
  "requests": [
    {
      "method": "DELETE",
      "retailer_id": "SKU-OLD-ITEM-999"
    }
  ]
}
```

### 6.3 Batch API Response
The Items Batch API returns an asynchronous handle or status object:
```json
{
  "handles": [
    "EAA..."
  ],
  "validation_status": [
    {
      "retailer_id": "SKU-HEADPHONES-001",
      "errors": []
    }
  ]
}
```

> **Source:** [Meta Marketing API: Catalog Items Batch API](https://developers.facebook.com/documentation/ads-commerce/catalog/guides/manage-catalog-items/catalog-batch-api)

---

## 7. Product Schema Specifications

To be approved and displayed correctly on WhatsApp, products must adhere to Meta's Commerce Schema rules:

### Standard Product Attributes

| Field Name | Type | Required? | Allowed Values / Format | Description |
|---|---|---|---|---|
| `retailer_id` | String | **Yes** | Alphanumeric (max 100 chars) | Unique merchant SKU/ID for the item. Must be stable. |
| `name` | String | **Yes** | Max 150 chars | Title/Name of the product. |
| `description` | String | **Yes** | Max 5000 chars | Clean description. No promotional URLs or all-caps. |
| `availability` | Enum | **Yes** | `in stock`, `out of stock`, `preorder`, `available for order`, `discontinued`, `pending`, `mark_as_sold` | Stock status. Defaults to `in stock`. |
| `condition` | Enum | **Yes** | `new`, `refurbished`, `used`, `used_like_new`, `used_good`, `used_fair`, `cpo`, `open_box_new` | Condition. Defaults to `new`. |
| `price` | String | **Yes** | Number or cents format (e.g. `"149.99"` or `"14999"` depending on catalog configuration) | Item price in target currency. |
| `currency` | String | **Yes** | ISO 4217 standard 3-letter code (e.g. `USD`, `INR`, `EUR`, `AED`) | Transaction currency. |
| `image_url` | String | **Yes** | Valid HTTPS URL | Product image. Min 500x500 px (recommend 1024x1024 px square, JPEG/PNG). |
| `url` | String | **Yes** | Valid HTTPS URL | Product detail page or checkout link on business website. |
| `brand` | String | Recommended | Max 100 chars | Brand or manufacturer name. |
| `category` | String | Optional | Google Product Category string or taxonomy ID | Meta product taxonomy category. |

> **Source:** [Meta Graph API: Product Item Reference](https://developers.facebook.com/docs/graph-api/reference/product-item/)

---

## 8. Querying Products from a Catalog

To read products for display in the local UI or syncing:

- **Method:** `GET`
- **Endpoint:** `https://graph.facebook.com/v26.0/{catalog_id}/products`
- **Query Parameters:**
  - `fields`: `id,retailer_id,name,description,price,currency,image_url,url,availability,condition,brand,category`
  - `limit`: `25` to `100`
  - `filter`: Optional JSON filter expression

#### Example Request:
```bash
curl -X GET "https://graph.facebook.com/v26.0/{catalog_id}/products?fields=id,retailer_id,name,description,price,currency,image_url,availability&limit=50&access_token=EAAB..."
```

#### Example Response:
```json
{
  "data": [
    {
      "id": "100203040506070",
      "retailer_id": "SKU-HEADPHONES-001",
      "name": "Wireless Noise Cancelling Headphones",
      "description": "High-fidelity audio with active noise cancellation...",
      "price": "149.99",
      "currency": "USD",
      "image_url": "https://cdn.example.com/products/headphones-black.jpg",
      "availability": "in stock"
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

## 9. Product Sets (Collections)

Product sets allow grouping items into curated collections (e.g. "Summer Collection", "Under $50", "Bestsellers") which can then be highlighted in Multi-Product Messages.

### Create a Product Set
- **Method:** `POST`
- **Endpoint:** `https://graph.facebook.com/v26.0/{catalog_id}/product_sets`
- **Parameters:**
  - `name`: Display name of the set
  - `filter`: Filter criteria (e.g. matching specific `retailer_id`s or categories)

#### Example Request:
```bash
curl -X POST "https://graph.facebook.com/v26.0/{catalog_id}/product_sets" \
  -H "Authorization: Bearer EAAB..." \
  -F "name=Featured Electronics" \
  -F "filter={\"retailer_id\": {\"is_any\": [\"SKU-HEADPHONES-001\", \"SKU-WATCH-002\"]}}"
```

> **Source:** [Meta Marketing API: Product Sets](https://developers.facebook.com/docs/marketing-api/catalog/guides/product-sets)

---

## 10. Sending Catalog & Product Messages in WhatsApp

All catalog messaging runs through the standard WhatsApp Cloud API endpoint:  
`POST https://graph.facebook.com/v26.0/{phone_number_id}/messages`

There are three primary interactive formats and one template format.

### 10.1 Catalog Message (Full Storefront)
Displays a message with a "View catalog" button that opens the business's entire catalog inside WhatsApp.

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "+919876543210",
  "type": "interactive",
  "interactive": {
    "type": "catalog_message",
    "body": {
      "text": "Explore our full product catalog and enjoy exclusive offers today!"
    },
    "action": {
      "name": "catalog_message",
      "parameters": {
        "thumbnail_product_retailer_id": "SKU-HEADPHONES-001"
      }
    },
    "footer": {
      "text": "Tap below to browse our inventory"
    }
  }
}
```
*Note:* The `thumbnail_product_retailer_id` is optional. If omitted, WhatsApp automatically renders the first product in the catalog as the thumbnail.

---

### 10.2 Single-Product Message (SPM)
Highlights a single product with a "View" button that opens the product details sheet.

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "+919876543210",
  "type": "interactive",
  "interactive": {
    "type": "product",
    "body": {
      "text": "Here is the item you inquired about:"
    },
    "footer": {
      "text": "Limited stock available"
    },
    "action": {
      "catalog_id": "987654321012345",
      "product_retailer_id": "SKU-HEADPHONES-001"
    }
  }
}
```

---

### 10.3 Multi-Product Message (MPM)
Organizes up to **30 products** across different sections. Perfect for category menus or customized product recommendations.

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "+919876543210",
  "type": "interactive",
  "interactive": {
    "type": "product_list",
    "header": {
      "type": "text",
      "text": "Trending Gadgets"
    },
    "body": {
      "text": "Check out our top-rated audio and wearable devices:"
    },
    "footer": {
      "text": "Fast shipping available"
    },
    "action": {
      "catalog_id": "987654321012345",
      "sections": [
        {
          "title": "Audio Essentials",
          "product_items": [
            { "product_retailer_id": "SKU-HEADPHONES-001" },
            { "product_retailer_id": "SKU-EARBUDS-002" }
          ]
        },
        {
          "title": "Smart Wearables",
          "product_items": [
            { "product_retailer_id": "SKU-WATCH-002" }
          ]
        }
      ]
    }
  }
}
```

---

### 10.4 Catalog Template Message (Pre-Approved Marketing Template)
Used for initiating conversations outside the 24-hour service window.

```json
POST https://graph.facebook.com/v26.0/{waba_id}/message_templates
{
  "name": "seasonal_sale_catalog_alert",
  "language": "en_US",
  "category": "MARKETING",
  "components": [
    {
      "type": "BODY",
      "text": "Hi {{1}}, our Summer Flash Sale is now live! Browse our latest items directly on WhatsApp:",
      "example": {
        "body_text": [["John"]]
      }
    },
    {
      "type": "FOOTER",
      "text": "Digital Dose Store"
    },
    {
      "type": "BUTTONS",
      "buttons": [
        {
          "type": "CATALOG",
          "text": "View catalog"
        }
      ]
    }
  ]
}
```
*Note:* The button text for a `CATALOG` template button is fixed by Meta and **must** be `"View catalog"`.

> **Source:** [WhatsApp Cloud API: Interactive Messages Guide](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages#interactive-messages)

---

## 11. Inbound Order & Cart Webhook Processing

When a customer browses the catalog, adds products to their cart, and taps **"Send to Business"** / **"Send Order"**, WhatsApp delivers an inbound webhook payload to your webhook listener.

### Webhook Payload Structure (`type: "order"`)
The incoming webhook will have `field: "messages"`, and inside `entry[].changes[].value.messages[]`, the message object will have `type: "order"`.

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
                "profile": {
                  "name": "Jane Doe"
                },
                "wa_id": "919876543210"
              }
            ],
            "messages": [
              {
                "from": "919876543210",
                "id": "wamid.HBgLMOTE5ODc...",
                "timestamp": "1727934000",
                "type": "order",
                "order": {
                  "catalog_id": "987654321012345",
                  "text": "Please deliver to 42 MG Road, Bangalore by evening.",
                  "product_items": [
                    {
                      "product_retailer_id": "SKU-HEADPHONES-001",
                      "quantity": 1,
                      "item_price": 149.99,
                      "currency": "USD"
                    },
                    {
                      "product_retailer_id": "SKU-WATCH-002",
                      "quantity": 2,
                      "item_price": 49.99,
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

### Order Handling Workflow
1. **Extract Order Data:** Capture `order.catalog_id`, `order.product_items`, customer note `order.text`, and customer `from` phone number.
2. **Order Verification & Persistence:** Look up the items in your local database using `product_retailer_id`, compute totals, check inventory availability, and store as an `Order` record in Drizzle ORM.
3. **Conversational Feedback:** Send an immediate WhatsApp response confirming the order:
   - For Cash-on-Delivery / Manual: Send a confirmation message with the generated Order ID and delivery estimation.
   - For Digital Payment: Send an external payment link (e.g. Razorpay/Stripe checkout URL) or initiate an `order_details` WhatsApp Payment message.

> **Source:** [Meta Webhooks: Order Messages Inbound](https://developers.facebook.com/docs/whatsapp/on-premises/webhooks/inbound/order-messages)

---

## 12. Catalog Diagnostics & Error Handling

### 12.1 Checking Catalog Diagnostics
To detect product rejections, missing required fields, or WhatsApp Commerce Policy violations:
- **Endpoint:** `GET https://graph.facebook.com/v26.0/{catalog_id}/diagnostics`
- Returns diagnostic groups highlighting `affected_entity`, `error_code`, `message`, and `affected_features`.

### 12.2 Common Error Codes & Mitigations

| Error Code | Error Subcode / Message | Root Cause | Solution |
|---|---|---|---|
| `80009` | *Rate limit reached for catalog* | Too many batch calls within 1 minute | Enqueue operations with BullMQ; limit batch frequency to ≤30 requests/min. |
| `131009` | *Parameter value is not valid* | Invalid or missing `product_retailer_id` in SPM/MPM, or product status is rejected/inactive | Ensure product is approved in Commerce Manager and `product_retailer_id` matches exactly. |
| `131053` | *Catalog not connected* | Attempting to send product message from a phone number whose WABA has no catalog attached | Call `POST /{waba_id}/product_catalogs` with valid `catalog_id`. |
| `131054` | *Catalog is empty* | Catalog has 0 approved in-stock products | Populate catalog items via `/{catalog_id}/items_batch` before sending messages. |

---

## 13. Recommended Architecture for this Codebase

To incorporate this cleanly into the existing Next.js / TypeScript / Drizzle codebase:

### Proposed File Structure
```
lib/meta/
├── catalog.ts              # Catalog discovery, linking, items_batch CRUD, product queries
├── commerce-settings.ts    # Phone number commerce settings (cart & storefront visibility)
└── types/catalog.ts        # Typed interfaces for products, batch requests, and orders

app/api/meta/
├── catalogs/route.ts       # List/create catalogs & sync products
├── catalogs/connect/route.ts # Connect catalog to WABA
└── commerce-settings/route.ts # Toggle cart / catalog visibility
```

### Proposed Database Schema Addition (`drizzle/schema.ts`)
```typescript
// Catalogs Table
export const catalogs = pgTable("catalogs", {
  id: text("id").primaryKey(), // Meta catalog_id
  businessId: text("business_id").notNull(),
  name: text("name").notNull(),
  productCount: integer("product_count").default(0),
  vertical: text("vertical").default("commerce"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// Catalog Products Cache / Inventory Table
export const catalogProducts = pgTable("catalog_products", {
  id: text("id").primaryKey(), // Meta product item ID
  catalogId: text("catalog_id").references(() => catalogs.id, { onDelete: "cascade" }),
  retailerId: text("retailer_id").notNull(), // SKU
  name: text("name").notNull(),
  description: text("description"),
  price: numeric("price", { precision: 12, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).notNull(),
  imageUrl: text("image_url").notNull(),
  url: text("url"),
  availability: varchar("availability", { length: 30 }).default("in stock").notNull(),
  condition: varchar("condition", { length: 30 }).default("new").notNull(),
  brand: text("brand"),
  category: text("category"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

// WhatsApp Orders Table
export const whatsappOrders = pgTable("whatsapp_orders", {
  id: text("id").primaryKey(), // generated UUID
  wamid: text("wamid").notNull().unique(), // WhatsApp Message ID
  wabaId: text("waba_id").notNull(),
  phoneNumberId: text("phone_number_id").notNull(),
  customerPhone: text("customer_phone").notNull(),
  customerName: text("customer_name"),
  catalogId: text("catalog_id").notNull(),
  items: jsonb("items").$type<Array<{
    retailerId: string;
    quantity: number;
    itemPrice: number;
    currency: string;
  }>>().notNull(),
  customerNote: text("customer_note"),
  status: varchar("status", { length: 30 }).default("pending").notNull(), // pending, confirmed, fulfilled, cancelled
  createdAt: timestamp("created_at").defaultNow().notNull(),
});
```

---

## 14. Primary Documentation References

All findings in this document are synthesized from official Meta documentation:
1. **Catalog Overview & Architecture:**  
   [Meta Commerce Platform: Catalogs](https://developers.facebook.com/docs/commerce-platform/catalog)
2. **Catalog Items Batch API Guide:**  
   [Meta Ads & Commerce: Catalog Batch API](https://developers.facebook.com/documentation/ads-commerce/catalog/guides/manage-catalog-items/catalog-batch-api)
3. **Graph API Reference for Product Items:**  
   [Meta Graph API: Product Item Node](https://developers.facebook.com/docs/graph-api/reference/product-item/)
4. **WABA Product Catalogs Association:**  
   [Meta Graph API: WhatsApp Business Account Product Catalogs](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/product_catalogs)
5. **WhatsApp Commerce Settings Reference:**  
   [Meta Graph API: WhatsApp Commerce Settings](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account-to-number-current-status/whatsapp_commerce_settings)
6. **WhatsApp Cloud API Interactive Messages:**  
   [Meta WhatsApp Cloud API: Sending Product & Catalog Messages](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages#interactive-messages)
7. **WhatsApp Inbound Order Webhook Reference:**  
   [Meta WhatsApp Business API: Order Messages Webhook](https://developers.facebook.com/docs/whatsapp/on-premises/webhooks/inbound/order-messages)
8. **Graph API v26.0 Changelog:**  
   [Meta Graph API v26.0 Release Notes](https://developers.facebook.com/docs/graph-api/changelog/version26.0)
