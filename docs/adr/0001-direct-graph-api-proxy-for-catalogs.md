# 0001. Direct Graph API Proxy for Product Catalogs

We decided to use a Direct Meta Graph API Proxy with Redis TTL caching for WhatsApp Business product catalogs rather than maintaining mirrored PostgreSQL catalog and product tables.

## Context
A business tenant's product catalog is managed under Meta Commerce Manager and linked to their WhatsApp Business Account (WABA). In earlier revisions, product catalogs and items were mirrored into local database tables (`catalogs` and `catalog_products`). However, mirroring created synchronization drift: products edited or reviewed directly in Meta Commerce Manager became out of sync unless expensive background sync pipelines or catalog webhooks were continuously maintained.

## Decision
1. Treat Meta Graph API as the authoritative, single source of truth for all catalog and inventory records.
2. Store only the active `selectedCatalogId` (and commerce toggles `isCartEnabled`, `isCatalogVisible`) in `business_credentials`.
3. Proxy all catalog discovery, product lists, and CRUD mutations directly to Meta Graph API (`/owned_product_catalogs`, `/{catalog_id}/products`, `/{catalog_id}/items_batch`, and `/{product-item-id}`).
4. Cache product listings in Redis with a short TTL (e.g. 5–10 minutes) and invalidate the cache immediately upon any tenant mutation or manual refresh.

## Consequences
- Zero synchronization drift between Meta Commerce Manager and the portal.
- Greatly reduced PostgreSQL schema complexity and no database migration overhead for bulk inventory.
- Product search in the chat composer depends on Redis caching and Meta API availability.
