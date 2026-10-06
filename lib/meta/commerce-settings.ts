import { META_API_VERSION } from "./constants";

export interface PhoneCommerceSettings {
  isCartEnabled: boolean;
  isCatalogVisible: boolean;
}

export interface GetCommerceSettingsResult {
  success: boolean;
  isCartEnabled: boolean;
  isCatalogVisible: boolean;
  error?: string;
}

export interface UpdateCommerceSettingsResult {
  success: boolean;
  isCartEnabled: boolean;
  isCatalogVisible: boolean;
  error?: string;
}

/**
 * Fetch WhatsApp commerce settings for a business phone number
 * Endpoint: GET https://graph.facebook.com/v26.0/{phone_number_id}/whatsapp_commerce_settings
 */
export async function getPhoneCommerceSettings(
  phoneNumberId: string,
  token: string
): Promise<GetCommerceSettingsResult> {
  try {
    const cleanPhoneId = phoneNumberId.trim();
    const url = `https://graph.facebook.com/${META_API_VERSION}/${cleanPhoneId}/whatsapp_commerce_settings`;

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
        isCartEnabled: false,
        isCatalogVisible: false,
        error: data.error?.message || `Failed to fetch commerce settings: HTTP ${res.status}`,
      };
    }

    const settingsData = Array.isArray(data.data) && data.data.length > 0 ? data.data[0] : data;

    return {
      success: true,
      isCartEnabled: Boolean(settingsData.is_cart_enabled),
      isCatalogVisible: Boolean(settingsData.is_catalog_visible),
    };
  } catch (err: any) {
    return {
      success: false,
      isCartEnabled: false,
      isCatalogVisible: false,
      error: err.message || "Network error fetching commerce settings",
    };
  }
}

/**
 * Update WhatsApp commerce settings for a business phone number
 * Endpoint: POST https://graph.facebook.com/v26.0/{phone_number_id}/whatsapp_commerce_settings
 */
export async function updatePhoneCommerceSettings(
  phoneNumberId: string,
  token: string,
  settings: {
    isCartEnabled?: boolean;
    isCatalogVisible?: boolean;
  }
): Promise<UpdateCommerceSettingsResult> {
  try {
    const cleanPhoneId = phoneNumberId.trim();
    const params = new URLSearchParams();

    if (settings.isCartEnabled !== undefined) {
      params.append("is_cart_enabled", String(settings.isCartEnabled));
    }
    if (settings.isCatalogVisible !== undefined) {
      params.append("is_catalog_visible", String(settings.isCatalogVisible));
    }

    const url = `https://graph.facebook.com/${META_API_VERSION}/${cleanPhoneId}/whatsapp_commerce_settings?${params.toString()}`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return {
        success: false,
        isCartEnabled: settings.isCartEnabled ?? false,
        isCatalogVisible: settings.isCatalogVisible ?? false,
        error:
          data.error?.error_user_msg ||
          data.error?.message ||
          `Failed to update commerce settings: HTTP ${res.status}`,
      };
    }

    return {
      success: true,
      isCartEnabled: settings.isCartEnabled ?? false,
      isCatalogVisible: settings.isCatalogVisible ?? false,
    };
  } catch (err: any) {
    return {
      success: false,
      isCartEnabled: settings.isCartEnabled ?? false,
      isCatalogVisible: settings.isCatalogVisible ?? false,
      error: err.message || "Network error updating commerce settings",
    };
  }
}
