import { metaAdsFetch, type MetaAdsFetchResult } from "./ads-logger";
import { META_API_VERSION } from "./constants";
import { type MetaAd, type NewMetaAd } from "@/lib/db/schema/meta-ads";
import {
  bulkUpsertMetaAds,
  pruneMetaAdsNotInList,
  getMetaAdsByUserId,
} from "@/lib/db/queries/meta-ads";
import {
  type MetaCallToActionType,
  isValidCallToActionType,
  getDefaultCallToAction,
  validateCallToActionCompatibility,
  VALID_META_CTA_TYPES,
  getCallToActionLabel,
  getSupportedCallToActions,
  type MetaCallToActionOption,
} from "./ads-classification";

export {
  type MetaCallToActionType,
  isValidCallToActionType,
  getDefaultCallToAction,
  validateCallToActionCompatibility,
  VALID_META_CTA_TYPES,
  getCallToActionLabel,
  getSupportedCallToActions,
  type MetaCallToActionOption,
};

const GRAPH_BASE_URL = `https://graph.facebook.com/${META_API_VERSION}`;

export interface WelcomeMessageAutofillConfig {
  type: "autofill";
  greetingText: string;
  autofillContent: string;
}

export interface IcebreakerItem {
  title: string;
  response?: string;
}

export interface WelcomeMessageIcebreakersConfig {
  type: "ice_breakers";
  greetingText: string;
  icebreakers: IcebreakerItem[];
}

export type WelcomeMessageConfig =
  | WelcomeMessageAutofillConfig
  | WelcomeMessageIcebreakersConfig;

export interface MetaApiErrorResponse {
  message?: string;
  type?: string;
  code?: number;
  error_subcode?: number;
  error_user_title?: string;
  error_user_msg?: string;
  error_data?: string | Record<string, unknown>;
  fbtrace_id?: string;
}

/**
 * Normalizes an Ad Account ID by ensuring it has the 'act_' prefix
 */
export function normalizeAdAccountId(adAccountId: string): string {
  const trimmed = adAccountId.trim();
  return trimmed.startsWith("act_") ? trimmed : `act_${trimmed}`;
}

/**
 * Strips non-digit characters from a phone number for Meta Graph API calls
 */
export function normalizePhoneNumber(phone?: string): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "");
}

/**
 * Formats and validates the page_welcome_message JSON string for CTWA ad creatives.
 * Strict character limits per Meta specs:
 * - Greeting text: max 300 characters
 * - Autofill content: max 300 characters
 * - Icebreakers: max 4 items, titles max 80 characters, responses max 300 characters
 */
export function formatPageWelcomeMessage(config: WelcomeMessageConfig): string {
  if (!config.greetingText || config.greetingText.trim().length === 0) {
    throw new Error("Greeting text cannot be empty.");
  }

  if (config.greetingText.length > 300) {
    throw new Error(
      `Greeting text exceeds maximum length of 300 characters (length: ${config.greetingText.length}).`
    );
  }

  if (config.type === "autofill") {
    const autofillText = (config.autofillContent || "").trim();
    if (autofillText.length > 300) {
      throw new Error(
        `Autofill content exceeds maximum length of 300 characters (length: ${autofillText.length}).`
      );
    }

    const payload = {
      type: "VISUAL_EDITOR",
      version: 2,
      landing_screen_type: "welcome_message",
      media_type: "text",
      text_format: {
        customer_action_type: "autofill_message",
        message: {
          text: config.greetingText.trim(),
          autofill_message: {
            content: autofillText,
          },
        },
      },
    };

    return JSON.stringify(payload);
  }

  if (config.type === "ice_breakers") {
    const icebreakers = config.icebreakers || [];
    if (icebreakers.length > 4) {
      throw new Error(
        `Maximum of 4 icebreakers allowed (provided: ${icebreakers.length}).`
      );
    }

    for (let i = 0; i < icebreakers.length; i++) {
      const item = icebreakers[i];
      if (!item.title || item.title.trim().length === 0) {
        throw new Error(`Icebreaker #${i + 1} title cannot be empty.`);
      }
      if (item.title.length > 80) {
        throw new Error(
          `Icebreaker #${i + 1} title "${item.title}" exceeds maximum length of 80 characters.`
        );
      }
      if (item.response && item.response.length > 300) {
        throw new Error(
          `Icebreaker #${i + 1} response exceeds maximum length of 300 characters.`
        );
      }
    }

    const formattedIcebreakers = icebreakers.map((ib) => ({
      title: ib.title.trim(),
      response: (ib.response || ib.title).trim(),
    }));

    const payload = {
      type: "VISUAL_EDITOR",
      version: 2,
      landing_screen_type: "welcome_message",
      media_type: "text",
      text_format: {
        customer_action_type: "ice_breakers",
        message: {
          text: config.greetingText.trim(),
          ice_breakers: formattedIcebreakers,
        },
      },
    };

    return JSON.stringify(payload);
  }

  throw new Error("Invalid welcome message configuration type.");
}

/**
 * Translates Meta Graph API error codes and subcodes into human-actionable guidance
 */
export function translateMetaApiError(errorObj?: MetaApiErrorResponse | null): string {
  if (!errorObj) return "An unexpected error occurred while communicating with Meta Marketing API.";

  const subcode = errorObj.error_subcode;
  const code = errorObj.code;
  const rawMsg = errorObj.message || "";
  const userTitle = errorObj.error_user_title;
  const userMsg = errorObj.error_user_msg;

  // 0. WhatsApp Mobile App phone collision (Embedded Signup codes 3441069, 3441070)
  if (
    code === 3441069 ||
    code === 3441070 ||
    subcode === 3441069 ||
    subcode === 3441070 ||
    rawMsg.includes("3441069") ||
    rawMsg.includes("3441070")
  ) {
    return "This phone number is already registered to a WhatsApp mobile account. Please delete the account from your WhatsApp or WhatsApp Business mobile app (Settings -> Account -> Delete Account) before registering it with WhatsApp Cloud API.";
  }

  // 1. WhatsApp Page Linkage requirements
  if (subcode === 1487246) {
    return "The selected WhatsApp phone number is not linked to your Facebook Page. In Meta Business Suite, navigate to Page Settings -> Linked Accounts -> WhatsApp to connect your phone number.";
  }

  if (subcode === 2446886) {
    return "Your Facebook Page is not linked to a WhatsApp account. In Meta Business Suite, navigate to Page Settings -> Linked Accounts -> WhatsApp to connect your WhatsApp Business account.";
  }

  // 2. App Mode constraint
  if (subcode === 1885183) {
    return "Your Meta App is currently in Development Mode. To publish live ads, switch the app to Live Mode in Meta App Dashboard (or add this ad account user as an App Administrator/Developer).";
  }

  // 3. Minimum budget constraint per currency
  if (subcode === 1885272) {
    return userMsg || "The specified ad budget is below Meta's minimum requirement for your ad account currency. Please increase your daily budget.";
  }

  // 4. Budget sharing & bid strategy API requirements
  if (subcode === 4834011) {
    return "Campaign configuration error: Meta requires the is_adset_budget_sharing_enabled parameter when using ad set budgets.";
  }

  if (subcode === 2490487) {
    return "Bid strategy configuration error: Meta requires specifying a bid strategy (e.g. LOWEST_COST_WITHOUT_CAP).";
  }

  if (subcode === 1349125) {
    return "Your Meta user/token lacks permission to advertise on this Facebook Page. Ensure your System User has 'pages_manage_ads' permission and an Advertiser role on the Page.";
  }

  if (subcode === 1772118) {
    return "Invalid page_welcome_message payload: Greeting text must be under 300 characters, icebreaker titles under 80 characters, and at most 4 icebreakers are permitted.";
  }

  if (subcode === 1870189) {
    return "With Advantage+ audience, Meta requires the maximum age control to be 65+. Lower maximum age can only be set when Advantage audience is disabled (advantage_audience: 0).";
  }

  if (code === 190) {
    return "Your Meta access token has expired or was revoked. Please generate and configure a fresh System User token in Business Settings.";
  }

  if (code === 100 && (subcode === 33 || rawMsg.toLowerCase().includes("missing permissions"))) {
    return "Meta Ad Account access denied (Code 100, Subcode 33). Your Meta access token lacks the 'ads_management' permission, or your System User is not assigned to this Ad Account. Configure a dedicated Meta Marketing API token with 'ads_management' in Settings -> Meta Ads.";
  }

  if (code === 200 || code === 294) {
    return "Ad Account permission denied or account disabled. Please check your Meta Ad Account permissions and payment method status in Meta Ads Manager.";
  }

  // IG Explore placement deprecation guidance
  if (
    rawMsg.toLowerCase().includes("ig explore") ||
    rawMsg.toLowerCase().includes("explore placement") ||
    userTitle?.toLowerCase().includes("ig explore") ||
    userMsg?.toLowerCase().includes("ig explore")
  ) {
    return "IG Explore placement is deprecated: Meta has retired the Instagram Explore feed placement in current API versions. Use Instagram Reels or Explore Grid (explore_home) instead.";
  }

  // Performance goal mismatch guidance
  if (
    rawMsg.toLowerCase().includes("performance goal") ||
    userTitle?.toLowerCase().includes("performance goal") ||
    userMsg?.toLowerCase().includes("performance goal")
  ) {
    return "Performance goal mismatch: The selected optimization goal is incompatible with your campaign objective in Meta Ads API. For Engagement, Leads, and Sales, use 'Maximize Conversations' (CONVERSATIONS); for Traffic, use 'Maximize Link Clicks' (LINK_CLICKS); for Awareness, use 'Maximize Reach' (REACH).";
  }

  // meta_moment_maker_spec deprecation guidance (v27.0)
  if (
    rawMsg.toLowerCase().includes("meta_moment_maker_spec") ||
    userTitle?.toLowerCase().includes("meta_moment_maker_spec") ||
    userMsg?.toLowerCase().includes("meta_moment_maker_spec")
  ) {
    return "The 'meta_moment_maker_spec' field is deprecated in Meta Graph API v27.0+. Third-party apps must use product_type on reach-frequency predictions instead.";
  }

  // Lookalike audience location deprecation guidance (v27.0)
  if (
    rawMsg.toLowerCase().includes("lookalike") &&
    (rawMsg.toLowerCase().includes("location") || rawMsg.toLowerCase().includes("country"))
  ) {
    return "Lookalike audiences can no longer specify geographic locations in Meta Graph API v27.0+. Delivery locations are now automatically inherited from parent ad sets.";
  }

  // If Meta provided a specific user title or user message, prioritize it over generic 'Invalid parameter'
  if (userMsg) {
    return userTitle ? `${userTitle}: ${userMsg}` : userMsg;
  }

  return rawMsg || `Meta API error (Code: ${code || "unknown"}${subcode ? `, Subcode: ${subcode}` : ""})`;
}

