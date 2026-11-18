/**
 * Meta WhatsApp Cloud API - Business Profile Service
 * Implements official endpoints for retrieving, updating, and uploading
 * WhatsApp Business Profile details & profile picture via Meta Graph API.
 */

import { type MetaVertical } from "@/lib/validations/profile";
import { META_API_VERSION } from "./constants";

export interface WhatsAppBusinessProfileData {
  about?: string | null;
  address?: string | null;
  description?: string | null;
  email?: string | null;
  profilePictureUrl?: string | null;
  websites?: string[];
  vertical?: MetaVertical | string | null;
}

export interface WhatsAppPhoneDetailsData {
  id: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  qualityRating?: string;
  codeVerificationStatus?: string;
  messagingLimitTier?: string;
  status?: string;
  nameStatus?: string;
  newDisplayName?: string;
  newNameStatus?: string;
  wabaId?: string;
}

export interface MetaParsedError {
  isTokenExpired: boolean;
  isRateLimited: boolean;
  isPermissionDenied: boolean;
  isPhoneCollision?: boolean;
  userMessage: string;
  technicalMessage?: string;
  errorCode?: number;
  errorSubcode?: number;
  errorUserTitle?: string;
  errorUserMsg?: string;
}

/**
 * Sanitize and translate raw Meta Graph API errors into safe, actionable user-friendly messages.
 * Never leaks access tokens, secrets, or raw internal stack traces.
 */
export function parseMetaError(err: unknown): MetaParsedError {
  let message = "An error occurred while communicating with WhatsApp Meta servers.";
  let code: number | undefined;
  let subcode: number | undefined;
  let type: string | undefined;
  let errorUserTitle: string | undefined;
  let errorUserMsg: string | undefined;

  if (err && typeof err === "object") {
    const errorObj = (err as Record<string, unknown>).error || err;
    if (typeof errorObj === "object" && errorObj !== null) {
      const e = errorObj as Record<string, unknown>;
      message = typeof e.message === "string" ? e.message : message;
      code = typeof e.code === "number" ? e.code : undefined;
      subcode = typeof e.error_subcode === "number" ? e.error_subcode : undefined;
      type = typeof e.type === "string" ? e.type : undefined;
      errorUserTitle = typeof e.error_user_title === "string" ? e.error_user_title : undefined;
      errorUserMsg = typeof e.error_user_msg === "string" ? e.error_user_msg : undefined;
    }
  } else if (err instanceof Error) {
    message = err.message;
  }

  // Check for expired/invalid token (Code 190, 102, or subcodes 463/467/490)
  // Note: Do NOT check type === 'OAuthException' alone because Meta uses that type for all Graph API errors.
  const isTokenExpired =
    code === 190 ||
    code === 102 ||
    subcode === 463 ||
    subcode === 467 ||
    subcode === 490 ||
    message.toLowerCase().includes("session has expired") ||
    message.toLowerCase().includes("invalid oauth access token") ||
    message.toLowerCase().includes("error validating access token");

  if (isTokenExpired) {
    return {
      isTokenExpired: true,
      isRateLimited: false,
      isPermissionDenied: false,
      userMessage:
        "Your WhatsApp connection has expired or is invalid. Please reconnect your WhatsApp Business account.",
      technicalMessage: message,
      errorCode: code,
      errorSubcode: subcode,
      errorUserTitle,
      errorUserMsg,
    };
  }

  // Check for Embedded Signup phone number collision on mobile WhatsApp (Codes 3441069, 3441070)
  const isPhoneCollision =
    code === 3441069 ||
    code === 3441070 ||
    subcode === 3441069 ||
    subcode === 3441070 ||
    message.includes("3441069") ||
    message.includes("3441070") ||
    (message.toLowerCase().includes("already registered") && message.toLowerCase().includes("whatsapp"));

  if (isPhoneCollision) {
    return {
      isTokenExpired: false,
      isRateLimited: false,
      isPermissionDenied: false,
      isPhoneCollision: true,
      userMessage:
        "This phone number is currently active on personal WhatsApp or the WhatsApp Business mobile app. Before connecting it to the WhatsApp Business Cloud API, you must delete the account from your mobile app: Open WhatsApp on your phone -> Settings -> Account -> Delete Account. Once deleted, retry connecting.",
      technicalMessage: message,
      errorCode: code || (subcode === 3441069 || subcode === 3441070 ? subcode : (message.includes("3441069") ? 3441069 : 3441070)),
      errorSubcode: subcode,
      errorUserTitle: errorUserTitle || "Phone Number Active on WhatsApp Mobile App",
      errorUserMsg,
    };
  }

  // Check for rate limiting (Code 4, 17, 32, 613, 80007)
  const isRateLimited =
    code === 4 ||
    code === 17 ||
    code === 32 ||
    code === 613 ||
    code === 80007 ||
    message.toLowerCase().includes("rate limit") ||
    message.toLowerCase().includes("too many calls");

  if (isRateLimited) {
    return {
      isTokenExpired: false,
      isRateLimited: true,
      isPermissionDenied: false,
      userMessage:
        "WhatsApp API rate limit reached. Please wait a few moments before trying again.",
      technicalMessage: message,
      errorCode: code,
      errorSubcode: subcode,
    };
  }

  // Check for permission denied
  const isPermissionDenied =
    code === 10 ||
    code === 200 ||
    (code !== undefined && code >= 200 && code <= 299) ||
    message.toLowerCase().includes("permission") ||
    message.toLowerCase().includes("not authorized");

  if (isPermissionDenied) {
    return {
      isTokenExpired: false,
      isRateLimited: false,
      isPermissionDenied: true,
      userMessage:
        "Permission denied. Your Meta account does not have permission to manage this WhatsApp Business Profile.",
      technicalMessage: message,
      errorCode: code,
      errorSubcode: subcode,
    };
  }

  // User-facing error message from Meta (e.g. resolution requirements or parameter constraints)
  if (errorUserMsg) {
    return {
      isTokenExpired: false,
      isRateLimited: false,
      isPermissionDenied: false,
      userMessage: errorUserMsg,
      technicalMessage: message,
      errorCode: code,
      errorSubcode: subcode,
      errorUserTitle,
      errorUserMsg,
    };
  }

  // Friendly messages for validation errors
  if (message.toLowerCase().includes("profile_picture_handle")) {
    return {
      isTokenExpired: false,
      isRateLimited: false,
      isPermissionDenied: false,
      userMessage:
        "Invalid profile picture handle or format. Please upload a square JPG or PNG image of at least 192 × 192 pixels.",
      technicalMessage: message,
      errorCode: code,
      errorSubcode: subcode,
    };
  }

  return {
    isTokenExpired: false,
    isRateLimited: false,
    isPermissionDenied: false,
    userMessage: message || "Failed to communicate with Meta WhatsApp Cloud API.",
    technicalMessage: message,
    errorCode: code,
    errorSubcode: subcode,
  };
}

