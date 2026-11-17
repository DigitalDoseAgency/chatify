import { META_API_VERSION } from "./constants";
import { redisConnection } from "@/bullmq/redis";

/**
 * Meta Product Catalog Representation
 */
export interface MetaCatalog {
  id: string;
  name: string;
  product_count?: number;
  vertical?: string;
  business?: {
    id: string;
    name?: string;
  };
  is_active?: boolean;
}

/**
 * WhatsApp Phone Number Commerce Settings
 */
export interface MetaCommerceSettings {
  is_cart_enabled: boolean;
  is_catalog_visible: boolean;
}

/**
 * Token Permission Inspection Result
 */
export interface CatalogPermissionCheckResult {
  hasPermission: boolean;
  grantedScopes: string[];
  missingScopes: string[];
  error?: string;
}

/**
 * Meta Product Item Representation
 */
export interface MetaProductItem {
  id: string;
  retailer_id: string;
  name: string;
  description?: string;
  price?: string;
  sale_price?: string;
  currency?: string;
  availability?: string;
  condition?: string;
  image_url?: string;
  url?: string;
  brand?: string;
  category?: string;
  review_status?: "approved" | "pending" | "rejected" | "outdated" | string;
  review_rejection_reasons?: string[];
}

/**
 * Product Item Input for Mutations
 */
export interface ProductInput {
  retailer_id: string;
  title: string;
  description: string;
  price: string; // e.g. "149.99 USD" or numeric formatted
  sale_price?: string;
  currency: string;
  availability: "in stock" | "out of stock" | "preorder" | "available for order";
  condition?: "new" | "refurbished" | "used";
  image_link: string;
  link: string;
  brand?: string;
  category?: string;
}

const CACHE_TTL_SECONDS = 300; // 5-minute Redis TTL

function isRedisReady(): boolean {
  return Boolean(redisConnection && redisConnection.status === "ready");
}

/**
 * Safe Redis GET helper that fails open
 */
async function getFromCache<T>(key: string): Promise<T | null> {
  if (!isRedisReady()) return null;
  try {
    const raw = await redisConnection.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (err) {
    console.warn(`[Catalog Redis Cache Read Warning] Key: ${key}`, err);
    return null;
  }
}

/**
 * Safe Redis SET helper that fails open
 */
async function setInCache(key: string, data: unknown, ttl = CACHE_TTL_SECONDS): Promise<void> {
  if (!isRedisReady()) return;
  try {
    await redisConnection.setex(key, ttl, JSON.stringify(data));
  } catch (err) {
    console.warn(`[Catalog Redis Cache Write Warning] Key: ${key}`, err);
  }
}

/**
 * Safe Redis Invalidation helper
 */
export async function invalidateCatalogCache(options?: {
  businessId?: string;
  catalogId?: string;
  wabaId?: string;
}): Promise<void> {
  if (!isRedisReady()) return;
  try {
    const pipeline = redisConnection.pipeline();
    if (options?.businessId) {
      pipeline.del(`catalog:business:${options.businessId}:accessible`);
    }
    if (options?.wabaId) {
      pipeline.del(`catalog:waba:${options.wabaId}:active`);
    }
    if (options?.catalogId) {
      pipeline.del(`catalog:products:${options.catalogId}`);
    }
    await pipeline.exec();
  } catch (err) {
    console.warn("[Catalog Redis Invalidation Warning]:", err);
  }
}

/**
 * Inspect whether the given access token has the `catalog_management` permission granted.
 */
export async function checkCatalogPermission(
  accessToken: string
): Promise<CatalogPermissionCheckResult> {
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/me/permissions?access_token=${encodeURIComponent(
      accessToken
    )}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
    });
    const json = await res.json();

    if (!res.ok || json.error) {
      return {
        hasPermission: false,
        grantedScopes: [],
        missingScopes: ["catalog_management"],
        error: json.error?.message || `HTTP ${res.status}: Failed to inspect permissions`,
      };
    }

    const permissions: Array<{ permission: string; status: string }> = Array.isArray(
      json.data
    )
      ? json.data
      : [];

    const granted = permissions
      .filter((p) => p.status === "granted")
      .map((p) => p.permission);

    const hasPermission = granted.includes("catalog_management");
    const missingScopes = hasPermission ? [] : ["catalog_management"];

    return {
      hasPermission,
      grantedScopes: granted,
      missingScopes,
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Network error inspecting token permissions";
    return {
      hasPermission: false,
      grantedScopes: [],
      missingScopes: ["catalog_management"],
      error: msg,
    };
  }
}