/**
 * Upload an image asset to an Ad Account's media library
 */
export async function uploadAdImage(params: {
  adAccountId: string;
  accessToken: string;
  imageBlob?: Blob;
  imageUrl?: string;
  filename?: string;
}): Promise<{ hash: string; url?: string }> {
  const { adAccountId, accessToken, imageBlob, imageUrl, filename } = params;
  const actId = normalizeAdAccountId(adAccountId);

  if (imageUrl) {
    if (imageUrl.startsWith("blob:")) {
      throw new Error(
        "Cannot fetch ephemeral browser blob URL on server. Provide a valid HTTP/HTTPS URL or upload the raw image file directly."
      );
    }
    // If external URL provided, fetch and upload binary
    const imageRes = await fetch(imageUrl);
    if (!imageRes.ok) {
      throw new Error(`Failed to download image from URL: ${imageUrl}`);
    }
    const blob = await imageRes.blob();
    const formData = new FormData();
    formData.append("filename", blob, filename || "ad_image.jpg");

    const uploadRes = await metaAdsFetch<{
      images?: Record<string, { hash: string; url?: string }>;
      error?: MetaApiErrorResponse;
    }>({
      url: `${GRAPH_BASE_URL}/${actId}/adimages`,
      method: "POST",
      accessToken,
      formData,
      description: `Upload Ad Image from URL (${filename || "ad_image.jpg"})`,
    });

    const data = uploadRes.data || {};
    if (!uploadRes.ok || data.error) {
      throw new Error(translateMetaApiError(data.error || (uploadRes.error as MetaApiErrorResponse)));
    }

    const firstImage = Object.values(data.images || {})[0];
    if (!firstImage?.hash) {
      throw new Error("Failed to retrieve image hash from Meta response.");
    }
    return firstImage;
  }

  if (imageBlob) {
    const formData = new FormData();
    formData.append("filename", imageBlob, filename || "ad_image.jpg");

    const uploadRes = await metaAdsFetch<{
      images?: Record<string, { hash: string; url?: string }>;
      error?: MetaApiErrorResponse;
    }>({
      url: `${GRAPH_BASE_URL}/${actId}/adimages`,
      method: "POST",
      accessToken,
      formData,
      description: `Upload Ad Image Blob (${filename || "ad_image.jpg"})`,
    });

    const data = uploadRes.data || {};
    if (!uploadRes.ok || data.error) {
      throw new Error(translateMetaApiError(data.error || (uploadRes.error as MetaApiErrorResponse)));
    }

    const firstImage = Object.values(data.images || {})[0];
    if (!firstImage?.hash) {
      throw new Error("Failed to retrieve image hash from Meta response.");
    }
    return firstImage;
  }

  throw new Error("Either imageBlob or imageUrl must be provided.");
}

export type WhatsAppConversionModality =
  | "CLICK_TO_WHATSAPP"
  | "WEBSITE_TO_WHATSAPP"
  | "WHATSAPP_STATUS";

export type MetaCampaignObjective =
  | "OUTCOME_ENGAGEMENT"
  | "OUTCOME_LEADS"
  | "OUTCOME_SALES"
  | "OUTCOME_TRAFFIC"
  | "OUTCOME_AWARENESS"
  | string;

/**
 * Create an ODAX Campaign in Meta Ads
 */
export async function createMarketingCampaign(params: {
  adAccountId: string;
  accessToken: string;
  name: string;
  objective?: MetaCampaignObjective;
  status?: "ACTIVE" | "PAUSED";
}): Promise<string> {
  const { adAccountId, accessToken, name, objective = "OUTCOME_ENGAGEMENT", status = "PAUSED" } = params;
  const actId = normalizeAdAccountId(adAccountId);

  const res = await metaAdsFetch<{ id?: string; error?: MetaApiErrorResponse }>({
    url: `${GRAPH_BASE_URL}/${actId}/campaigns`,
    method: "POST",
    accessToken,
    body: {
      name,
      objective,
      status,
      special_ad_categories: [],
      buying_type: "AUCTION",
      is_adset_budget_sharing_enabled: false,
    },
    description: `Create Marketing Campaign (${name})`,
  });

  const data = res.data || {};
  if (!res.ok || data.error || !data.id) {
    throw new Error(translateMetaApiError(data.error || (res.error as MetaApiErrorResponse)));
  }

  return data.id;
}

export type PublisherPlatform = "facebook" | "instagram" | "messenger" | "audience_network";
export type FacebookPosition =
  | "feed"
  | "story"
  | "facebook_reels"
  | "marketplace"
  | "right_hand_column"
  | "search"
  | "instream_video";
export type InstagramPosition =
  | "stream"
  | "story"
  | "reels"
  | "explore"
  | "explore_home"
  | "search";
export type MessengerPosition = "messenger_home" | "story";
export type DevicePlatform = "mobile" | "desktop";
export type PlacementType = "AUTOMATIC" | "MANUAL";

export interface AdTargetingConfig {
  geo_locations?: Record<string, unknown>;
  geoLocations?: Record<string, unknown>;
  countries?: string[];
  ageMin?: number;
  ageMax?: number;
  genders?: number[]; // 1 = Male, 2 = Female, [] = All
  advantageAudience?: number; // 1 = Enabled (Advantage+ audience), 0 = Disabled (Manual)
  targetingAutomation?: {
    advantage_audience?: number;
  };
  targeting_automation?: {
    advantage_audience?: number;
  };
  placementType?: PlacementType;
  publisherPlatforms?: PublisherPlatform[];
  publisher_platforms?: PublisherPlatform[];
  facebookPositions?: FacebookPosition[];
  facebook_positions?: FacebookPosition[];
  instagramPositions?: InstagramPosition[];
  instagram_positions?: InstagramPosition[];
  messengerPositions?: MessengerPosition[];
  messenger_positions?: MessengerPosition[];
  devicePlatforms?: DevicePlatform[];
  device_platforms?: DevicePlatform[];
  custom_audiences?: Array<{ id: string; name?: string }>;
  excluded_custom_audiences?: Array<{ id: string; name?: string }>;
  lookalike_spec?: Record<string, unknown>;
}

export interface AdSetOptimizationSettings {
  destinationType: string | undefined;
  optimizationGoal: string;
  billingEvent: "IMPRESSIONS" | "LINK_CLICKS";
}

/**
 * Resolves destination_type, optimization_goal, and billing_event according to Meta ODAX API rules
 */
export function resolveAdSetOptimizationSettings(params: {
  objective?: MetaCampaignObjective;
  conversionModality?: WhatsAppConversionModality;
  destinationType?: string;
  optimizationGoal?: string;
  billingEvent?: string;
}): AdSetOptimizationSettings {
  const {
    objective,
    conversionModality = "CLICK_TO_WHATSAPP",
    destinationType,
    optimizationGoal,
    billingEvent,
  } = params;

  // 1. Resolve destination_type
  let resolvedDestinationType: string | undefined = destinationType;
  if (!resolvedDestinationType) {
    if (conversionModality === "WEBSITE_TO_WHATSAPP") {
      resolvedDestinationType = "WEBSITE";
    } else {
      resolvedDestinationType = "WHATSAPP";
    }
  }

  // 2. Resolve optimization_goal
  let resolvedGoal: string;

  if (objective === "OUTCOME_AWARENESS") {
    // Under OUTCOME_AWARENESS, Meta accepts REACH, IMPRESSIONS, AD_RECALL_LIFT
    if (optimizationGoal && ["REACH", "IMPRESSIONS", "AD_RECALL_LIFT"].includes(optimizationGoal)) {
      resolvedGoal = optimizationGoal;
    } else {
      resolvedGoal = "REACH";
    }
  } else if (objective === "OUTCOME_TRAFFIC") {
    // Under OUTCOME_TRAFFIC, Meta accepts LINK_CLICKS, LANDING_PAGE_VIEWS
    if (optimizationGoal && ["LINK_CLICKS", "LANDING_PAGE_VIEWS"].includes(optimizationGoal)) {
      resolvedGoal = optimizationGoal;
    } else {
      resolvedGoal = "LINK_CLICKS";
    }
  } else if (objective === "OUTCOME_LEADS") {
    // Under OUTCOME_LEADS with WhatsApp, Meta accepts CONVERSATIONS, LEAD_GENERATION, QUALITY_LEAD
    if (optimizationGoal && ["CONVERSATIONS", "LEAD_GENERATION", "QUALITY_LEAD"].includes(optimizationGoal)) {
      resolvedGoal = optimizationGoal;
    } else {
      resolvedGoal = "CONVERSATIONS";
    }
  } else if (objective === "OUTCOME_SALES") {
    // Under OUTCOME_SALES with WhatsApp, Meta accepts CONVERSATIONS
    if (optimizationGoal && ["CONVERSATIONS", "OFFSITE_CONVERSIONS"].includes(optimizationGoal)) {
      resolvedGoal = optimizationGoal;
    } else {
      resolvedGoal = "CONVERSATIONS";
    }
  } else if (objective === "OUTCOME_ENGAGEMENT") {
    // Under OUTCOME_ENGAGEMENT, Meta accepts CONVERSATIONS for messaging. LINK_CLICKS is prohibited.
    if (optimizationGoal && ["CONVERSATIONS", "POST_ENGAGEMENT", "OFFSITE_CONVERSIONS"].includes(optimizationGoal)) {
      resolvedGoal = optimizationGoal;
    } else {
      resolvedGoal = "CONVERSATIONS";
    }
  } else {
    // Fallback if objective not specified
    if (optimizationGoal) {
      resolvedGoal = optimizationGoal;
    } else {
      resolvedGoal = resolvedDestinationType === "WEBSITE" ? "LINK_CLICKS" : "CONVERSATIONS";
    }
  }

  // 3. Resolve billing_event
  let resolvedBillingEvent: "IMPRESSIONS" | "LINK_CLICKS" = "IMPRESSIONS";
  if (billingEvent === "LINK_CLICKS" && resolvedGoal === "LINK_CLICKS") {
    resolvedBillingEvent = "LINK_CLICKS";
  } else if (billingEvent === "LINK_CLICKS" && !objective) {
    resolvedBillingEvent = "LINK_CLICKS";
  }

  return {
    destinationType: resolvedDestinationType,
    optimizationGoal: resolvedGoal,
    billingEvent: resolvedBillingEvent,
  };
}

