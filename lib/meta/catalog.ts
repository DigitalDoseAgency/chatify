import { META_API_VERSION } from "./constants";

export interface MetaCatalogItem {
  id: string;
  name: string;
  vertical?: string;
  product_count?: number;
  catalog_store?: any;
}

export interface ListCatalogsResult {
  success: boolean;
  catalogs: Array<{
    id: string;
    name: string;
    vertical?: string;
    productCount: number;
  }>;
  error?: string;
}

export interface WabaCatalogsResult {
  success: boolean;
  connectedCatalogs: Array<{
    id: string;
    name?: string;
    vertical?: string;
  }>;
  error?: string;
}

export interface ConnectCatalogResult {
  success: boolean;
  error?: string;
}

/**
 * Fetch product catalogs owned by a Meta Business Portfolio
 * Endpoint: GET https://graph.facebook.com/v26.0/{business_id}/owned_product_catalogs
 */
export async function listOwnedCatalogs(
  businessId: string,
  token: string
): Promise<ListCatalogsResult> {
  try {
    const cleanBusinessId = businessId.trim();
    const url = `https://graph.facebook.com/${META_API_VERSION}/${cleanBusinessId}/owned_product_catalogs?fields=id,name,vertical,product_count&limit=100`;

    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        success: false,
        catalogs: [],
        error: data.error?.message || `Failed to fetch catalogs: HTTP ${res.status}`,
      };
    }

    const rawList: MetaCatalogItem[] = data.data || [];
    const catalogs = rawList.map((item) => ({
      id: item.id,
      name: item.name || `Catalog ${item.id}`,
      vertical: item.vertical || "commerce",
      productCount: item.product_count || 0,
    }));

    return {
      success: true,
      catalogs,
    };
  } catch (err: any) {
    return {
      success: false,
      catalogs: [],
      error: err.message || "Network error fetching owned catalogs",
    };
  }
}

/**
 * Fetch product catalogs currently connected to a WhatsApp Business Account (WABA)
 * Endpoint: GET https://graph.facebook.com/v26.0/{waba_id}/product_catalogs
 */
export async function getWabaConnectedCatalogs(
  wabaId: string,
  token: string
): Promise<WabaCatalogsResult> {
  try {
    const cleanWabaId = wabaId.trim();
    const url = `https://graph.facebook.com/${META_API_VERSION}/${cleanWabaId}/product_catalogs?fields=id,name,vertical`;

    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        success: false,
        connectedCatalogs: [],
        error: data.error?.message || `Failed to fetch WABA catalogs: HTTP ${res.status}`,
      };
    }

    const rawList = data.data || [];
    const connectedCatalogs = rawList.map((item: any) => ({
      id: item.id,
      name: item.name,
      vertical: item.vertical,
    }));

    return {
      success: true,
      connectedCatalogs,
    };
  } catch (err: any) {
    return {
      success: false,
      connectedCatalogs: [],
      error: err.message || "Network error fetching WABA catalogs",
    };
  }
}

/**
 * Link a Meta Product Catalog to a WhatsApp Business Account (WABA)
 * Endpoint: POST https://graph.facebook.com/v26.0/{waba_id}/product_catalogs
 */
export async function connectCatalogToWaba(
  wabaId: string,
  catalogId: string,
  token: string
): Promise<ConnectCatalogResult> {
  try {
    const cleanWabaId = wabaId.trim();
    const cleanCatalogId = catalogId.trim();
    const url = `https://graph.facebook.com/${META_API_VERSION}/${cleanWabaId}/product_catalogs`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        catalog_id: cleanCatalogId,
      }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        success: false,
        error:
          data.error?.error_user_msg ||
          data.error?.message ||
          `Failed to link catalog to WABA: HTTP ${res.status}`,
      };
    }

    return {
      success: true,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || "Network error linking catalog to WABA",
    };
  }
}

/**
 * Disconnect a Product Catalog from a WhatsApp Business Account (WABA)
 * Endpoint: DELETE https://graph.facebook.com/v26.0/{waba_id}/product_catalogs
 */
export async function disconnectCatalogFromWaba(
  wabaId: string,
  catalogId: string,
  token: string
): Promise<ConnectCatalogResult> {
  try {
    const cleanWabaId = wabaId.trim();
    const cleanCatalogId = catalogId.trim();
    const url = `https://graph.facebook.com/${META_API_VERSION}/${cleanWabaId}/product_catalogs?catalog_id=${cleanCatalogId}`;

    const res = await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        success: false,
        error:
          data.error?.message || `Failed to unlink catalog from WABA: HTTP ${res.status}`,
      };
    }

    return {
      success: true,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || "Network error unlinking catalog from WABA",
    };
  }
}

/**
 * Fetch products from a catalog with pagination
 * Endpoint: GET https://graph.facebook.com/v26.0/{catalog_id}/products
 */
export async function fetchCatalogProducts(
  catalogId: string,
  token: string,
  options?: { limit?: number; after?: string }
): Promise<{
  success: boolean;
  products: any[];
  paging?: { cursors?: { before?: string; after?: string }; next?: string };
  error?: string;
}> {
  try {
    const cleanCatalogId = catalogId.trim();
    const limit = options?.limit || 50;
    let url = `https://graph.facebook.com/${META_API_VERSION}/${cleanCatalogId}/products?fields=id,retailer_id,name,description,price,currency,image_url,url,availability,condition,brand,category&limit=${limit}`;
    if (options?.after) {
      url += `&after=${encodeURIComponent(options.after)}`;
    }

    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        success: false,
        products: [],
        error: data.error?.message || `Failed to fetch products: HTTP ${res.status}`,
      };
    }

    return {
      success: true,
      products: data.data || [],
      paging: data.paging,
    };
  } catch (err: any) {
    return {
      success: false,
      products: [],
      error: err.message || "Network error fetching catalog products",
    };
  }
}

export interface BatchItemRequest {
  method: "CREATE" | "UPDATE" | "DELETE";
  retailer_id: string;
  data?: {
    name?: string;
    description?: string | null;
    availability?: string;
    condition?: string;
    price?: string;
    currency?: string;
    image_url?: string;
    url?: string | null;
    brand?: string | null;
    category?: string | null;
  };
}

export interface DispatchItemsBatchResult {
  success: boolean;
  handles?: string[];
  validationStatus?: any[];
  error?: string;
}

/**
 * Dispatch batch item mutations to Meta Graph API v26.0
 * Endpoint: POST https://graph.facebook.com/v26.0/{catalog_id}/items_batch
 */
export async function dispatchItemsBatch(
  catalogId: string,
  token: string,
  requests: BatchItemRequest[],
  allowUpsert = true
): Promise<DispatchItemsBatchResult> {
  try {
    const cleanCatalogId = catalogId.trim();
    const url = `https://graph.facebook.com/${META_API_VERSION}/${cleanCatalogId}/items_batch`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        allow_upsert: allowUpsert,
        requests,
      }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        success: false,
        error:
          data.error?.error_user_msg ||
          data.error?.message ||
          `Items batch failed: HTTP ${res.status}`,
      };
    }

    return {
      success: true,
      handles: data.handles || [],
      validationStatus: data.validation_status || [],
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || "Network error dispatching items batch",
    };
  }
}