/**
 * Resolve Meta Business Portfolio ID from WABA
 */
export async function getBusinessPortfolioId(
  wabaId: string,
  accessToken: string
): Promise<string | null> {
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}?fields=owner_business_info&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    const json = await res.json();

    if (res.ok && json.owner_business_info?.id) {
      return String(json.owner_business_info.id);
    }
  } catch (err) {
    console.warn(`[Catalog getBusinessPortfolioId Error] wabaId: ${wabaId}`, err);
  }

  // Fallback: /me/businesses
  try {
    const meBizUrl = `https://graph.facebook.com/${META_API_VERSION}/me/businesses?fields=id,name&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const bizRes = await fetch(meBizUrl, { headers: { Accept: "application/json" } });
    const bizJson = await bizRes.json();
    if (bizRes.ok && Array.isArray(bizJson.data) && bizJson.data.length > 0) {
      return String(bizJson.data[0].id);
    }
  } catch (err) {
    console.warn("[Catalog fallback to /me/businesses Error]", err);
  }

  return null;
}

/**
 * Get all accessible product catalogs for a business portfolio (owned + client catalogs)
 */
export async function getAccessibleCatalogs(
  businessId: string,
  accessToken: string,
  forceRefresh = false
): Promise<MetaCatalog[]> {
  const cacheKey = `catalog:business:${businessId}:accessible`;
  if (!forceRefresh) {
    const cached = await getFromCache<MetaCatalog[]>(cacheKey);
    if (cached) return cached;
  }

  const catalogsMap = new Map<string, MetaCatalog>();

  // 1. Fetch Owned Catalogs
  try {
    const ownedUrl = `https://graph.facebook.com/${META_API_VERSION}/${businessId}/owned_product_catalogs?fields=id,name,product_count,vertical,business&limit=50&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const res = await fetch(ownedUrl, { headers: { Accept: "application/json" } });
    const json = await res.json();
    if (res.ok && Array.isArray(json.data)) {
      for (const item of json.data) {
        catalogsMap.set(String(item.id), {
          id: String(item.id),
          name: item.name || "Untitled Catalog",
          product_count: typeof item.product_count === "number" ? item.product_count : 0,
          vertical: item.vertical || "commerce",
          business: item.business,
        });
      }
    }
  } catch (err) {
    console.warn(`[getAccessibleCatalogs owned_product_catalogs Error] businessId: ${businessId}`, err);
  }

  // 2. Fetch Client / Partner Catalogs
  try {
    const clientUrl = `https://graph.facebook.com/${META_API_VERSION}/${businessId}/client_product_catalogs?fields=id,name,product_count,vertical,business&limit=50&access_token=${encodeURIComponent(
      accessToken
    )}`;
    const res = await fetch(clientUrl, { headers: { Accept: "application/json" } });
    const json = await res.json();
    if (res.ok && Array.isArray(json.data)) {
      for (const item of json.data) {
        if (!catalogsMap.has(String(item.id))) {
          catalogsMap.set(String(item.id), {
            id: String(item.id),
            name: item.name || "Untitled Catalog",
            product_count: typeof item.product_count === "number" ? item.product_count : 0,
            vertical: item.vertical || "commerce",
            business: item.business,
          });
        }
      }
    }
  } catch (err) {
    console.warn(`[getAccessibleCatalogs client_product_catalogs Error] businessId: ${businessId}`, err);
  }

  const result = Array.from(catalogsMap.values());
  await setInCache(cacheKey, result);
  return result;
}

/**
 * Fetch the currently linked active catalog for a WhatsApp Business Account (WABA)
 */