/**
 * Strips deprecated v27.0 parameters from an Ad Set request body
 */
export function sanitizeAdSetPayload(payload: Record<string, unknown>): Record<string, unknown> {
  const sanitized = { ...payload };
  // Meta Graph API v27.0+: meta_moment_maker_spec is strictly deprecated for third-party apps
  delete sanitized.meta_moment_maker_spec;
  return sanitized;
}

/**
 * Sanitizes Lookalike Audience specifications per Meta Graph API v27.0 rules:
 * Lookalike audiences can no longer specify geographic locations, which are inherited from targeting ad sets.
 */
export function sanitizeLookalikeSpec(spec?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!spec) return undefined;
  const sanitized = { ...spec };
  delete sanitized.location;
  delete sanitized.country;
  delete sanitized.locations;
  return sanitized;
}

/**
 * Create an Ad Set configured for Click to WhatsApp Conversations or Website to WhatsApp
 */
export async function createMarketingAdSet(params: {
  adAccountId: string;
  accessToken: string;
  campaignId: string;
  objective?: MetaCampaignObjective;
  name: string;
  dailyBudget: number; // In smallest currency unit (e.g. cents/paise)
  pageId: string;
  whatsappPhoneNumber?: string;
  conversionModality?: WhatsAppConversionModality;
  destinationType?: "WHATSAPP" | "WEBSITE" | "MESSAGING_MESSENGERS" | string;
  websiteUrl?: string;
  targeting?: AdTargetingConfig;
  optimizationGoal?: "CONVERSATIONS" | "LINK_CLICKS" | "LEAD_GENERATION" | "REACH" | "IMPRESSIONS" | string;
  bidStrategy?: "LOWEST_COST_WITHOUT_CAP" | "COST_CAP" | "LOWEST_COST_WITH_BID_CAP" | string;
  billingEvent?: "IMPRESSIONS" | "LINK_CLICKS" | string;
  startTime?: string;
  status?: "ACTIVE" | "PAUSED";
}): Promise<string> {
  const {
    adAccountId,
    accessToken,
    campaignId,
    objective,
    name,
    dailyBudget,
    pageId,
    conversionModality = "CLICK_TO_WHATSAPP",
    destinationType,
    targeting,
    optimizationGoal,
    bidStrategy = "LOWEST_COST_WITHOUT_CAP",
    billingEvent = "IMPRESSIONS",
    startTime,
    status = "PAUSED",
  } = params;
  const actId = normalizeAdAccountId(adAccountId);

  const {
    destinationType: resolvedDestinationType,
    optimizationGoal: resolvedOptimizationGoal,
    billingEvent: resolvedBillingEvent,
  } = resolveAdSetOptimizationSettings({
    objective,
    conversionModality,
    destinationType,
    optimizationGoal,
    billingEvent,
  });

  // Resolve geo_locations payload
  let geoLocationsPayload =
    targeting?.geo_locations || targeting?.geoLocations;

  if (!geoLocationsPayload) {
    const countries =
      targeting?.countries && targeting.countries.length > 0
        ? targeting.countries
        : ["US"];
    geoLocationsPayload = {
      countries,
      location_types: ["home", "recent"],
    };
  }

  const rawAgeMin = targeting?.ageMin || 18;
  const rawAgeMax = targeting?.ageMax || 65;

  const explicitAdvantageAudience =
    targeting?.targeting_automation?.advantage_audience ??
    targeting?.targetingAutomation?.advantage_audience ??
    targeting?.advantageAudience;

  // If advantage_audience is explicitly set to 1, Meta requires age_max to be 65.
  // If not explicitly set and user chose a custom ageMax < 65, use advantage_audience: 0 so their custom age ceiling is respected.
  let advantageAudienceValue: number;
  let resolvedAgeMax: number;

  if (explicitAdvantageAudience !== undefined) {
    advantageAudienceValue = explicitAdvantageAudience;
    // When advantage_audience is 1, Meta strictly rejects age_max < 65
    resolvedAgeMax = advantageAudienceValue === 1 ? 65 : rawAgeMax;
  } else {
    if (rawAgeMax < 65) {
      // Use original/manual targeting so user's age ceiling (e.g. 55) is applied
      advantageAudienceValue = 0;
      resolvedAgeMax = rawAgeMax;
    } else {
      // Full age spectrum: enable Advantage+ audience
      advantageAudienceValue = 1;
      resolvedAgeMax = 65;
    }
  }

  const targetingPayload: Record<string, unknown> = {
    geo_locations: geoLocationsPayload,
    age_min: rawAgeMin,
    age_max: resolvedAgeMax,
    targeting_automation: {
      advantage_audience: advantageAudienceValue,
    },
  };

  if (targeting?.genders && targeting.genders.length > 0) {
    targetingPayload.genders = targeting.genders;
  }

  // Device Platforms (e.g. ["mobile"], ["desktop"], ["mobile", "desktop"])
  const devicePlatforms =
    targeting?.devicePlatforms || targeting?.device_platforms;
  if (devicePlatforms && devicePlatforms.length > 0) {
    targetingPayload.device_platforms = devicePlatforms;
  }

  // Placements & Positions Resolution
  const placementType = targeting?.placementType;
  const publisherPlatforms =
    targeting?.publisherPlatforms || targeting?.publisher_platforms;
  const facebookPositions =
    targeting?.facebookPositions || targeting?.facebook_positions;
  const instagramPositions =
    targeting?.instagramPositions || targeting?.instagram_positions;
  const messengerPositions =
    targeting?.messengerPositions || targeting?.messenger_positions;

  if (placementType === "MANUAL" || (publisherPlatforms && publisherPlatforms.length > 0)) {
    // Manual placements: pass strictly user's chosen platforms and positions
    if (publisherPlatforms && publisherPlatforms.length > 0) {
      targetingPayload.publisher_platforms = publisherPlatforms;

      if (publisherPlatforms.includes("facebook") && facebookPositions && facebookPositions.length > 0) {
        targetingPayload.facebook_positions = facebookPositions;
      }
      if (publisherPlatforms.includes("instagram") && instagramPositions && instagramPositions.length > 0) {
        // Meta deprecated the "explore" (Explore feed) placement in current Marketing API versions.
        // "explore_home" (Explore grid) remains supported.
        const sanitizedIgPositions = (instagramPositions as string[])
          .map((p) => (p === "explore" ? "explore_home" : p))
          .filter((p, index, self) => self.indexOf(p) === index);

        if (sanitizedIgPositions.length > 0) {
          targetingPayload.instagram_positions = sanitizedIgPositions;
        }
      }
      if (publisherPlatforms.includes("messenger") && messengerPositions && messengerPositions.length > 0) {
        targetingPayload.messenger_positions = messengerPositions;
      }
    }
  } else if (!placementType || placementType === "AUTOMATIC") {
    // Advantage+ Placements: default publisher platforms without restrictive positions
    targetingPayload.publisher_platforms = ["facebook", "instagram", "messenger"];
  }

  if (conversionModality === "WHATSAPP_STATUS") {
    // Meta requires Instagram Stories and Facebook Stories placements for WhatsApp Status
    const platforms = Array.isArray(targetingPayload.publisher_platforms)
      ? [...(targetingPayload.publisher_platforms as string[])]
      : [];
    if (!platforms.includes("instagram")) platforms.push("instagram");
    if (!platforms.includes("facebook")) platforms.push("facebook");
    targetingPayload.publisher_platforms = platforms;

    const igPositions = Array.isArray(targetingPayload.instagram_positions)
      ? [...(targetingPayload.instagram_positions as string[])]
      : [];
    if (!igPositions.includes("story")) igPositions.push("story");
    if (!igPositions.includes("reels")) igPositions.push("reels");
    targetingPayload.instagram_positions = igPositions;

    const fbPositions = Array.isArray(targetingPayload.facebook_positions)
      ? [...(targetingPayload.facebook_positions as string[])]
      : [];
    if (!fbPositions.includes("story")) fbPositions.push("story");
    targetingPayload.facebook_positions = fbPositions;
  }

  // Custom & Lookalike Audiences (v27.0 sanitized)
  if (targeting?.custom_audiences && targeting.custom_audiences.length > 0) {
    targetingPayload.custom_audiences = targeting.custom_audiences;
  }
  if (targeting?.excluded_custom_audiences && targeting.excluded_custom_audiences.length > 0) {
    targetingPayload.excluded_custom_audiences = targeting.excluded_custom_audiences;
  }
  if (targeting?.lookalike_spec) {
    targetingPayload.lookalike_spec = sanitizeLookalikeSpec(targeting.lookalike_spec);
  }

  const rawRequestBody: Record<string, unknown> = {
    name,
    campaign_id: campaignId,
    daily_budget: dailyBudget,
    bid_strategy: bidStrategy,
    billing_event: resolvedBillingEvent,
    optimization_goal: resolvedOptimizationGoal,
    targeting: targetingPayload,
    start_time: startTime || undefined,
    status,
  };

  if (resolvedDestinationType) {
    rawRequestBody.destination_type = resolvedDestinationType;
  }

  if (resolvedDestinationType === "WHATSAPP" || objective === "OUTCOME_AWARENESS") {
    rawRequestBody.promoted_object = {
      page_id: pageId,
    };
  }

  const requestBody = sanitizeAdSetPayload(rawRequestBody);

  const res = await metaAdsFetch<{ id?: string; error?: MetaApiErrorResponse }>({
    url: `${GRAPH_BASE_URL}/${actId}/adsets`,
    method: "POST",
    accessToken,
    body: requestBody,
    description: `Create Marketing Ad Set (${name})`,
  });

  const data = res.data || {};
  if (!res.ok || data.error || !data.id) {
    throw new Error(translateMetaApiError(data.error || (res.error as MetaApiErrorResponse)));
  }

  return data.id;
}

