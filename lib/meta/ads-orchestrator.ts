import { metaAdsFetch } from "./ads-logger";
import { META_API_VERSION } from "./constants";
import { type MetaAd, type NewMetaAd } from "@/lib/db/schema/meta-ads";
import { bulkUpsertMetaAds } from "@/lib/db/queries/meta-ads";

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

/**
 * Create an ODAX Campaign in Meta Ads
 */
export async function createMarketingCampaign(params: {
  adAccountId: string;
  accessToken: string;
  name: string;
  objective?: "OUTCOME_ENGAGEMENT" | "OUTCOME_LEADS" | "OUTCOME_SALES" | "OUTCOME_TRAFFIC";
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
}

/**
 * Create an Ad Set configured for Click to WhatsApp Conversations
 */
export async function createMarketingAdSet(params: {
  adAccountId: string;
  accessToken: string;
  campaignId: string;
  name: string;
  dailyBudget: number; // In smallest currency unit (e.g. cents/paise)
  pageId: string;
  whatsappPhoneNumber?: string;
  targeting?: AdTargetingConfig;
  optimizationGoal?: "CONVERSATIONS" | "LINK_CLICKS" | "LEAD_GENERATION" | "REACH" | string;
  bidStrategy?: "LOWEST_COST_WITHOUT_CAP" | "COST_CAP" | "LOWEST_COST_WITH_BID_CAP" | string;
  billingEvent?: "IMPRESSIONS" | "LINK_CLICKS" | string;
  startTime?: string;
  status?: "ACTIVE" | "PAUSED";
}): Promise<string> {
  const {
    adAccountId,
    accessToken,
    campaignId,
    name,
    dailyBudget,
    pageId,
    targeting,
    optimizationGoal = "CONVERSATIONS",
    bidStrategy = "LOWEST_COST_WITHOUT_CAP",
    billingEvent = "IMPRESSIONS",
    startTime,
    status = "PAUSED",
  } = params;
  const actId = normalizeAdAccountId(adAccountId);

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
        targetingPayload.instagram_positions = instagramPositions;
      }
      if (publisherPlatforms.includes("messenger") && messengerPositions && messengerPositions.length > 0) {
        targetingPayload.messenger_positions = messengerPositions;
      }
    }
  } else if (!placementType || placementType === "AUTOMATIC") {
    // Advantage+ Placements: default publisher platforms without restrictive positions
    targetingPayload.publisher_platforms = ["facebook", "instagram", "messenger"];
  }

  const res = await metaAdsFetch<{ id?: string; error?: MetaApiErrorResponse }>({
    url: `${GRAPH_BASE_URL}/${actId}/adsets`,
    method: "POST",
    accessToken,
    body: {
      name,
      campaign_id: campaignId,
      daily_budget: dailyBudget,
      bid_strategy: bidStrategy,
      billing_event: billingEvent,
      optimization_goal: optimizationGoal,
      destination_type: "WHATSAPP",
      promoted_object: {
        page_id: pageId,
      },
      targeting: targetingPayload,
      start_time: startTime || undefined,
      status,
    },
    description: `Create Marketing Ad Set (${name})`,
  });

  const data = res.data || {};
  if (!res.ok || data.error || !data.id) {
    throw new Error(translateMetaApiError(data.error || (res.error as MetaApiErrorResponse)));
  }

  return data.id;
}

/**
 * Create an Ad Creative containing page_welcome_message and WhatsApp CTA
 */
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
  pageWelcomeMessage: string;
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
    pageWelcomeMessage,
  } = params;
  const actId = normalizeAdAccountId(adAccountId);
  const cleanPhone = normalizePhoneNumber(whatsappPhoneNumber);
  const waLink = cleanPhone ? `https://wa.me/${cleanPhone}` : "https://api.whatsapp.com/send";

  const linkData: Record<string, unknown> = {
    message: primaryText,
    link: waLink,
    caption: "wa.me",
    name: headline,
    description: description || undefined,
    call_to_action: {
      type: "WHATSAPP_MESSAGE",
      value: {
        app_destination: "WHATSAPP",
        link: waLink,
      },
    },
    page_welcome_message: pageWelcomeMessage,
  };

  if (imageHash) {
    linkData.image_hash = imageHash;
  } else if (imageUrl) {
    linkData.picture = imageUrl;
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
  accessToken: string;
  status: "ACTIVE" | "PAUSED";
}): Promise<boolean> {
  const { adId, accessToken, status } = params;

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
    throw new Error(translateMetaApiError(data.error || (res.error as MetaApiErrorResponse)));
  }

  return data.success ?? true;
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
  lastSyncedAt: string;
}

/**
 * Fetch telemetry metrics from Meta Insights API
 */