/**
 * Fetch WhatsApp Business Profile from Meta Graph API
 * Endpoint: GET /{phone-number-id}/whatsapp_business_profile
 */
export async function getWhatsAppBusinessProfile(
  phoneNumberId: string,
  accessToken: string,
): Promise<WhatsAppBusinessProfileData> {
  const fields = [
    "about",
    "address",
    "description",
    "email",
    "profile_picture_url",
    "websites",
    "vertical",
  ].join(",");

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/whatsapp_business_profile?fields=${fields}`;

  const response = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    throw data.error || data;
  }

  const profile = Array.isArray(data.data) && data.data.length > 0 ? data.data[0] : {};

  return {
    about: profile.about || null,
    address: profile.address || null,
    description: profile.description || null,
    email: profile.email || null,
    profilePictureUrl: profile.profile_picture_url || null,
    websites: Array.isArray(profile.websites) ? profile.websites : [],
    vertical: profile.vertical || null,
  };
}

/**
 * Fetch Phone Number Details from Meta Graph API
 * Endpoint: GET /{phone-number-id}
 * Queries verified name, quality rating, status, display name, and the portfolio-level messaging limit.
 */
export async function getWhatsAppPhoneDetails(
  phoneNumberId: string,
  accessToken: string,
  explicitWabaId?: string,
): Promise<WhatsAppPhoneDetailsData> {
  const fields = [
    "id",
    "display_phone_number",
    "verified_name",
    "quality_rating",
    "code_verification_status",
    "messaging_limit_tier",
    "status",
    "name_status",
    "new_display_name",
    "new_name_status",
  ].join(",");

  let data: any = null;
  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}?fields=${fields}`;

  try {
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });
    data = await response.json();
    if (!response.ok || data?.error) {
      console.warn("[getWhatsAppPhoneDetails Meta Error]:", data?.error?.message);
      data = null;
    }
  } catch (err) {
    console.warn("[getWhatsAppPhoneDetails Network Exception]:", err);
    data = null;
  }

  // Fallback to minimal fields if needed
  if (!data) {
    const minimalFields = [
      "id",
      "display_phone_number",
      "verified_name",
      "quality_rating",
      "code_verification_status",
      "messaging_limit_tier",
      "status",
    ].join(",");
    const fallbackUrl = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}?fields=${minimalFields}`;

    try {
      const response = await fetch(fallbackUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      });
      data = await response.json();
      if (!response.ok || data?.error) {
        throw data?.error || data;
      }
    } catch (fallbackErr) {
      throw fallbackErr;
    }
  }

  const wabaId = data.whatsapp_business_account?.id || explicitWabaId;
  let resolvedLimit: string | undefined =
    data.whatsapp_business_manager_messaging_limit ||
    data.whatsapp_business_account?.whatsapp_business_manager_messaging_limit ||
    data.messaging_limit_tier ||
    undefined;

  // If limit is still missing and we have the WABA ID, fetch directly from the WABA node
  if (!resolvedLimit && wabaId) {
    try {
      const wabaUrl = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}?fields=whatsapp_business_manager_messaging_limit`;
      const wabaRes = await fetch(wabaUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      });
      const wabaData = await wabaRes.json();
      if (wabaRes.ok && wabaData?.whatsapp_business_manager_messaging_limit) {
        resolvedLimit = wabaData.whatsapp_business_manager_messaging_limit;
      }
    } catch (e) {
      console.warn("[Meta WABA Direct Messaging Limit Fetch Warning]:", e);
    }
  }

  return {
    id: data.id,
    displayPhoneNumber: data.display_phone_number,
    verifiedName: data.verified_name,
    qualityRating: data.quality_rating,
    codeVerificationStatus: data.code_verification_status,
    messagingLimitTier: resolvedLimit,
    status: data.status,
    nameStatus: data.name_status,
    newDisplayName: data.new_display_name,
    newNameStatus: data.new_name_status,
    wabaId,
  };
}