/**
 * Create an Ad Creative containing page_welcome_message or website destination and WhatsApp CTA
 */
export interface CarouselCardItem {
  headline: string;
  description?: string;
  imageHash?: string;
  imageUrl?: string;
  link?: string;
}

export async function createMarketingAdCreative(params: {
  adAccountId: string;
  accessToken: string;
  name: string;
  pageId: string;
  whatsappPhoneNumber?: string;
  headline: string;
  primaryText: string;
  description?: string;
  imageHash?: string;
  imageUrl?: string;
  carouselCards?: CarouselCardItem[];
  conversionModality?: WhatsAppConversionModality;
  websiteUrl?: string;
  ctaType?: MetaCallToActionType | string;
  objective?: string;
  pageWelcomeMessage?: string;
}): Promise<string> {
  const {
    adAccountId,
    accessToken,
    name,
    pageId,
    whatsappPhoneNumber,
    headline,
    primaryText,
    description,
    imageHash,
    imageUrl,
    carouselCards,
    conversionModality = "CLICK_TO_WHATSAPP",
    websiteUrl,
    ctaType,
    objective,
    pageWelcomeMessage,
  } = params;

  const actId = normalizeAdAccountId(adAccountId);
  const cleanPhone = normalizePhoneNumber(whatsappPhoneNumber);
  const waLink = cleanPhone ? `https://wa.me/${cleanPhone}` : "https://api.whatsapp.com/send";

  const isWebsite = conversionModality === "WEBSITE_TO_WHATSAPP" || !!websiteUrl;
  const destinationLink = isWebsite && websiteUrl ? websiteUrl : waLink;

  const resolvedCtaType: MetaCallToActionType =
    ctaType && isValidCallToActionType(ctaType)
      ? (ctaType as MetaCallToActionType)
      : getDefaultCallToAction(objective, conversionModality);

  const ctaObject = isWebsite
    ? {
        type: resolvedCtaType,
        value: {
          link: destinationLink,
        },
      }
    : {
        type: resolvedCtaType,
        value: {
          app_destination: "WHATSAPP",
          link: waLink,
        },
      };

  const linkData: Record<string, unknown> = {
    message: primaryText,
    link: destinationLink,
    name: headline,
    description: description || undefined,
    call_to_action: ctaObject,
  };

  if (!isWebsite) {
    linkData.caption = "wa.me";
  }

  if (pageWelcomeMessage) {
    linkData.page_welcome_message = pageWelcomeMessage;
  }

  // Handle Carousel (Multiple Cards) vs Single Image Creative
  if (carouselCards && carouselCards.length >= 2) {
    const childAttachments = carouselCards.map((card) => {
      const cardCta = isWebsite
        ? {
            type: resolvedCtaType,
            value: {
              link: card.link || destinationLink,
            },
          }
        : {
            type: resolvedCtaType,
            value: {
              app_destination: "WHATSAPP",
              link: waLink,
            },
          };

      const attachment: Record<string, unknown> = {
        link: card.link || destinationLink,
        name: card.headline || headline || "Chat on WhatsApp",
        description: card.description || description || undefined,
        call_to_action: cardCta,
      };

      if (card.imageHash) {
        attachment.image_hash = card.imageHash;
      } else if (card.imageUrl) {
        attachment.picture = card.imageUrl;
      }

      return attachment;
    });

    linkData.child_attachments = childAttachments;
    linkData.multi_share_optimized = true;
  } else {
    if (imageHash) {
      linkData.image_hash = imageHash;
    } else if (imageUrl) {
      linkData.picture = imageUrl;
    }
  }


  const res = await metaAdsFetch<{ id?: string; error?: MetaApiErrorResponse }>({
    url: `${GRAPH_BASE_URL}/${actId}/adcreatives`,
    method: "POST",
    accessToken,
    body: {
      name,
      object_story_spec: {
        page_id: pageId,
        link_data: linkData,
      },
    },
    description: `Create Marketing Ad Creative (${name})`,
  });

  const data = res.data || {};
  if (!res.ok || data.error || !data.id) {
    throw new Error(translateMetaApiError(data.error || (res.error as MetaApiErrorResponse)));
  }

  return data.id;
}

/**
 * Create final Ad object linking Ad Set and Ad Creative
 */
export async function createMarketingAd(params: {
  adAccountId: string;
  accessToken: string;
  name: string;
  adSetId: string;
  creativeId: string;
  status?: "ACTIVE" | "PAUSED";
}): Promise<string> {
  const { adAccountId, accessToken, name, adSetId, creativeId, status = "PAUSED" } = params;
  const actId = normalizeAdAccountId(adAccountId);

  const res = await metaAdsFetch<{ id?: string; error?: MetaApiErrorResponse }>({
    url: `${GRAPH_BASE_URL}/${actId}/ads`,
    method: "POST",
    accessToken,
    body: {
      name,
      adset_id: adSetId,
      creative: {
        creative_id: creativeId,
      },
      status,
    },
    description: `Create Marketing Ad (${name})`,
  });

  const data = res.data || {};
  if (!res.ok || data.error || !data.id) {
    throw new Error(translateMetaApiError(data.error || (res.error as MetaApiErrorResponse)));
  }

  return data.id;
}

/**
 * Toggle an ad's delivery status on Meta Graph API ('ACTIVE' | 'PAUSED')
 */
export async function updateMarketingAdStatus(params: {
  adId: string;
  campaignId?: string;
  adSetId?: string;
  accessToken: string;
  status: "ACTIVE" | "PAUSED";
}): Promise<boolean> {
  const { adId, campaignId, adSetId, accessToken, status } = params;

  // 1. Update Campaign Level on Meta Graph API (Controls the main toggle in Meta Ads Manager Campaigns tab)
  if (campaignId) {
    const campRes = await metaAdsFetch<{ success?: boolean; error?: MetaApiErrorResponse }>({
      url: `${GRAPH_BASE_URL}/${campaignId}`,
      method: "POST",
      accessToken,
      body: {
        status,
      },
      description: `Update Campaign Status (${campaignId} -> ${status})`,
    });
    const campData = campRes.data || {};
    if (!campRes.ok || campData.error) {
      throw new Error(
        `Failed to update Meta Campaign status: ${translateMetaApiError(
          campData.error || (campRes.error as MetaApiErrorResponse)
        )}`
      );
    }
  }

  // 2. Update Ad Set Level on Meta Graph API (Controls toggle in Meta Ads Manager Ad Sets tab)
  if (adSetId && adSetId !== campaignId) {
    try {
      await metaAdsFetch<{ success?: boolean; error?: MetaApiErrorResponse }>({
        url: `${GRAPH_BASE_URL}/${adSetId}`,
        method: "POST",
        accessToken,
        body: {
          status,
        },
        description: `Update Ad Set Status (${adSetId} -> ${status})`,
      });
    } catch (adSetErr) {
      console.warn(`[Meta Ads Status Warning] Failed to update ad set ${adSetId} status to ${status}:`, adSetErr);
    }
  }

  // 3. Update Ad Level on Meta Graph API (Controls toggle in Meta Ads Manager Ads tab)
  if (adId && adId !== campaignId && adId !== adSetId) {
    const res = await metaAdsFetch<{ success?: boolean; error?: MetaApiErrorResponse }>({
      url: `${GRAPH_BASE_URL}/${adId}`,
      method: "POST",
      accessToken,
      body: {
        status,
      },
      description: `Update Ad Status (${adId} -> ${status})`,
    });

    const data = res.data || {};
    if (!res.ok || data.error) {
      throw new Error(
        `Failed to update Meta Ad status: ${translateMetaApiError(
          data.error || (res.error as MetaApiErrorResponse)
        )}`
      );
    }
    return data.success ?? true;
  }

  return true;
}

/**
 * Deletes an ad or an entire campaign on Meta Graph API
 */
export async function deleteMarketingAd(params: {
  adId: string;
  campaignId?: string;
  adSetId?: string;
  accessToken: string;
  deleteCampaign?: boolean;
}): Promise<boolean> {
  const { adId, campaignId, accessToken, deleteCampaign } = params;

  if (deleteCampaign && campaignId) {
    const res = await metaAdsFetch<{ success?: boolean; error?: MetaApiErrorResponse }>({
      url: `${GRAPH_BASE_URL}/${campaignId}`,
      method: "DELETE",
      accessToken,
      description: `Delete Meta Campaign (${campaignId})`,
    });

    const data = res.data || {};
    if (!res.ok || data.error) {
      const err = data.error || (res.error as MetaApiErrorResponse);
      if (
        err?.code === 100 ||
        err?.code === 803 ||
        err?.message?.toLowerCase().includes("does not exist") ||
        err?.message?.toLowerCase().includes("cannot find")
      ) {
        console.warn(`[Meta Ads Delete] Campaign ${campaignId} already deleted or not found on Meta.`);
        return true;
      }
      throw new Error(`Failed to delete Meta Campaign: ${translateMetaApiError(err)}`);
    }
    return data.success ?? true;
  }

  if (adId) {
    const res = await metaAdsFetch<{ success?: boolean; error?: MetaApiErrorResponse }>({
      url: `${GRAPH_BASE_URL}/${adId}`,
      method: "DELETE",
      accessToken,
      description: `Delete Meta Ad (${adId})`,
    });

    const data = res.data || {};
    if (!res.ok || data.error) {
      const err = data.error || (res.error as MetaApiErrorResponse);
      if (
        err?.code === 100 ||
        err?.code === 803 ||
        err?.message?.toLowerCase().includes("does not exist") ||
        err?.message?.toLowerCase().includes("cannot find")
      ) {
        console.warn(`[Meta Ads Delete] Ad ${adId} already deleted or not found on Meta.`);
        return true;
      }
      throw new Error(`Failed to delete Meta Ad: ${translateMetaApiError(err)}`);
    }
    return data.success ?? true;
  }

  return true;
}