export async function getConnectedWabaCatalog(
  wabaId: string,
  accessToken: string,
  forceRefresh = false
): Promise<MetaCatalog | null> {
  const cacheKey = `catalog:waba:${wabaId}:active`;
  if (!forceRefresh) {
    const cached = await getFromCache<MetaCatalog>(cacheKey);
    if (cached) return cached;
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/product_catalogs?fields=id,name,product_count,vertical&access_token=${encodeURIComponent(
    accessToken
  )}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const json = await res.json();

  if (res.ok && Array.isArray(json.data) && json.data.length > 0) {
    const first = json.data[0];
    const catalog: MetaCatalog = {
      id: String(first.id),
      name: first.name || "WhatsApp Catalog",
      product_count: typeof first.product_count === "number" ? first.product_count : undefined,
      vertical: first.vertical || "commerce",
      is_active: true,
    };
    await setInCache(cacheKey, catalog);
    return catalog;
  }

  return null;
}

/**
 * Create a new Commerce Product Catalog under a Meta Business Portfolio
 */
export async function createCatalog(
  businessId: string,
  name: string,
  accessToken: string
): Promise<{ id: string }> {
  const url = `https://graph.facebook.com/${META_API_VERSION}/${businessId}/owned_product_catalogs`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    body: JSON.stringify({
      name: name.trim(),
      vertical: "commerce",
    }),
  });

  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(
      json.error?.message || `Failed to create catalog (HTTP ${res.status})`
    );
  }

  await invalidateCatalogCache({ businessId });
  return { id: String(json.id) };
}

/**
 * Update/rename an existing catalog
 */
export async function updateCatalog(
  catalogId: string,
  name: string,
  accessToken: string
): Promise<{ success: boolean }> {
  const url = `https://graph.facebook.com/${META_API_VERSION}/${catalogId}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    body: JSON.stringify({
      name: name.trim(),
    }),
  });

  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(
      json.error?.message || `Failed to update catalog (HTTP ${res.status})`
    );
  }

  await invalidateCatalogCache({ catalogId });
  return { success: true };
}

/**
 * Delete a product catalog
 */
export async function deleteCatalog(
  catalogId: string,
  accessToken: string,
  businessId?: string
): Promise<{ success: boolean }> {
  const url = `https://graph.facebook.com/${META_API_VERSION}/${catalogId}?access_token=${encodeURIComponent(
    accessToken
  )}`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: { Accept: "application/json" },
  });

  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(
      json.error?.message || `Failed to delete catalog (HTTP ${res.status})`
    );
  }

  await invalidateCatalogCache({ catalogId, businessId });
  return { success: true };
}

/**
 * Retrieve WhatsApp commerce settings for a phone number
 */
export async function getWhatsAppCommerceSettings(
  phoneNumberId: string,
  accessToken: string
): Promise<MetaCommerceSettings> {
  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/whatsapp_commerce_settings?access_token=${encodeURIComponent(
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

  // Fallback defaults
  return { is_cart_enabled: true, is_catalog_visible: true };
}

/**
 * Update WhatsApp commerce settings for a phone number
 */
export async function updateWhatsAppCommerceSettings(
  phoneNumberId: string,
  settings: Partial<MetaCommerceSettings>,
  accessToken: string
): Promise<{ success: boolean }> {
  const formBody = new URLSearchParams();
  if (settings.is_cart_enabled !== undefined) {
    formBody.set("is_cart_enabled", String(settings.is_cart_enabled));
  }
  if (settings.is_catalog_visible !== undefined) {
    formBody.set("is_catalog_visible", String(settings.is_catalog_visible));
  }

  // Meta Graph API POST /{phone-number-id}/whatsapp_commerce_settings accepts parameters
  // via URL query string and/or form-urlencoded body. We include both along with access_token
  // to ensure full compatibility across Graph API versions and reverse proxy configurations.
  const queryParams = new URLSearchParams(formBody);
  queryParams.set("access_token", accessToken);

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/whatsapp_commerce_settings?${queryParams.toString()}`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    body: formBody.toString(),
  });

  const json = await res.json();
  if (!res.ok || json.error) {
    const errorMsg = json.error?.message || `Failed to update commerce settings for phone ${phoneNumberId}`;
    if (json.error?.code === 10 || errorMsg.includes("permission for this action")) {
      throw new Error(
        `(#10) Application does not have permission for this action. Your Meta access token requires 'whatsapp_business_management' permission and Full Control (Manage WABA) asset assignment in Meta Business Suite.`
      );
    }
    throw new Error(errorMsg);
  }

  return { success: true };
}