/**
 * Update WhatsApp Business Display Name via Meta Graph API
 * Endpoint: POST /{phone-number-id}?new_display_name={new_display_name}
 * Meta allows up to 10 changes per 30-day period.
 * Submitted display names undergo Meta review.
 */
export async function updateWhatsAppDisplayName(
  phoneNumberId: string,
  accessToken: string,
  newDisplayName: string,
): Promise<{ success: boolean; newDisplayName: string }> {
  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}?new_display_name=${encodeURIComponent(
    newDisplayName.trim(),
  )}`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    throw data.error || data;
  }

  return {
    success: data.success === true,
    newDisplayName: newDisplayName.trim(),
  };
}

/**
 * Re-register WhatsApp Business Phone Number with Meta
 * Endpoint: POST /{phone-number-id}/register
 * Used after display name change is approved to apply it to WhatsApp servers within 14 days.
 */
export async function registerWhatsAppPhoneNumber(
  phoneNumberId: string,
  accessToken: string,
  pin: string,
): Promise<{ success: boolean }> {
  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/register`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      pin: pin.trim(),
    }),
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    throw data.error || data;
  }

  return {
    success: data.success === true,
  };
}

export interface UpdateWhatsAppBusinessProfileOptions {
  about?: string;
  address?: string;
  description?: string;
  email?: string;
  vertical?: MetaVertical | string;
  websites?: string[];
}

/**
 * Update WhatsApp Business Profile via Meta Graph API
 * Endpoint: POST /{phone-number-id}/whatsapp_business_profile
 */