export interface UpdateMarketingAdParams {
  adAccountId: string;
  accessToken: string;
  campaignId: string;
  adSetId?: string;
  adId: string;
  name?: string;
  dailyBudget?: number; // In cents/paise
  pageId?: string;
  whatsappPhoneNumber?: string;
  headline?: string;
  primaryText?: string;
  description?: string;
  imageHash?: string;
  imageUrl?: string;
  conversionModality?: WhatsAppConversionModality;
  websiteUrl?: string;
  ctaType?: string;
  objective?: string;
  welcomeMessage?: WelcomeMessageConfig;
  carouselCards?: CarouselCardItem[];
}



export interface UpdateMarketingAdResult {
  updatedCampaign: boolean;
  updatedAdSet: boolean;
  updatedAd: boolean;
  newCreativeId?: string;
}

/**
 * Updates an existing ad campaign, ad set, budget, and creative copy/assets on Meta Marketing API
 */
export async function updateMarketingAd(
  params: UpdateMarketingAdParams
): Promise<UpdateMarketingAdResult> {
  const {
    adAccountId,
    accessToken,
    campaignId,
    adSetId,
    adId,
    name,
    dailyBudget,
    pageId,
    whatsappPhoneNumber,
    headline,
    primaryText,
    description,
    imageHash,
    imageUrl,
    conversionModality = "CLICK_TO_WHATSAPP",
    websiteUrl,
    ctaType,
    objective,
    welcomeMessage,
    carouselCards,
  } = params;


  let updatedCampaign = false;
  let updatedAdSet = false;
  let updatedAd = false;
  let newCreativeId: string | undefined;

  // 1. Update Campaign Level (Name)
  if (name && campaignId) {
    try {
      const campRes = await metaAdsFetch<{ success?: boolean; error?: MetaApiErrorResponse }>({
        url: `${GRAPH_BASE_URL}/${campaignId}`,
        method: "POST",
        accessToken,
        body: { name },
        description: `Update Campaign Name (${campaignId} -> ${name})`,
      });
      if (campRes.ok && !campRes.data?.error) {
        updatedCampaign = true;
      } else {
        console.warn("[updateMarketingAd] Warning updating campaign name:", campRes.data?.error);
      }
    } catch (campErr) {
      console.warn("[updateMarketingAd] Campaign name update warning:", campErr);
    }
  }

  // 2. Update Ad Set Level (Name & Daily Budget)
  if (adSetId) {
    const adSetBody: Record<string, unknown> = {};
    if (name) {
      adSetBody.name = `${name} - Ad Set`;
    }
    if (dailyBudget !== undefined && dailyBudget !== null && dailyBudget > 0) {
      adSetBody.daily_budget = dailyBudget;
    }

    if (Object.keys(adSetBody).length > 0) {
      try {
        const adSetRes = await metaAdsFetch<{ success?: boolean; error?: MetaApiErrorResponse }>({
          url: `${GRAPH_BASE_URL}/${adSetId}`,
          method: "POST",
          accessToken,
          body: adSetBody,
          description: `Update Ad Set (${adSetId})`,
        });
        if (adSetRes.ok && !adSetRes.data?.error) {
          updatedAdSet = true;
        } else {
          console.warn("[updateMarketingAd] Warning updating ad set:", adSetRes.data?.error);
        }
      } catch (adSetErr) {
        console.warn("[updateMarketingAd] Ad Set update warning:", adSetErr);
      }
    }
  }

  // 3. Update Creative (if any creative parameters are provided)
  const hasCreativeChanges = Boolean(
    headline !== undefined ||
    primaryText !== undefined ||
    description !== undefined ||
    imageHash !== undefined ||
    imageUrl !== undefined ||
    ctaType !== undefined ||
    welcomeMessage !== undefined ||
    (carouselCards && carouselCards.length >= 2)
  );

  if (hasCreativeChanges && pageId) {
    let welcomeMessageJson: string | undefined;
    if (welcomeMessage) {
      welcomeMessageJson = formatPageWelcomeMessage(welcomeMessage);
    }

    newCreativeId = await createMarketingAdCreative({
      adAccountId,
      accessToken,
      name: `${name || "Ad"} - Creative ${Date.now()}`,
      pageId,
      whatsappPhoneNumber,
      headline: headline || "Chat on WhatsApp",
      primaryText: primaryText || "",
      description,
      imageHash,
      imageUrl,
      carouselCards: carouselCards && carouselCards.length >= 2 ? carouselCards : undefined,
      conversionModality,
      websiteUrl,
      ctaType,
      objective,
      pageWelcomeMessage: welcomeMessageJson,
    });


    const adBody: Record<string, unknown> = {
      creative: { creative_id: newCreativeId },
    };
    if (name) {
      adBody.name = `${name} - Ad`;
    }

    const adRes = await metaAdsFetch<{ success?: boolean; error?: MetaApiErrorResponse }>({
      url: `${GRAPH_BASE_URL}/${adId}`,
      method: "POST",
      accessToken,
      body: adBody,
      description: `Update Ad Creative & Name (${adId})`,
    });

    const adData = adRes.data || {};
    if (!adRes.ok || adData.error) {
      throw new Error(
        `Failed to update Ad with new creative: ${translateMetaApiError(
          adData.error || (adRes.error as MetaApiErrorResponse)
        )}`
      );
    }
    updatedAd = true;
  } else if (name && adId) {
    // Only update Ad Name if no creative changes
    const adRes = await metaAdsFetch<{ success?: boolean; error?: MetaApiErrorResponse }>({
      url: `${GRAPH_BASE_URL}/${adId}`,
      method: "POST",
      accessToken,
      body: { name: `${name} - Ad` },
      description: `Update Ad Name (${adId})`,
    });
    if (adRes.ok && !adRes.data?.error) {
      updatedAd = true;
    }
  }

  return {
    updatedCampaign,
    updatedAdSet,
    updatedAd,
    newCreativeId,
  };
}

export interface AdInsightsResult {

  impressions: number;
  reach: number;
  spend: number;
  cpc: number;
  cpm: number;
  ctr: number;
  conversationsStarted: number;
  costPerConversation: number;
  results?: number;
  costPerResult?: number;
  resultType?: string;
  optimizationGoal?: string;
  lastSyncedAt: string;
}

/**
 * Fetch telemetry metrics from Meta Insights API
 */
export async function fetchAdInsights(params: {
  adId: string;
  accessToken: string;
  optimizationGoal?: string;
  objective?: string;
}): Promise<AdInsightsResult> {
  const { adId, accessToken, optimizationGoal, objective } = params;

  const fields = "impressions,reach,spend,cpc,cpm,ctr,actions,cost_per_action_type";
  const url = `${GRAPH_BASE_URL}/${adId}/insights?fields=${fields}&date_preset=maximum`;

  const res = await metaAdsFetch<{
    data?: Array<{
      impressions?: string;
      reach?: string;
      spend?: string;
      cpc?: string;
      cpm?: string;
      ctr?: string;
      actions?: Array<{ action_type: string; value: string }>;
      cost_per_action_type?: Array<{ action_type: string; value: string }>;
    }>;
    error?: MetaApiErrorResponse;
  }>({
    url,
    method: "GET",
    accessToken,
    description: `Fetch Ad Insights (${adId})`,
  });

  const data = res.data || {};
  if (!res.ok || data.error) {
    throw new Error(translateMetaApiError(data.error || (res.error as MetaApiErrorResponse)));
  }

  const row = data.data?.[0];
  const normalized = extractInsightsData(row, optimizationGoal, objective);

  return {
    impressions: normalized.impressions ?? 0,
    reach: normalized.reach ?? 0,
    spend: normalized.spend ?? 0,
    cpc: normalized.cpc ?? 0,
    cpm: normalized.cpm ?? 0,
    ctr: normalized.ctr ?? 0,
    conversationsStarted: normalized.conversationsStarted ?? 0,
    costPerConversation: normalized.costPerConversation ?? 0,
    results: normalized.results ?? 0,
    costPerResult: normalized.costPerResult ?? 0,
    resultType: normalized.resultType ?? "Results",
    optimizationGoal: normalized.optimizationGoal,
    lastSyncedAt: normalized.lastSyncedAt || new Date().toISOString(),
  };
}

export interface CreateFullAdParams {
  userId: string;
  adAccountId: string;
  accessToken: string;
  pageId: string;
  whatsappPhoneNumber?: string;
  campaignName: string;
  objective?: MetaCampaignObjective;
  conversionModality?: WhatsAppConversionModality;
  websiteUrl?: string;
  ctaType?: MetaCallToActionType | string;
  dailyBudget: number;
  currency?: string;
  targeting?: AdTargetingConfig;
  optimizationGoal?: "CONVERSATIONS" | "LINK_CLICKS" | "LEAD_GENERATION" | "REACH" | string;
  bidStrategy?: "LOWEST_COST_WITHOUT_CAP" | "COST_CAP" | "LOWEST_COST_WITH_BID_CAP" | string;
  billingEvent?: "IMPRESSIONS" | "LINK_CLICKS" | string;
  headline: string;
  primaryText: string;
  description?: string;
  imageBlob?: Blob;
  imageUrl?: string;
  imageHash?: string;
  welcomeMessage?: WelcomeMessageConfig;
  status?: "ACTIVE" | "PAUSED";
  carouselCards?: CarouselCardItem[];
}


/**
 * End-to-end Click to WhatsApp Ad creation pipeline across 5 Meta dependency stages
 */