/**
 * Atomically switch the active catalog on a WABA and sync commerce settings across phone numbers
 */
export async function switchWabaCatalog(params: {
  wabaId: string;
  currentCatalogId?: string | null;
  newCatalogId: string;
  accessToken: string;
  businessId?: string;
  verifiedPhoneNumbers?: string[];
}): Promise<{ success: boolean; catalogId: string }> {
  const {
    wabaId,
    currentCatalogId,
    newCatalogId,
    accessToken,
    businessId,
    verifiedPhoneNumbers = [],
  } = params;

  // 1. If currently connected to a catalog, unlink it first
  if (currentCatalogId && currentCatalogId !== newCatalogId) {
    try {
      const unlinkUrl = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/product_catalogs?catalog_id=${encodeURIComponent(
        currentCatalogId
      )}&access_token=${encodeURIComponent(accessToken)}`;
      const unlinkRes = await fetch(unlinkUrl, {
        method: "DELETE",
        headers: { Accept: "application/json" },
      });
      const unlinkJson = await unlinkRes.json();
      if (!unlinkRes.ok && unlinkJson.error?.code !== 100) {
        console.warn(
          `[switchWabaCatalog Unlink Warning] Could not cleanly unlink ${currentCatalogId}:`,
          unlinkJson.error?.message
        );
      }
    } catch (err) {
      console.warn("[switchWabaCatalog Unlink Error]:", err);
    }
  }

  // 2. Link the new catalog to WABA
  const linkUrl = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/product_catalogs`;
  const formBody = new URLSearchParams();
  formBody.set("catalog_id", newCatalogId);

  const linkRes = await fetch(linkUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    body: formBody.toString(),
  });

  const linkJson = await linkRes.json();
  if (!linkRes.ok || linkJson.error) {
    // Check for single catalog limit error (subcode 2388027)
    if (linkJson.error?.error_subcode === 2388027) {
      throw new Error(
        "WhatsApp Business Accounts only support one active catalog. Please unlink existing catalog first."
      );
    }
    throw new Error(
      linkJson.error?.message || `Failed to link catalog ${newCatalogId} to WABA ${wabaId}`
    );
  }

  // 3. Synchronize commerce settings across all verified phone numbers
  for (const phoneId of verifiedPhoneNumbers) {
    try {
      await updateWhatsAppCommerceSettings(
        phoneId,
        { is_catalog_visible: true, is_cart_enabled: true },
        accessToken
      );
    } catch (err) {
      console.warn(`[switchWabaCatalog] Failed to sync commerce settings for phone ${phoneId}:`, err);
    }
  }

  // 4. Invalidate Redis Caches
  await invalidateCatalogCache({
    businessId,
    wabaId,
    catalogId: newCatalogId,
  });

  return { success: true, catalogId: newCatalogId };
}

/**
 * Retrieve paginated product items from a catalog
 */
export async function getCatalogProducts(
  catalogId: string,
  accessToken: string,
  options?: { limit?: number; after?: string; forceRefresh?: boolean }
): Promise<{ products: MetaProductItem[]; paging?: Record<string, unknown> }> {
  const limit = options?.limit || 50;
  const cacheKey = `catalog:products:${catalogId}:${limit}:${options?.after || "first"}`;

  if (!options?.forceRefresh) {
    const cached = await getFromCache<{ products: MetaProductItem[]; paging?: Record<string, unknown> }>(
      cacheKey
    );
    if (cached) return cached;
  }

  const params = new URLSearchParams({
    fields:
      "id,retailer_id,name,description,price,sale_price,currency,availability,condition,image_url,url,brand,category,review_status,review_rejection_reasons",
    limit: String(limit),
    access_token: accessToken,
  });
  if (options?.after) {
    params.set("after", options.after);
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${catalogId}/products?${params.toString()}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const json = await res.json();

  if (!res.ok || json.error) {
    throw new Error(
      json.error?.message || `Failed to fetch products for catalog ${catalogId}`
    );
  }

  const products: MetaProductItem[] = Array.isArray(json.data)
    ? json.data.map((item: any) => ({
        id: String(item.id),
        retailer_id: item.retailer_id || String(item.id),
        name: item.name || "Untitled Product",
        description: item.description,
        price: item.price,
        sale_price: item.sale_price,
        currency: item.currency,
        availability: item.availability || "in stock",
        condition: item.condition || "new",
        image_url: item.image_url,
        url: item.url,
        brand: item.brand,
        category: item.category,
        review_status: item.review_status || "approved",
        review_rejection_reasons: Array.isArray(item.review_rejection_reasons)
          ? item.review_rejection_reasons
          : [],
      }))
    : [];

  const responsePayload = {
    products,
    paging: json.paging,
  };

  await setInCache(cacheKey, responsePayload);
  return responsePayload;
}

/**
 * Check status of an asynchronous catalog items batch request
 */
export async function checkBatchStatus(
  catalogId: string,
  handle: string,
  accessToken: string
): Promise<{
  status: "Scheduled" | "Dispatched" | "Started" | "Finished" | "Error" | "Canceled" | string;
  num_persisted_items?: number;
  errors?: any[];
}> {
  const url = `https://graph.facebook.com/${META_API_VERSION}/${catalogId}/check_batch_request_status?handle=${encodeURIComponent(
    handle
  )}&access_token=${encodeURIComponent(accessToken)}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  const json = await res.json();

  if (!res.ok || json.error) {
    throw new Error(
      json.error?.message || "Failed to check catalog batch request status"
    );
  }

  return {
    status: json.status || "Finished",
    num_persisted_items: json.num_persisted_items,
    errors: json.errors,
  };
}

/**
 * Create or Upsert a product item using Meta items_batch with short-polling status verification
 */
export async function createProductItemBatch(
  catalogId: string,
  product: ProductInput,
  accessToken: string
): Promise<{ success: boolean; handle?: string }> {
  // Format price if only number was passed
  let formattedPrice = product.price.trim();
  if (!formattedPrice.includes(product.currency)) {
    formattedPrice = `${formattedPrice} ${product.currency}`;
  }

  const payload = {
    item_type: "PRODUCT_ITEM",
    requests: [
      {
        method: "CREATE",
        data: {
          id: product.retailer_id.trim(),
          title: product.title.trim(),
          description: product.description.trim(),
          price: formattedPrice,
          currency: product.currency.trim(),
          availability: product.availability,
          condition: product.condition || "new",
          link: product.link.trim(),
          image_link: product.image_link.trim(),
          brand: product.brand?.trim(),
          category: product.category?.trim(),
        },
      },
    ],
  };

  const url = `https://graph.facebook.com/${META_API_VERSION}/${catalogId}/items_batch`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(
      json.error?.message || `Failed to submit product batch to Meta (HTTP ${res.status})`
    );
  }

  const handle = Array.isArray(json.handles) ? json.handles[0] : json.h || null;

  // Short-poll up to 3 seconds for batch resolution if handle is returned
  if (handle) {
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 600));
      try {
        const status = await checkBatchStatus(catalogId, handle, accessToken);
        if (status.status === "Finished") {
          break;
        }
        if (status.status === "Error" && status.errors && status.errors.length > 0) {
          const firstErr = status.errors[0];
          throw new Error(firstErr.message || "Meta rejected product item validation");
        }
      } catch (pollErr: any) {
        if (pollErr.message?.includes("Meta rejected")) throw pollErr;
      }
    }
  }

  await invalidateCatalogCache({ catalogId });
  return { success: true, handle };
}