export async function fetchAdInsights(params: {
  adId: string;
  accessToken: string;
}): Promise<AdInsightsResult> {
  const { adId, accessToken } = params;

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
      lastSyncedAt: new Date().toISOString(),
    };
  }

  const convStartedAction = row.actions?.find(
    (a) =>
      a.action_type === "onsite_conversion.messaging_conversation_started_7d" ||
      a.action_type === "onsite_conversion.messaging_first_reply" ||
      a.action_type === "contact"
  );
  const costPerConvAction = row.cost_per_action_type?.find(
    (a) =>
      a.action_type === "onsite_conversion.messaging_conversation_started_7d" ||
      a.action_type === "onsite_conversion.messaging_first_reply"
  );

  return {
    impressions: Number(row.impressions || 0),
    reach: Number(row.reach || 0),
    spend: parseFloat(row.spend || "0"),
    cpc: parseFloat(row.cpc || "0"),
    cpm: parseFloat(row.cpm || "0"),
    ctr: parseFloat(row.ctr || "0"),
    conversationsStarted: convStartedAction ? parseInt(convStartedAction.value, 10) : 0,
    costPerConversation: costPerConvAction ? parseFloat(costPerConvAction.value) : 0,
    lastSyncedAt: new Date().toISOString(),
  };
}

export interface CreateFullAdParams {
  userId: string;
  adAccountId: string;
  accessToken: string;
  pageId: string;
  whatsappPhoneNumber?: string;
  campaignName: string;
  objective?: "OUTCOME_ENGAGEMENT" | "OUTCOME_LEADS" | "OUTCOME_SALES" | "OUTCOME_TRAFFIC";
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
  welcomeMessage: WelcomeMessageConfig;
  status?: "ACTIVE" | "PAUSED";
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
  } = params;

  const pipelineStart = Date.now();
  console.log(`[Meta Ads Pipeline] Starting Click to WhatsApp Ad creation for user "${userId}", campaign "${campaignName}"`);

  let resolvedImageHash = params.imageHash;
  let resolvedImageUrl = imageUrl;

  // Step 1: Media Upload (if image file or URL provided without existing hash)
  if (!resolvedImageHash && (imageBlob || imageUrl)) {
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
  console.log(`[Meta Ads Pipeline] [Step 2/5] Formatting and validating page_welcome_message (${welcomeMessage.type})...`);
  const welcomeMessageJson = formatPageWelcomeMessage(welcomeMessage);

  // Step 3: Create Campaign
  console.log(`[Meta Ads Pipeline] [Step 3/5] Creating ODAX Campaign "${campaignName}"...`);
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
      name: adSetName,
      dailyBudget,
      pageId,
      whatsappPhoneNumber,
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

  const recordPayload = {
    userId,
    metaCampaignId: campaignId,
    metaAdSetId: adSetId,
    metaCreativeId: creativeId,
    metaAdId: adId,
    name: campaignName,
    objective,
    status,
    dailyBudget,
    currency,
    headline,
    primaryText,
    mediaUrl: resolvedImageUrl || null,
    mediaType: "image",
    imageHash: resolvedImageHash || null,
    welcomeMessageType: welcomeMessage.type,
    welcomeMessageData: welcomeMessage as unknown as Record<string, unknown>,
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
 * Safely parses raw Meta Graph API insights payload into normalized structure
 */
export function extractInsightsData(
  insightsData?: {
    impressions?: string | number;
    reach?: string | number;
    spend?: string | number;
    cpc?: string | number;
    cpm?: string | number;
    ctr?: string | number;
    actions?: Array<{ action_type: string; value: string | number }>;
    cost_per_action_type?: Array<{ action_type: string; value: string | number }>;
  } | Array<any>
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
      lastSyncedAt: new Date().toISOString(),
    };
  }

  const convStartedAction = row.actions?.find(
    (a: any) =>
      a.action_type === "onsite_conversion.messaging_conversation_started_7d" ||
      a.action_type === "onsite_conversion.messaging_first_reply" ||
      a.action_type === "contact"
  );

  const costPerConvAction = row.cost_per_action_type?.find(
    (a: any) =>
      a.action_type === "onsite_conversion.messaging_conversation_started_7d" ||
      a.action_type === "onsite_conversion.messaging_first_reply"
  );

  return {
    impressions: Number(row.impressions || 0),
    reach: Number(row.reach || 0),
    spend: parseFloat(String(row.spend || "0")),
    cpc: parseFloat(String(row.cpc || "0")),
    cpm: parseFloat(String(row.cpm || "0")),
    ctr: parseFloat(String(row.ctr || "0")),
    conversationsStarted: convStartedAction ? parseInt(String(convStartedAction.value), 10) : 0,
    costPerConversation: costPerConvAction ? parseFloat(String(costPerConvAction.value)) : 0,
    lastSyncedAt: new Date().toISOString(),
  };
}

/**
 * Transforms raw Meta Graph API ad object into a NewMetaAd entity
 */