export async function createFullClickToWhatsAppAd(
  params: CreateFullAdParams,
  dbSaver?: (data: any) => Promise<any>
) {
  const {
    userId,
    adAccountId,
    accessToken,
    pageId,
    whatsappPhoneNumber,
    campaignName,
    objective = "OUTCOME_ENGAGEMENT",
    conversionModality = "CLICK_TO_WHATSAPP",
    websiteUrl,
    ctaType,
    dailyBudget,
    currency = "USD",
    targeting,
    optimizationGoal,
    bidStrategy,
    billingEvent,
    headline,
    primaryText,
    description,
    imageBlob,
    imageUrl,
    welcomeMessage,
    status = "PAUSED",
    carouselCards,
  } = params;

  const pipelineStart = Date.now();
  console.log(`[Meta Ads Pipeline] Starting WhatsApp Ad creation (${conversionModality}) for user "${userId}", campaign "${campaignName}"`);

  let resolvedImageHash = params.imageHash;
  let resolvedImageUrl = imageUrl;

  // Step 1: Media Upload for Single Image or Carousel Cards
  const resolvedCarouselCards: CarouselCardItem[] = [];
  if (carouselCards && carouselCards.length >= 2) {
    console.log(`[Meta Ads Pipeline] [Step 1/5] Processing ${carouselCards.length} Carousel card images...`);
    for (let i = 0; i < carouselCards.length; i++) {
      const card = carouselCards[i];
      let cardHash = card.imageHash;
      let cardUrl = card.imageUrl;
      if (!cardHash && cardUrl && !cardUrl.startsWith("blob:")) {
        try {
          const uploadResult = await uploadAdImage({
            adAccountId,
            accessToken,
            imageUrl: cardUrl,
          });
          cardHash = uploadResult.hash;
          if (uploadResult.url) cardUrl = uploadResult.url;
        } catch (uploadErr) {
          console.warn(`[Meta Ads Pipeline] Warning uploading carousel card #${i + 1} image:`, uploadErr);
        }
      }
      resolvedCarouselCards.push({
        ...card,
        imageHash: cardHash,
        imageUrl: cardUrl,
      });
    }
  } else if (!resolvedImageHash && (imageBlob || imageUrl)) {
    try {
      console.log(`[Meta Ads Pipeline] [Step 1/5] Uploading image asset...`);
      const uploadResult = await uploadAdImage({
        adAccountId,
        accessToken,
        imageBlob,
        imageUrl,
      });
      resolvedImageHash = uploadResult.hash;
      if (uploadResult.url) {
        resolvedImageUrl = uploadResult.url;
      }
      console.log(`[Meta Ads Pipeline] [Step 1/5 Completed] Image Hash: ${resolvedImageHash}`);
    } catch (err: any) {
      console.error("[Meta Ads Pipeline Error - Step 1 Media Upload]:", err);
      throw new Error(`Media upload failed: ${err.message}`);
    }
  } else if (resolvedImageHash) {
    console.log(`[Meta Ads Pipeline] [Step 1/5 Skipped] Using existing Image Hash: ${resolvedImageHash}`);
  }


  // Step 2: Format & Validate page_welcome_message
  let welcomeMessageJson: string | undefined;
  if (welcomeMessage) {
    console.log(`[Meta Ads Pipeline] [Step 2/5] Formatting and validating page_welcome_message (${welcomeMessage.type})...`);
    welcomeMessageJson = formatPageWelcomeMessage(welcomeMessage);
  }

  // Step 3: Create Campaign
  console.log(`[Meta Ads Pipeline] [Step 3/5] Creating ODAX Campaign "${campaignName}" (${objective})...`);
  const campaignId = await createMarketingCampaign({
    adAccountId,
    accessToken,
    name: campaignName,
    objective,
    status,
  });
  console.log(`[Meta Ads Pipeline] [Step 3/5 Completed] Campaign ID: ${campaignId}`);

  let adSetId: string;
  let creativeId: string;
  let adId: string;

  try {
    // Step 4: Create Ad Set
    const adSetName = `${campaignName} - Ad Set`;
    console.log(`[Meta Ads Pipeline] [Step 4a/5] Creating Ad Set "${adSetName}" (Daily Budget: ${dailyBudget} ${currency})...`);
    adSetId = await createMarketingAdSet({
      adAccountId,
      accessToken,
      campaignId,
      objective,
      name: adSetName,
      dailyBudget,
      pageId,
      whatsappPhoneNumber,
      conversionModality,
      websiteUrl,
      targeting,
      optimizationGoal,
      bidStrategy,
      billingEvent,
      status,
    });
    console.log(`[Meta Ads Pipeline] [Step 4a/5 Completed] Ad Set ID: ${adSetId}`);

    // Step 5: Create Ad Creative
    const creativeName = `${campaignName} - Creative`;
    console.log(`[Meta Ads Pipeline] [Step 4b/5] Creating Ad Creative "${creativeName}"...`);
    creativeId = await createMarketingAdCreative({
      adAccountId,
      accessToken,
      name: creativeName,
      pageId,
      whatsappPhoneNumber,
      headline,
      primaryText,
      description,
      imageHash: resolvedImageHash,
      imageUrl: resolvedImageUrl,
      carouselCards: resolvedCarouselCards.length >= 2 ? resolvedCarouselCards : undefined,
      conversionModality,

      websiteUrl,
      ctaType,
      objective,
      pageWelcomeMessage: welcomeMessageJson,
    });
    console.log(`[Meta Ads Pipeline] [Step 4b/5 Completed] Creative ID: ${creativeId}`);

    // Step 6: Create Final Ad
    const adName = `${campaignName} - Ad`;
    console.log(`[Meta Ads Pipeline] [Step 5/5] Creating Final Meta Ad "${adName}" linking Ad Set and Creative...`);
    adId = await createMarketingAd({
      adAccountId,
      accessToken,
      name: adName,
      adSetId,
      creativeId,
      status,
    });
    console.log(`[Meta Ads Pipeline] [Step 5/5 Completed] Final Meta Ad ID: ${adId}`);
  } catch (pipelineErr) {
    // Clean up created campaign so orphan campaigns don't pile up on Meta when validation fails
    console.error(`[Meta Ads Pipeline Error] Pipeline failed after campaign creation. Initiating rollback for campaign: ${campaignId}`, pipelineErr);
    try {
      await metaAdsFetch({
        url: `${GRAPH_BASE_URL}/${campaignId}`,
        method: "DELETE",
        accessToken,
        description: `Rollback Orphan Campaign (${campaignId})`,
      });
      console.log(`[Meta Ads Pipeline] Successfully rolled back orphan campaign: ${campaignId}`);
    } catch (cleanupErr) {
      console.warn(`[Meta Ads Pipeline Warning] Failed to delete orphan campaign ${campaignId}:`, cleanupErr);
    }
    throw pipelineErr;
  }

  const durationMs = Date.now() - pipelineStart;
  console.log(`[Meta Ads Pipeline] All 5 stages completed successfully in ${durationMs}ms. Saving to database...`);

  const resolvedCtaType: MetaCallToActionType =
    ctaType && isValidCallToActionType(ctaType)
      ? (ctaType as MetaCallToActionType)
      : getDefaultCallToAction(objective, conversionModality);

  const recordPayload = {
    userId,
    metaCampaignId: campaignId,
    metaAdSetId: adSetId,
    metaCreativeId: creativeId,
    metaAdId: adId,
    name: campaignName,
    objective,
    conversionModality,
    status,
    dailyBudget,
    currency,
    headline,
    primaryText,
    mediaUrl: resolvedCarouselCards[0]?.imageUrl || resolvedImageUrl || null,
    mediaType: resolvedCarouselCards.length >= 2 ? "carousel" : "image",
    imageHash: resolvedCarouselCards[0]?.imageHash || resolvedImageHash || null,
    welcomeMessageType: welcomeMessage?.type || "autofill",
    welcomeMessageData: {
      ...((welcomeMessage as unknown as Record<string, unknown>) || {}),
      ctaType: resolvedCtaType,
    },
    cachedInsights: {
      impressions: 0,
      reach: 0,
      spend: 0,
      cpc: 0,
      cpm: 0,
      ctr: 0,
      conversationsStarted: 0,
      costPerConversation: 0,
      lastSyncedAt: new Date().toISOString(),
      ctaType: resolvedCtaType,
      carouselCards: resolvedCarouselCards.length >= 2 ? resolvedCarouselCards : undefined,
    },
  };


  if (dbSaver) {
    return await dbSaver(recordPayload);
  }

  // Default to createMetaAd query
  const { createMetaAd } = await import("@/lib/db/queries/meta-ads");
  return await createMetaAd(recordPayload);
}

/**
 * Safely parses raw Meta Graph API insights payload into normalized structure.
 * Reconciles dynamic "Results" and "Cost per Result" identical to Meta Ads Manager
 * by evaluating adset.optimization_goal and campaign.objective against the actions array.
 */