export async function updateWhatsAppBusinessProfile(
  phoneNumberId: string,
  accessToken: string,
  updates: UpdateWhatsAppBusinessProfileOptions,
): Promise<{ success: boolean }> {
  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
  };

  // Meta Cloud API strictly requires 1..139 chars for about.
  // Sending empty string causes a 500 error (#131000 Something went wrong).
  if (updates.about !== undefined && updates.about.trim().length > 0) {
    payload.about = updates.about.trim();
  }
  if (updates.address !== undefined) {
    payload.address = updates.address;
  }
  if (updates.description !== undefined) {
    payload.description = updates.description;
  }
  if (updates.email !== undefined) {
    payload.email = updates.email;
  }
  if (updates.vertical !== undefined && updates.vertical !== "UNDEFINED") {
    payload.vertical = updates.vertical;
  }
  if (updates.websites !== undefined) {
    payload.websites = updates.websites;
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/whatsapp_business_profile`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(payload),
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    throw data.error || data;
  }

  return { success: data.success ?? true };
}

/**
 * Upload and update WhatsApp Business Profile Picture using Meta's Resumable Upload flow.
 *
 * Sequence:
 * 1. POST /{app-id}/uploads?file_length={size}&file_type={mime} -> Returns upload session ID
 * 2. POST /{upload-session-id} with binary -> Returns handle "h"
 * 3. POST /{phone-number-id}/whatsapp_business_profile with {"profile_picture_handle": "h"}
 */
export async function uploadWhatsAppProfilePicture(
  phoneNumberId: string,
  accessToken: string,
  appId: string,
  imageBuffer: Buffer | Uint8Array,
  mimeType: string,
  fileName: string = "profile_picture.jpg",
): Promise<{ success: boolean; handle: string }> {
  const fileLength = imageBuffer.byteLength;

  // Step 1: Initiate upload session (Meta Resumable Upload API requires file_name, file_length, file_type)
  const initUrl = new URL(
    `https://graph.facebook.com/${META_API_VERSION}/${appId}/uploads`,
  );
  initUrl.searchParams.set("file_name", fileName);
  initUrl.searchParams.set("file_length", fileLength.toString());
  initUrl.searchParams.set("file_type", mimeType);

  const initResponse = await fetch(initUrl.toString(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: "application/json",
    },
  });

  const initData = await initResponse.json();

  if (!initResponse.ok || initData.error || !initData.id) {
    const err = initData.error || new Error("Failed to initiate upload session with Meta.");
    throw err;
  }

  const uploadSessionId = initData.id;

  // Step 2: Upload image binary to the upload session
  const uploadUrl = `https://graph.facebook.com/${META_API_VERSION}/${uploadSessionId}`;

  const uploadResponse = await fetch(uploadUrl, {
    method: "POST",
    headers: {
      Authorization: `OAuth ${accessToken}`,
      file_offset: "0",
      "Content-Type": mimeType,
      "Content-Length": fileLength.toString(),
    },
    body: imageBuffer as unknown as BodyInit,
  });

  const uploadData = await uploadResponse.json();

  if (!uploadResponse.ok || uploadData.error || !uploadData.h) {
    const err = uploadData.error || new Error("Failed to upload image binary to Meta.");
    throw err;
  }

  const profilePictureHandle = uploadData.h;

  // Step 3: Apply profile_picture_handle to WhatsApp Business Profile
  const updateProfileUrl = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/whatsapp_business_profile`;

  const applyResponse = await fetch(updateProfileUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      profile_picture_handle: profilePictureHandle,
    }),
  });

  const applyData = await applyResponse.json();

  if (!applyResponse.ok || applyData.error) {
    const err = applyData.error || new Error("Failed to apply profile picture handle to profile.");
    throw err;
  }

  return {
    success: applyData.success ?? true,
    handle: profilePictureHandle,
  };
}

/**
 * Remove/delete WhatsApp Business Profile Picture.
 * Attempts to notify Meta Graph API if supported, and prepares local reset.
 */
export async function deleteWhatsAppProfilePicture(
  phoneNumberId: string,
  accessToken: string,
): Promise<{ success: boolean; metaNote?: string }> {
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/whatsapp_business_profile`;
    const res = await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (res.ok) {
      return { success: true };
    }
  } catch (err) {
    console.warn("[deleteWhatsAppProfilePicture Meta call exception]:", err);
  }

  return {
    success: true,
    metaNote:
      "Profile picture removed from portal. (Meta WhatsApp Cloud API does not support permanent photo deletion without uploading a new photo; to remove on Meta, manage in Meta WhatsApp Manager).",
  };
}