export function parseMetaAdToRecord(
  userId: string,
  rawAd: any,
  defaultCurrency = "USD"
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

  // Parse telemetry insights
  const rawInsights =
    rawAd.insights?.data?.[0] || (Array.isArray(rawAd.insights) ? rawAd.insights[0] : rawAd.insights);
  const cachedInsights = extractInsightsData(rawInsights);

  const dailyBudget = adset.daily_budget ? Number(adset.daily_budget) : null;
  const status = rawAd.status || rawAd.effective_status || "PAUSED";
  const objective = campaign.objective || "OUTCOME_ENGAGEMENT";

  return {
    userId,
    metaCampaignId: campaign.id || rawAd.campaign_id || "",
    metaAdSetId: adset.id || rawAd.adset_id || "",
    metaCreativeId: creative.id || "",
    metaAdId: rawAd.id,
    name: rawAd.name || headline || "Ad Campaign",
    objective,
    status,
    dailyBudget,
    currency: defaultCurrency,
    headline,
    primaryText,
    mediaUrl,
    mediaType: "image",
    imageHash,
    welcomeMessageType,
    welcomeMessageData,
    cachedInsights,
  };
}

export interface FetchAccountAdsOptions {
  adAccountId: string;
  accessToken: string;
  onlyWhatsApp?: boolean;
  limit?: number;
}

/**
 * Fetches all ads from the connected Meta Ad Account via Graph API v26.0
 */
export async function fetchAccountAdsFromMeta(
  options: FetchAccountAdsOptions
): Promise<Array<any>> {
  const { adAccountId, accessToken, onlyWhatsApp = false, limit = 100 } = options;
  const actId = normalizeAdAccountId(adAccountId);

  const fields = [
    "id",
    "name",
    "status",
    "configured_status",
    "effective_status",
    "created_time",
    "updated_time",
    "campaign{id,name,objective,status}",
    "adset{id,name,daily_budget,lifetime_budget,destination_type,optimization_goal,bid_strategy}",
    "creative{id,name,title,body,image_url,thumbnail_url,image_hash,object_story_spec,page_welcome_message}",
    "insights.date_preset(maximum){impressions,reach,spend,cpc,cpm,ctr,actions,cost_per_action_type}",
  ].join(",");

  const filtering = encodeURIComponent(
    JSON.stringify([
      {
        field: "effective_status",
        operator: "IN",
        value: [
          "ACTIVE",
          "PAUSED",
          "CAMPAIGN_PAUSED",
          "ADSET_PAUSED",
          "PENDING_REVIEW",
          "DISAPPROVED",
          "PREAPPROVED",
          "WITH_ISSUES",
        ],
      },
    ])
  );

  let currentUrl: string | null = `${GRAPH_BASE_URL}/${actId}/ads?fields=${fields}&filtering=${filtering}&limit=${limit}`;
  const allAds: any[] = [];
  let pageCount = 0;
  const maxPages = 5; // Safety cap: up to 500 ads

  while (currentUrl && pageCount < maxPages) {
    pageCount++;
    const response: {
      ok: boolean;
      data?: {
        data?: Array<any>;
        paging?: { next?: string; cursors?: { after?: string } };
        error?: MetaApiErrorResponse;
      };
      error?: MetaApiErrorResponse;
    } = await metaAdsFetch<{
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
      throw new Error(translateMetaApiError(data.error || (response.error as MetaApiErrorResponse)));
    }

    const pageAds = data.data || [];
    allAds.push(...pageAds);

    // If next cursor exists, continue; otherwise terminate pagination
    currentUrl = data.paging?.next || null;
  }

  if (onlyWhatsApp) {
    return allAds.filter((ad) => {
      const destType = ad.adset?.destination_type;
      const hasWelcome = Boolean(ad.creative?.page_welcome_message);
      const ctaType = ad.creative?.object_story_spec?.link_data?.call_to_action?.type;
      return (
        destType === "WHATSAPP" ||
        hasWelcome ||
        ctaType === "WHATSAPP_MESSAGE" ||
        ctaType === "MESSAGE_PAGE"
      );
    });
  }

  return allAds;
}

/**
 * Ingests and synchronizes an array of raw Meta Ads into the local database
 */
export async function syncMetaAdsToDatabase(
  userId: string,
  rawAds: any[],
  currency = "USD"
): Promise<{ syncedCount: number; totalFound: number; ads: MetaAd[] }> {
  if (!rawAds || rawAds.length === 0) {
    return { syncedCount: 0, totalFound: 0, ads: [] };
  }

  const records = rawAds.map((ad) => parseMetaAdToRecord(userId, ad, currency));
  const { inserted, updated, ads } = await bulkUpsertMetaAds(userId, records);

  return {
    syncedCount: inserted + updated,
    totalFound: rawAds.length,
    ads,
  };
}