export function extractInsightsData(
  insightsData?: {
    impressions?: string | number;
    reach?: string | number;
    spend?: string | number;
    cpc?: string | number;
    cpm?: string | number;
    ctr?: string | number;
    clicks?: string | number;
    inline_link_clicks?: string | number;
    cost_per_inline_link_click?: string | number;
    frequency?: string | number;
    actions?: Array<{ action_type: string; value: string | number }>;
    cost_per_action_type?: Array<{ action_type: string; value: string | number }>;
    quality_ranking?: string;
    engagement_rate_ranking?: string;
    conversion_rate_ranking?: string;
  } | Array<any>,
  optimizationGoal?: string,
  objective?: string,
  ctaType?: string
): NonNullable<MetaAd["cachedInsights"]> {
  const row = Array.isArray(insightsData) ? insightsData[0] : insightsData;
  if (!row) {
    return {
      impressions: 0,
      reach: 0,
      spend: 0,
      cpc: 0,
      cpm: 0,
      ctr: 0,
      conversationsStarted: 0,
      costPerConversation: 0,
      results: 0,
      costPerResult: 0,
      resultType: "Results",
      optimizationGoal: optimizationGoal || undefined,
      ctaType: ctaType || undefined,
      lastSyncedAt: new Date().toISOString(),
    };
  }

  const spend = parseFloat(String(row.spend || "0"));
  const impressions = Number(row.impressions || 0);
  const reach = Number(row.reach || 0);
  const cpc = parseFloat(String(row.cpc || "0"));
  const cpm = parseFloat(String(row.cpm || "0"));
  const ctr = parseFloat(String(row.ctr || "0"));

  const clicks =
    row.clicks !== undefined && row.clicks !== null
      ? parseInt(String(row.clicks), 10)
      : undefined;
  const inlineLinkClicks =
    row.inline_link_clicks !== undefined && row.inline_link_clicks !== null
      ? parseInt(String(row.inline_link_clicks), 10)
      : undefined;
  const costPerInlineLinkClick =
    row.cost_per_inline_link_click !== undefined &&
    row.cost_per_inline_link_click !== null
      ? parseFloat(String(row.cost_per_inline_link_click))
      : undefined;
  const frequency =
    row.frequency !== undefined && row.frequency !== null
      ? parseFloat(String(row.frequency))
      : undefined;

  const qualityRanking = row.quality_ranking || undefined;
  const engagementRateRanking = row.engagement_rate_ranking || undefined;
  const conversionRateRanking = row.conversion_rate_ranking || undefined;

  const actions = Array.isArray(row.actions) ? row.actions : [];
  const costActions = Array.isArray(row.cost_per_action_type) ? row.cost_per_action_type : [];

  // Helper to extract numeric count for given action types
  const getActionValue = (types: string[]): number => {
    for (const t of types) {
      const match = actions.find((a: any) => a.action_type === t);
      if (match && match.value !== undefined && match.value !== null) {
        const val = parseInt(String(match.value), 10);
        if (!isNaN(val)) return val;
      }
    }
    return 0;
  };

  // Helper to extract cost per action for given action types
  const getActionCost = (types: string[]): number | null => {
    for (const t of types) {
      const match = costActions.find((a: any) => a.action_type === t);
      if (match && match.value !== undefined && match.value !== null) {
        const val = parseFloat(String(match.value));
        if (!isNaN(val) && val > 0) return val;
      }
    }
    return null;
  };

  // Canonical Meta action identifiers for Click to WhatsApp / Messaging
  const MESSAGING_CONV_TYPES = [
    "onsite_conversion.messaging_conversation_started_7d",
    "messaging_conversation_started_7d",
    "onsite_conversion.total_messaging_connection",
    "total_messaging_connection",
    "onsite_conversion.messaging_first_reply",
    "messaging_first_reply",
    "contact",
    "onsite_conversion.messaging_user_depth_2_message_send",
  ];

  const CONV_STARTED_TYPES = [
    "onsite_conversion.messaging_conversation_started_7d",
    "messaging_conversation_started_7d",
  ];
  const MSG_CONNECTION_TYPES = [
    "onsite_conversion.total_messaging_connection",
    "total_messaging_connection",
  ];
  const FIRST_REPLY_TYPES = [
    "onsite_conversion.messaging_first_reply",
    "messaging_first_reply",
  ];
  const CONTACT_TYPES = ["contact"];

  // 1. Resolve conversationsStarted (Ensuring 100% backward compatibility & accuracy for WhatsApp ads)
  let conversationsStarted = getActionValue(CONV_STARTED_TYPES);
  if (conversationsStarted === 0) {
    conversationsStarted = getActionValue(MSG_CONNECTION_TYPES);
  }
  if (conversationsStarted === 0) {
    conversationsStarted = getActionValue(FIRST_REPLY_TYPES);
  }
  if (conversationsStarted === 0) {
    conversationsStarted = getActionValue(CONTACT_TYPES);
  }

  // Cost per conversation resolution (with spend fallback)
  let costPerConversation = getActionCost(MESSAGING_CONV_TYPES) || 0;
  if (costPerConversation === 0 && conversationsStarted > 0 && spend > 0) {
    costPerConversation = parseFloat((spend / conversationsStarted).toFixed(2));
  }

  // 2. Resolve primary Results and Result Type according to Meta Ads Manager mapping
  const normGoal = (optimizationGoal || "").toUpperCase().trim();
  let results = 0;
  let costPerResult = 0;
  let resultType = "Results";

  if (normGoal === "CONVERSATIONS") {
    results = conversationsStarted;
    costPerResult = costPerConversation;
    if (getActionValue(CONV_STARTED_TYPES) > 0) {
      resultType = "Messaging Conversations";
    } else if (getActionValue(MSG_CONNECTION_TYPES) > 0) {
      resultType = "Messaging Connections";
    } else {
      resultType = "WhatsApp Chats";
    }
  } else if (normGoal === "LINK_CLICKS") {
    results = getActionValue(["link_click"]);
    const cost = getActionCost(["link_click"]);
    costPerResult = cost !== null ? cost : (results > 0 && spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
    resultType = "Link Clicks";
  } else if (normGoal === "LANDING_PAGE_VIEWS") {
    results = getActionValue(["landing_page_view"]) || getActionValue(["link_click"]);
    const cost = getActionCost(["landing_page_view", "link_click"]);
    costPerResult = cost !== null ? cost : (results > 0 && spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
    resultType = "Landing Page Views";
  } else if (normGoal === "LEAD_GENERATION" || normGoal === "QUALITY_LEAD") {
    results = getActionValue(["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"]);
    const cost = getActionCost(["lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"]);
    costPerResult = cost !== null ? cost : (results > 0 && spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
    resultType = "Leads";
  } else if (normGoal === "POST_ENGAGEMENT") {
    results = getActionValue(["post_engagement", "page_engagement"]);
    const cost = getActionCost(["post_engagement", "page_engagement"]);
    costPerResult = cost !== null ? cost : (results > 0 && spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
    resultType = "Post Engagements";
  } else if (normGoal === "PAGE_LIKES") {
    results = getActionValue(["like"]);
    const cost = getActionCost(["like"]);
    costPerResult = cost !== null ? cost : (results > 0 && spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
    resultType = "Page Likes";
  } else if (normGoal === "REACH") {
    results = reach;
    costPerResult = results > 0 && spend > 0 ? parseFloat((spend / results).toFixed(4)) : 0;
    resultType = "Reach";
  } else if (normGoal === "IMPRESSIONS") {
    results = impressions;
    costPerResult = results > 0 && spend > 0 ? parseFloat(((spend / results) * 1000).toFixed(2)) : 0;
    resultType = "Impressions";
  } else if (normGoal === "OFFSITE_CONVERSIONS") {
    results = getActionValue(["purchase", "omni_purchase", "offsite_conversion.fb_pixel_purchase"]);
    const cost = getActionCost(["purchase", "omni_purchase", "offsite_conversion.fb_pixel_purchase"]);
    costPerResult = cost !== null ? cost : (results > 0 && spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
    resultType = "Purchases";
  } else {
    // Dynamic Fallback (No specific goal provided, or unknown goal)
    // Check if any messaging actions exist first (WhatsApp portal default)
    if (conversationsStarted > 0) {
      results = conversationsStarted;
      costPerResult = costPerConversation;
      resultType = getActionValue(MSG_CONNECTION_TYPES) > 0 && getActionValue(CONV_STARTED_TYPES) === 0
        ? "Messaging Connections"
        : "WhatsApp Chats";
    } else {
      // Check other standard conversion action types
      const linkClicks = getActionValue(["link_click"]);
      const leads = getActionValue(["lead", "onsite_conversion.lead_grouped"]);
      const purchases = getActionValue(["purchase", "omni_purchase"]);
      const engagements = getActionValue(["post_engagement", "page_engagement"]);

      if (leads > 0) {
        results = leads;
        resultType = "Leads";
        const cost = getActionCost(["lead", "onsite_conversion.lead_grouped"]);
        costPerResult = cost !== null ? cost : (spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
      } else if (linkClicks > 0) {
        results = linkClicks;
        resultType = "Link Clicks";
        const cost = getActionCost(["link_click"]);
        costPerResult = cost !== null ? cost : (spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
      } else if (purchases > 0) {
        results = purchases;
        resultType = "Purchases";
        const cost = getActionCost(["purchase", "omni_purchase"]);
        costPerResult = cost !== null ? cost : (spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
      } else if (engagements > 0) {
        results = engagements;
        resultType = "Post Engagements";
        const cost = getActionCost(["post_engagement", "page_engagement"]);
        costPerResult = cost !== null ? cost : (spend > 0 ? parseFloat((spend / results).toFixed(2)) : 0);
      } else {
        results = 0;
        costPerResult = 0;
        resultType = "Results";
      }
    }
  }

  // Final fallback: if results exist and costPerResult is still 0, calculate spend / results
  if (costPerResult === 0 && results > 0 && spend > 0) {
    costPerResult = parseFloat((spend / results).toFixed(2));
  }

  return {
    impressions,
    reach,
    spend,
    cpc,
    cpm,
    ctr,
    clicks,
    inlineLinkClicks,
    costPerInlineLinkClick,
    frequency,
    conversationsStarted,
    costPerConversation,
    results,
    costPerResult,
    resultType,
    optimizationGoal: optimizationGoal || undefined,
    ctaType: ctaType || undefined,
    qualityRanking,
    engagementRateRanking,
    conversionRateRanking,
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Transforms raw Meta Graph API ad object into a NewMetaAd entity
 */
export function parseMetaAdToRecord(
  userId: string,
  rawAd: any,
  defaultCurrency = "INR"
): NewMetaAd {
  const creative = rawAd.creative || {};
  const adset = rawAd.adset || {};
  const campaign = rawAd.campaign || {};

  // Extract headline, primaryText, mediaUrl with fallbacks to object_story_spec.link_data
  const linkData = creative.object_story_spec?.link_data;
  const headline = creative.title || linkData?.name || creative.name || null;
  const primaryText = creative.body || linkData?.message || null;
  const mediaUrl =
    creative.image_url ||
    creative.thumbnail_url ||
    linkData?.picture ||
    linkData?.image_crops?.original ||
    null;
  const imageHash = creative.image_hash || null;

  // Resolve CTA Type
  const ctaType =
    creative.call_to_action_type ||
    linkData?.call_to_action?.type ||
    undefined;

  // Detect mediaType: if creative.video_id is present, set "video"
  const mediaType = creative.video_id ? "video" : (rawAd.mediaType || "image");

  // Extract and parse welcome message
  let welcomeMessageType: "autofill" | "ice_breakers" = "autofill";
  let welcomeMessageData: Record<string, unknown> | undefined = undefined;

  if (creative.page_welcome_message) {
    try {
      const parsed =
        typeof creative.page_welcome_message === "string"
          ? JSON.parse(creative.page_welcome_message)
          : creative.page_welcome_message;
      welcomeMessageData = parsed;
      if (parsed?.text_format?.customer_action_type === "ice_breakers") {
        welcomeMessageType = "ice_breakers";
      } else {
        welcomeMessageType = "autofill";
      }
    } catch {
      welcomeMessageData = undefined;
    }
  }

  // Parse telemetry insights with ad set performance goal and campaign objective context
  const rawInsights =
    rawAd.insights?.data?.[0] || (Array.isArray(rawAd.insights) ? rawAd.insights[0] : rawAd.insights);
  const cachedInsights = extractInsightsData(
    rawInsights,
    adset.optimization_goal,
    campaign.objective,
    ctaType
  );

  const dailyBudget =
    adset.daily_budget || campaign.daily_budget
      ? Number(adset.daily_budget || campaign.daily_budget)
      : null;
  const status = rawAd.effective_status || rawAd.status || "PAUSED";
  const objective = campaign.objective || "OUTCOME_ENGAGEMENT";

  return {
    userId,
    metaCampaignId: campaign.id || rawAd.campaign_id || "",
    metaAdSetId: adset.id || rawAd.adset_id || "",
    metaCreativeId: creative.id || "",
    metaAdId: rawAd.id,
    name: rawAd.name || campaign.name || headline || "Ad Campaign",
    objective,
    status,
    dailyBudget,
    currency: defaultCurrency,
    headline,
    primaryText,
    mediaUrl,
    mediaType,
    imageHash,
    welcomeMessageType,
    welcomeMessageData,
    cachedInsights: {
      ...cachedInsights,
      ctaType: ctaType || cachedInsights.ctaType,
      previewShareableLink: rawAd.preview_shareable_link || undefined,
      issuesInfo:
        rawAd.issues_info && rawAd.issues_info.length > 0
          ? rawAd.issues_info
          : undefined,
      adReviewFeedback: rawAd.ad_review_feedback || undefined,
      targeting: adset.targeting || undefined,
      destinationType: adset.destination_type || undefined,
      bidStrategy: adset.bid_strategy || undefined,
      billingEvent: adset.billing_event || undefined,
      pacingType: Array.isArray(adset.pacing_type) ? adset.pacing_type : undefined,
      startTime: campaign.start_time || adset.start_time || undefined,
      endTime: campaign.stop_time || adset.end_time || undefined,
      buyingType: campaign.buying_type || undefined,
      specialAdCategories: Array.isArray(campaign.special_ad_categories)
        ? campaign.special_ad_categories
        : undefined,
      budgetRemaining: campaign.budget_remaining || undefined,
      lifetimeBudget: adset.lifetime_budget || campaign.lifetime_budget || undefined,
      promotedObject: adset.promoted_object || undefined,
      adSetName: adset.name || undefined,
      campaignName: campaign.name || undefined,
      creativeName: creative.name || undefined,
      linkUrl: creative.link_url || undefined,
      rawAdSnapshot: rawAd || undefined,
    },
  };
}

export interface FetchAccountAdsOptions {
  adAccountId: string;
  accessToken: string;
  onlyWhatsApp?: boolean;
  statusFilter?: string[];
  limit?: number;
}

export const META_ADS_GRAPH_API_FIELDS = [
  // 1. Core Ad Node Identifiers & Diagnostics
  "id",
  "name",
  "status",
  "configured_status",
  "effective_status",
  "created_time",
  "updated_time",
  "bid_amount",
  "preview_shareable_link",
  "issues_info",
  "ad_review_feedback",
  "recommendations",
  "tracking_specs",

  // 2. Parent Campaign Hierarchy
  "campaign{id,name,objective,status,configured_status,effective_status,daily_budget,lifetime_budget,budget_remaining,buying_type,start_time,stop_time,special_ad_categories}",

  // 3. Parent Ad Set Hierarchy
  "adset{id,name,status,configured_status,effective_status,daily_budget,lifetime_budget,destination_type,optimization_goal,bid_strategy,billing_event,targeting,promoted_object,start_time,end_time,pacing_type}",

  // 4. Creative Specifications
  "creative{id,name,title,body,image_url,thumbnail_url,image_hash,video_id,call_to_action_type,link_url,status,object_story_spec,page_welcome_message,asset_feed_spec}",

  // 5. Performance Insights & Telemetry
  "insights.date_preset(maximum){impressions,reach,spend,cpc,cpm,ctr,clicks,inline_link_clicks,cost_per_inline_link_click,frequency,actions,action_values,cost_per_action_type,purchase_roas,quality_ranking,engagement_rate_ranking,conversion_rate_ranking}",
].join(",");

/**
 * Fetches all ads from the connected Meta Ad Account via Graph API v26.0
 */
export async function fetchAccountAdsFromMeta(
  options: FetchAccountAdsOptions
): Promise<Array<any>> {
  const {
    adAccountId,
    accessToken,
    onlyWhatsApp = false,
    statusFilter,
    limit = 100,
  } = options;
  const actId = normalizeAdAccountId(adAccountId);

  const fields = META_ADS_GRAPH_API_FIELDS;

  let currentUrl: string | null = `${GRAPH_BASE_URL}/${actId}/ads?fields=${fields}&limit=${limit}`;
  const allAds: any[] = [];
  let pageCount = 0;
  const maxPages = 5; // Safety cap: up to 500 ads

  while (currentUrl && pageCount < maxPages) {
    pageCount++;
    const response: MetaAdsFetchResult<{
      data?: Array<any>;
      paging?: { next?: string; cursors?: { after?: string } };
      error?: MetaApiErrorResponse;
    }> = await metaAdsFetch<{
      data?: Array<any>;
      paging?: { next?: string; cursors?: { after?: string } };
      error?: MetaApiErrorResponse;
    }>({
      url: currentUrl,
      method: "GET",
      accessToken,
      description: `Fetch Account Ads (${actId} - Page ${pageCount})`,
    });

    const data = response.data || {};
    if (!response.ok || data.error) {
      throw new Error(
        translateMetaApiError(
          data.error || (response.error as MetaApiErrorResponse | null)
        )
      );
    }

    const pageAds = data.data || [];
    allAds.push(...pageAds);

    // If next cursor exists, continue; otherwise terminate pagination
    currentUrl = data.paging?.next || null;
  }

  let filteredAds = allAds;

  // In-memory status filter from ad details
  if (statusFilter && statusFilter.length > 0) {
    const allowed = new Set(statusFilter.map((s) => s.toUpperCase()));
    filteredAds = filteredAds.filter((ad) => {
      const effStatus = (ad.effective_status || ad.status || "").toUpperCase();
      return allowed.has(effStatus);
    });
  }

  // In-memory Click-to-WhatsApp filter from ad details
  if (onlyWhatsApp) {
    filteredAds = filteredAds.filter((ad) => {
      const destType = (ad.adset?.destination_type || "").toUpperCase();
      const hasWelcome = Boolean(ad.creative?.page_welcome_message);
      const ctaType = (
        ad.creative?.call_to_action_type ||
        ad.creative?.object_story_spec?.link_data?.call_to_action?.type ||
        ""
      ).toUpperCase();
      const hasWhatsAppNumber = Boolean(
        ad.adset?.promoted_object?.whatsapp_phone_number
      );

      return (
        destType === "WHATSAPP" ||
        hasWelcome ||
        ctaType === "WHATSAPP_MESSAGE" ||
        ctaType === "CHAT_WITH_US" ||
        ctaType === "MESSAGE_PAGE" ||
        hasWhatsAppNumber
      );
    });
  }

  return filteredAds;
}

/**
 * Ingests and synchronizes an array of raw Meta Ads into the local database,
 * reconciling deleted ads so that local state perfectly matches Meta Ads Manager.
 */
export async function syncMetaAdsToDatabase(
  userId: string,
  rawAds: any[],
  currency = "INR",
  dbPruner?: (userId: string, activeMetaAdIds: string[]) => Promise<number>
): Promise<{
  syncedCount: number;
  prunedCount: number;
  totalFound: number;
  ads: MetaAd[];
}> {
  const pruner = dbPruner || pruneMetaAdsNotInList;

  if (!rawAds || rawAds.length === 0) {
    const prunedCount = await pruner(userId, []);
    return { syncedCount: 0, prunedCount, totalFound: 0, ads: [] };
  }

  const records = rawAds.map((ad) => parseMetaAdToRecord(userId, ad, currency));
  const { inserted, updated } = await bulkUpsertMetaAds(userId, records);

  // Prune any stale or deleted local ads that no longer exist on Meta
  const activeMetaAdIds = rawAds
    .map((ad) => String(ad.id || ad.metaAdId || ""))
    .filter(Boolean);
  const prunedCount = await pruner(userId, activeMetaAdIds);

  const reconciledAds = await getMetaAdsByUserId(userId);

  return {
    syncedCount: inserted + updated,
    prunedCount,
    totalFound: rawAds.length,
    ads: reconciledAds,
  };
}

/**
 * Fetches the currency of the connected Meta Ad Account directly from Graph API
 */
export async function fetchAdAccountCurrency(
  adAccountId: string,
  accessToken: string
): Promise<string> {
  const actId = normalizeAdAccountId(adAccountId);
  try {
    const res = await metaAdsFetch<{ currency?: string; error?: MetaApiErrorResponse }>({
      url: `${GRAPH_BASE_URL}/${actId}?fields=currency`,
      method: "GET",
      accessToken,
      description: `Fetch Ad Account Currency (${actId})`,
    });
    if (res.ok && res.data?.currency) {
      return res.data.currency.toUpperCase();
    }
    return "INR";
  } catch (err) {
    console.warn(`[fetchAdAccountCurrency] Warning for ${actId}:`, err);
    return "INR";
  }
}

export {
  isClickToWhatsAppAd,
  getObjectiveLabel,
  type AdClassificationInput,
} from "./ads-classification";

export {
  getCurrencySymbol,
  formatCurrencyAmount,
  formatBudgetFromCents,
  resolvePrimaryCurrency,
  calculateEstimatedConversationSavings,
} from "./ads-currency";



