import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  updateMetaAdsCredentials,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import { META_API_VERSION } from "@/lib/meta/constants";
import { metaAdsFetch } from "@/lib/meta/ads-logger";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/ads/verify
 * Tests token permissions, verifies Facebook Page linkage, checks Ad Account status,
 * and optionally updates the business credentials record.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    if (user.role === "agent") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Business access required." },
        { status: 403 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);

    const body = await req.json().catch(() => ({}));
    const adAccountId = (body.adAccountId ?? credential?.adAccountId ?? "").trim();
    const facebookPageId = (body.facebookPageId ?? credential?.facebookPageId ?? "").trim();
    const metaDatasetId = (body.metaDatasetId ?? credential?.metaDatasetId ?? "").trim();
    const metaAdsAccessToken = body.metaAdsAccessToken !== undefined
      ? body.metaAdsAccessToken.trim()
      : (credential?.metaAdsAccessToken ?? "").trim();
    const shouldSave = Boolean(body.save);

    // Save credentials to database if requested
    if (shouldSave) {
      await updateMetaAdsCredentials(user.id, {
        adAccountId: adAccountId || null,
        facebookPageId: facebookPageId || null,
        metaDatasetId: metaDatasetId || null,
        metaAdsAccessToken: metaAdsAccessToken || null,
      });
    }

    // Resolve the active token for advertising (prioritizing dedicated marketing token)
    const token = metaAdsAccessToken || (credential ? getEffectiveMetaAdsToken(credential) : "") || "";

    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "No Meta Ads Access Token or WhatsApp credentials found. Please configure a Marketing API token or connect your account.",
        },
        { status: 400 }
      );
    }

    const version = META_API_VERSION;

    // 1. Inspect Token Permissions via /me/permissions
    let permissionsResult = {
      ads_management: false,
      pages_manage_ads: false,
      whatsapp_business_management: false,
      whatsapp_business_messaging: false,
      whatsapp_business_manage_events: false,
      allGranted: false,
      isDedicatedToken: Boolean(metaAdsAccessToken || credential?.metaAdsAccessToken),
      error: null as string | null,
    };

    try {
      const permRes = await metaAdsFetch<{ data?: Array<{ permission: string; status: string }>; error?: { message?: string } }>({
        url: `https://graph.facebook.com/${version}/me/permissions`,
        method: "GET",
        accessToken: token,
        description: "Verify Meta Ads Token Permissions",
      });

      if (permRes.ok && permRes.data) {
        const permData = permRes.data;
        const grantedSet = new Set(
          (permData.data || [])
            .filter((p: { permission: string; status: string }) => p.status === "granted")
            .map((p: { permission: string }) => p.permission)
        );

        permissionsResult.ads_management = grantedSet.has("ads_management");
        permissionsResult.pages_manage_ads = grantedSet.has("pages_manage_ads");
        permissionsResult.whatsapp_business_management = grantedSet.has("whatsapp_business_management");
        permissionsResult.whatsapp_business_messaging = grantedSet.has("whatsapp_business_messaging");
        permissionsResult.whatsapp_business_manage_events = grantedSet.has("whatsapp_business_manage_events");

        permissionsResult.allGranted =
          permissionsResult.ads_management &&
          permissionsResult.pages_manage_ads;
      } else {
        const permErr = permRes.data || (permRes.error as { message?: string } | undefined);
        const errObj = permErr as { error?: { message?: string }; message?: string } | undefined;
        permissionsResult.error = errObj?.error?.message || errObj?.message || `Meta returned HTTP ${permRes.status}`;
      }
    } catch (err) {
      console.warn("[Ads Verify]: Could not inspect permissions:", err);
      permissionsResult.error = err instanceof Error ? err.message : "Network error inspecting token";
    }

    // 2. Inspect Facebook Page Linkage
    let pageResult = {
      checked: false,
      valid: false,
      name: "",
      whatsappLinked: false,
      error: null as string | null,
    };

    if (facebookPageId) {
      pageResult.checked = true;
      try {
        let pageRes = await metaAdsFetch<{
          id?: string;
          name?: string;
          has_whatsapp_number?: boolean;
          has_whatsapp_business_number?: boolean;
          error?: { message?: string; code?: number };
        }>({
          url: `https://graph.facebook.com/${version}/${facebookPageId}?fields=id,name,has_whatsapp_number,has_whatsapp_business_number`,
          method: "GET",
          accessToken: token,
          description: `Verify Facebook Page (${facebookPageId})`,
        });
        let pageData = pageRes.data || {};

        // Fallback to id,name if any field is rejected by token permission or API version
        if (!pageRes.ok && pageData.error?.code === 100) {
          pageRes = await metaAdsFetch({
            url: `https://graph.facebook.com/${version}/${facebookPageId}?fields=id,name`,
            method: "GET",
            accessToken: token,
            description: `Verify Facebook Page Fallback (${facebookPageId})`,
          });
          pageData = pageRes.data || {};
        }

        if (pageRes.ok && pageData.id) {
          pageResult.valid = true;
          pageResult.name = pageData.name || "";
          pageResult.whatsappLinked = Boolean(
            pageData.has_whatsapp_number || pageData.has_whatsapp_business_number
          );
        } else {
          pageResult.error = pageData.error?.message || "Invalid Page ID or unauthorized";
        }
      } catch (err: unknown) {
        pageResult.error = err instanceof Error ? err.message : "Failed to query Facebook Page";
      }
    }

    // 3. Inspect Ad Account Status
    let adAccountResult = {
      checked: false,
      valid: false,
      name: "",
      currency: "",
      accountStatus: 0,
      error: null as string | null,
    };

    if (adAccountId) {
      adAccountResult.checked = true;
      const formattedAdAccountId = adAccountId.startsWith("act_")
        ? adAccountId
        : `act_${adAccountId}`;

      try {
        const adAccRes = await metaAdsFetch<{
          id?: string;
          name?: string;
          account_status?: number;
          currency?: string;
          timezone_name?: string;
          error?: { message?: string };
        }>({
          url: `https://graph.facebook.com/${version}/${formattedAdAccountId}?fields=id,name,account_status,currency,timezone_name`,
          method: "GET",
          accessToken: token,
          description: `Verify Ad Account (${formattedAdAccountId})`,
        });
        const adAccData = adAccRes.data || {};
        if (adAccRes.ok && adAccData.id) {
          adAccountResult.valid = true;
          adAccountResult.name = adAccData.name || "";
          adAccountResult.currency = adAccData.currency || "USD";
          adAccountResult.accountStatus = adAccData.account_status ?? 1;
        } else {
          adAccountResult.error = adAccData.error?.message || "Invalid Ad Account ID or unauthorized";
        }
      } catch (err: unknown) {
        adAccountResult.error = err instanceof Error ? err.message : "Failed to query Ad Account";
      }
    }

    // 4. Inspect Meta Dataset (Pixel) Status
    let datasetResult = {
      checked: false,
      valid: false,
      error: null as string | null,
    };

    if (metaDatasetId) {
      datasetResult.checked = true;
      try {
        const datasetRes = await metaAdsFetch<{
          id?: string;
          name?: string;
          error?: { message?: string };
        }>({
          url: `https://graph.facebook.com/${version}/${metaDatasetId}?fields=id,name`,
          method: "GET",
          accessToken: token,
          description: `Verify Meta Dataset (${metaDatasetId})`,
        });
        const datasetData = datasetRes.data || {};
        if (datasetRes.ok && datasetData.id) {
          datasetResult.valid = true;
        } else {
          datasetResult.error = datasetData.error?.message || "Invalid Dataset ID or unauthorized";
        }
      } catch (err: unknown) {
        datasetResult.error = err instanceof Error ? err.message : "Failed to query Meta Dataset";
      }
    }

    return NextResponse.json({
      success: true,
      saved: shouldSave,
      permissions: permissionsResult,
      page: pageResult,
      adAccount: adAccountResult,
      dataset: datasetResult,
    });
  } catch (error: unknown) {
    console.error("[Ads Verify Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