/**
 * Update an existing product item directly or via items_batch
 */
export async function updateProductItem(
  productItemId: string,
  updateData: Partial<ProductInput>,
  accessToken: string,
  catalogId?: string
): Promise<{ success: boolean; handle?: string }> {
  let formattedPrice = updateData.price ? updateData.price.trim() : undefined;
  if (formattedPrice && updateData.currency && !formattedPrice.includes(updateData.currency)) {
    formattedPrice = `${formattedPrice} ${updateData.currency}`;
  }

  let formattedSalePrice = updateData.sale_price ? updateData.sale_price.trim() : undefined;
  if (formattedSalePrice && updateData.currency && !formattedSalePrice.includes(updateData.currency)) {
    formattedSalePrice = `${formattedSalePrice} ${updateData.currency}`;
  }

  const body: Record<string, unknown> = {};
  if (updateData.title) {
    body.title = updateData.title.trim();
    body.name = updateData.title.trim(); // Meta direct node expects 'name'
  }
  if (updateData.description) body.description = updateData.description.trim();
  if (formattedPrice) body.price = formattedPrice;
  if (formattedSalePrice) body.sale_price = formattedSalePrice;
  if (updateData.currency) body.currency = updateData.currency.trim().toUpperCase();
  if (updateData.availability) body.availability = updateData.availability;
  if (updateData.condition) body.condition = updateData.condition;
  if (updateData.link) {
    body.link = updateData.link.trim();
    body.url = updateData.link.trim();
  }
  if (updateData.image_link) {
    body.image_link = updateData.image_link.trim();
    body.image_url = updateData.image_link.trim();
  }
  if (updateData.brand) body.brand = updateData.brand.trim();
  if (updateData.category) body.category = updateData.category.trim();

  let directNodeSuccess = false;
  let lastError: Error | null = null;

  // 1. Try Direct Product Item Node (POST /{productItemId})
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${productItemId}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });

    const json = await res.json();
    if (res.ok && !json.error) {
      directNodeSuccess = true;
    } else {
      lastError = new Error(
        json.error?.message || `Failed to update product item ${productItemId} (HTTP ${res.status})`
      );
    }
  } catch (err: any) {
    lastError = err instanceof Error ? err : new Error(String(err));
  }

  // 2. If Direct Node failed (e.g. items_batch data source restriction) and catalogId is available,
  // fallback to modern items_batch UPDATE
  if (!directNodeSuccess && catalogId) {
    const retailerId = updateData.retailer_id || productItemId;
    try {
      const batchPayload = {
        item_type: "PRODUCT_ITEM",
        requests: [
          {
            method: "UPDATE",
            data: {
              id: retailerId.trim(),
              ...(updateData.title ? { title: updateData.title.trim() } : {}),
              ...(updateData.description ? { description: updateData.description.trim() } : {}),
              ...(formattedPrice ? { price: formattedPrice } : {}),
              ...(formattedSalePrice ? { sale_price: formattedSalePrice } : {}),
              ...(updateData.currency ? { currency: updateData.currency.trim().toUpperCase() } : {}),
              ...(updateData.availability ? { availability: updateData.availability } : {}),
              ...(updateData.condition ? { condition: updateData.condition } : {}),
              ...(updateData.link ? { link: updateData.link.trim() } : {}),
              ...(updateData.image_link ? { image_link: updateData.image_link.trim() } : {}),
              ...(updateData.brand ? { brand: updateData.brand.trim() } : {}),
              ...(updateData.category ? { category: updateData.category.trim() } : {}),
            },
          },
        ],
      };

      const batchUrl = `https://graph.facebook.com/${META_API_VERSION}/${catalogId}/items_batch`;
      const batchRes = await fetch(batchUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
        body: JSON.stringify(batchPayload),
      });

      const batchJson = await batchRes.json();
      if (batchRes.ok && !batchJson.error) {
        directNodeSuccess = true;
      } else {
        throw new Error(
          batchJson.error?.message || `Failed to update product via items_batch (HTTP ${batchRes.status})`
        );
      }
    } catch (batchErr: any) {
      throw lastError || batchErr;
    }
  } else if (!directNodeSuccess) {
    throw lastError || new Error(`Failed to update product item ${productItemId}`);
  }

  if (catalogId) {
    await invalidateCatalogCache({ catalogId });
  }

  return { success: true };
}

/**
 * Delete a product item from a catalog
 */
export async function deleteProductItem(
  productItemId: string,
  catalogId: string,
  accessToken: string
): Promise<{ success: boolean }> {
  const url = `https://graph.facebook.com/${META_API_VERSION}/${productItemId}?access_token=${encodeURIComponent(
    accessToken
  )}`;
  const res = await fetch(url, {
    method: "DELETE",
    headers: { Accept: "application/json" },
  });

  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(
      json.error?.message || `Failed to delete product item ${productItemId}`
    );
  }

  await invalidateCatalogCache({ catalogId });
  return { success: true };
}
