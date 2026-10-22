"use client";

import React, { useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  CheckCircle2,
} from "./icons";
import { type MetaAd } from "@/lib/db/schema/meta-ads";
import { AdsTable } from "./AdsTable";
import { AdCreationWizard } from "./AdCreationWizard";
import AdsOnboardingView from "./AdsOnboardingView";
import SelectAdAccountAndPageModal from "./SelectAdAccountAndPageModal";
import AdsSettingsModal from "./AdsSettingsModal";
import { AdsNavTabs, type AdsTabId } from "./AdsNavTabs";
import {
  AdsOverviewView,
  AdSetsView,
  IndividualAdsView,
  CreativesView,
  AudiencesView,
  InsightsView,
  BillingView,
  AdsSettingsView,
} from "./AdsViews";
import { resolvePrimaryCurrency } from "@/lib/meta/ads-currency";

const VALID_TABS: AdsTabId[] = [
  "overview",
  "campaigns",
  "ad-sets",
  "ads",
  "creatives",
  "audiences",
  "insights",
  "billing",
  "settings",
];

interface AdsDashboardClientProps {
  initialAds: MetaAd[];
  adAccountId?: string | null;
  facebookPageId?: string | null;
  hasAdsToken?: boolean;
  isWhatsAppConnected?: boolean;
  businessName?: string;
  businessPhone?: string;
}

export function AdsDashboardClient({
  initialAds,
  adAccountId,
  facebookPageId,
  hasAdsToken = false,
  isWhatsAppConnected = false,
  businessName = "Your Business",
  businessPhone,
}: AdsDashboardClientProps) {
  const searchParams = useSearchParams();
  const rawTab = searchParams?.get("tab") as AdsTabId | null;
  const initialActiveTab: AdsTabId =
    rawTab && VALID_TABS.includes(rawTab) ? rawTab : "overview";

  const [activeTab, setActiveTab] = useState<AdsTabId>(initialActiveTab);
  const [ads, setAds] = useState<MetaAd[]>(initialAds);
  const [currentAdAccountId, setCurrentAdAccountId] = useState<string | null>(
    adAccountId || null
  );
  const [currentFacebookPageId, setCurrentFacebookPageId] = useState<string | null>(
    facebookPageId || null
  );
  const [hasToken, setHasToken] = useState<boolean>(
    Boolean(hasAdsToken || adAccountId)
  );

  const [isCreating, setIsCreating] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  // Modals
  const [isSelectingAccount, setIsSelectingAccount] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Guard for one-time auto-sync and one-time OAuth param handling
  const hasAutoSyncedRef = useRef(false);
  const hasHandledOAuthParamsRef = useRef(false);

  // Synchronize activeTab when query param changes
  useEffect(() => {
    if (rawTab && VALID_TABS.includes(rawTab)) {
      setActiveTab(rawTab);
    }
  }, [rawTab]);

  const handleSelectTab = (tabId: AdsTabId) => {
    setActiveTab(tabId);
    // Explicitly close any open pop-up modals when switching tabs
    setIsSelectingAccount(false);
    setIsSettingsOpen(false);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tabId);
      // Clean up any transient query parameters so switching tabs never re-triggers popups
      url.searchParams.delete("select_account");
      url.searchParams.delete("status");
      url.searchParams.delete("error");
      window.history.pushState({}, "", url.toString());
    }
  };

  // Check URL parameters for post-OAuth redirect indicators (strictly run at most once)
  useEffect(() => {
    if (!searchParams) return;
    if (hasHandledOAuthParamsRef.current) return;

    const statusParam = searchParams.get("status");
    const selectAccountParam = searchParams.get("select_account");
    const errorParam = searchParams.get("error");

    if (errorParam) {
      hasHandledOAuthParamsRef.current = true;
      setErrorToast(decodeURIComponent(errorParam));
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("error");
        window.history.replaceState({}, "", url.toString());
      }
    } else if (statusParam === "connected" || selectAccountParam === "true") {
      hasHandledOAuthParamsRef.current = true;
      setHasToken(true);
      setIsSelectingAccount(true);
      setSuccessToast(
        "Meta Ads authorized successfully! Please select your Ad Account."
      );
      if (typeof window !== "undefined") {
        const url = new URL(window.location.href);
        url.searchParams.delete("status");
        url.searchParams.delete("select_account");
        window.history.replaceState({}, "", url.toString());
      }
    }
  }, [searchParams]);

  const isAdsConnected = Boolean(currentAdAccountId && hasToken);

  /**
   * Synchronize campaigns and live metrics directly from Meta Ads Manager
   */
  const handleSyncFromMeta = async (isAutoSync = false) => {
    if (isSyncing) return;
    setIsSyncing(true);
    setErrorToast(null);

    try {
      let res = await fetch("/api/whatsapp/ads/sync", {
        method: "POST",
      });

      // Defensive fallback if primary sync route returns 404
      if (res.status === 404) {
        res = await fetch("/api/ads/sync", {
          method: "POST",
        });
      }
      if (res.status === 404) {
        res = await fetch("/api/whatsapp/ads?sync=true", {
          method: "GET",
        });
      }

      const contentType = res.headers.get("content-type") || "";
      let data: any = null;
      if (contentType.includes("application/json")) {
        try {
          data = await res.json();
        } catch {
          data = null;
        }
      }

      if (!res.ok || !data?.success) {
        const errorMsg =
          data?.error ||
          (res.status === 401
            ? "Your session has expired. Please log in again."
            : res.status === 403
            ? "Forbidden: Business access required."
            : `Failed to synchronize ads from Meta (${res.status}).`);
        throw new Error(errorMsg);
      }

      // Update state with newly ingested / reconciled ad records
      if (Array.isArray(data.ads)) {
        setAds(data.ads);
      }

      const freshAds = data.ads || [];
      const freshCampaignsCount = new Set(
        freshAds.map((a: MetaAd) => a.metaCampaignId || a.id)
      ).size;

      // Provide appropriate feedback
      if (isAutoSync) {
        if (
          (data.syncedCount !== undefined && data.syncedCount > 0) ||
          (data.prunedCount !== undefined && data.prunedCount > 0) ||
          freshCampaignsCount > 0
        ) {
          setSuccessToast(
            `Synchronized ${freshCampaignsCount} campaign${
              freshCampaignsCount === 1 ? "" : "s"
            } from Meta Ads Manager.`
          );
          setTimeout(() => setSuccessToast(null), 5000);
        }
      } else {
        if (
          (data.syncedCount !== undefined && data.syncedCount > 0) ||
          (data.prunedCount !== undefined && data.prunedCount > 0)
        ) {
          setSuccessToast(
            `Successfully synced ${freshCampaignsCount} campaign${
              freshCampaignsCount === 1 ? "" : "s"
            } from Meta Ads Manager.`
          );
        } else if (
          (data.totalFound !== undefined && data.totalFound > 0) ||
          freshCampaignsCount > 0
        ) {
          setSuccessToast(
            "All campaigns are up to date with Meta Ads Manager."
          );
        } else {
          setSuccessToast(
            "Sync complete: No active campaigns found in your Meta Ad Account."
          );
        }
        setTimeout(() => setSuccessToast(null), 5000);
      }
    } catch (err: unknown) {
      const errMsg =
        err instanceof Error
          ? err.message
          : "Failed to synchronize ads from Meta.";
      console.error("[AdsDashboardClient Sync Error]:", err);
      if (!isAutoSync) {
        setErrorToast(errMsg);
      }
    } finally {
      setIsSyncing(false);
    }
  };

  /**
   * Auto-sync on initial load if user has connected account but local ad state is empty
   */
  useEffect(() => {
    if (
      isAdsConnected &&
      ads.length === 0 &&
      !hasAutoSyncedRef.current &&
      !isSyncing
    ) {
      hasAutoSyncedRef.current = true;
      handleSyncFromMeta(true);
    }
  }, [isAdsConnected, ads.length]);

  const handleAdCreated = (newAd: MetaAd) => {
    setAds((prev) => [newAd, ...prev]);
    setIsCreating(false);
    setActiveTab("campaigns");
    setSuccessToast(`Ad "${newAd.name}" successfully created on Meta!`);
    setTimeout(() => setSuccessToast(null), 5000);
  };

  const handleAdUpdated = (updatedAd: MetaAd) => {
    setAds((prev) =>
      prev.map((ad) => {
        if (ad.id === updatedAd.id) return updatedAd;
        if (
          updatedAd.metaCampaignId &&
          ad.metaCampaignId === updatedAd.metaCampaignId
        ) {
          return {
            ...ad,
            status: updatedAd.status,
            name: updatedAd.name,
            dailyBudget: updatedAd.dailyBudget,
          };
        }
        return ad;
      })
    );
  };

  const handleAdDeleted = (deletedId: string, campaignId?: string) => {
    setAds((prev) =>
      prev.filter((ad) => {
        if (ad.id === deletedId) return false;
        if (campaignId && ad.metaCampaignId === campaignId) return false;
        return true;
      })
    );
    setSuccessToast("Ad deleted successfully from Meta Ads Manager.");
    setTimeout(() => setSuccessToast(null), 5000);
  };


  const handleAccountSaved = (
    newAccountId: string,
    newPageId?: string | null
  ) => {
    setCurrentAdAccountId(newAccountId);
    if (newPageId) setCurrentFacebookPageId(newPageId);
    setHasToken(true);
    setIsSelectingAccount(false);
    setSuccessToast(`Ad Account ${newAccountId} connected successfully!`);
    setTimeout(() => setSuccessToast(null), 5000);
    // Trigger sync for the newly connected account
    hasAutoSyncedRef.current = false;
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.delete("status");
      url.searchParams.delete("select_account");
      window.history.replaceState({}, "", url.toString());
    }
  };

  const handleDisconnected = () => {
    setCurrentAdAccountId(null);
    setCurrentFacebookPageId(null);
    setHasToken(false);
    setAds([]);
    setSuccessToast("Meta Ads account disconnected.");
    setTimeout(() => setSuccessToast(null), 5000);
  };

  const handleCreateAdTrigger = () => {
    setActiveTab("campaigns");
    setIsCreating(true);
  };

  const uniqueCampaignsCount = new Set(
    ads.map((a) => a.metaCampaignId || a.id)
  ).size;
  const uniqueAdSetsCount = new Set(
    ads.map((a) => a.metaAdSetId || a.id)
  ).size;
  const totalAdsCount = ads.length;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Navigation Tabs Header for Ads */}
      <AdsNavTabs
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        campaignsCount={uniqueCampaignsCount}
        adSetsCount={uniqueAdSetsCount}
        adsCount={totalAdsCount}
        creativesCount={ads.filter((a) => a.mediaUrl || a.headline).length}
      />

      {/* Error Toast */}
      {errorToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-red-600 text-white shadow-xl text-xs font-semibold animate-in slide-in-from-bottom-2 duration-200">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-white shrink-0" />
            <span>{errorToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorToast(null)}
            className="text-white/80 hover:text-white font-bold ml-2 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* Success Toast */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#008069] text-white shadow-xl text-xs font-semibold animate-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-white" />
          <span>{successToast}</span>
        </div>
      )}

      {/* Disconnected Onboarding View (if user has not connected an ad account yet) */}
      {!isAdsConnected ? (
        activeTab === "settings" ? (
          <AdsSettingsView
            adAccountId={currentAdAccountId}
            facebookPageId={currentFacebookPageId}
            isWhatsAppConnected={isWhatsAppConnected}
            onOpenSettingsModal={() => setIsSettingsOpen(true)}
            onSwitchAccount={() => setIsSelectingAccount(true)}
            onDisconnected={handleDisconnected}
          />
        ) : (
          <AdsOnboardingView />
        )
      ) : (
        /* Connected Dashboard Tab Views */
        <>
          {activeTab === "overview" && (
            <AdsOverviewView
              ads={ads}
              adAccountId={currentAdAccountId}
              facebookPageId={currentFacebookPageId}
              isSyncing={isSyncing}
              onSyncFromMeta={() => handleSyncFromMeta(false)}
              onOpenSettings={() => setIsSettingsOpen(true)}
              onCreateAd={handleCreateAdTrigger}
              onNavigateTab={handleSelectTab}
            />
          )}

          {activeTab === "campaigns" && (
            isCreating ? (
              <AdCreationWizard
                businessName={businessName}
                businessPhone={businessPhone}
                isWhatsAppConnected={isWhatsAppConnected}
                accountCurrency={resolvePrimaryCurrency(ads)}
                onSuccess={handleAdCreated}
                onCancel={() => setIsCreating(false)}
              />
            ) : (
              <AdsTable
                ads={ads}
                adAccountId={currentAdAccountId}
                onAdUpdated={handleAdUpdated}
                onAdDeleted={handleAdDeleted}
                onCreateNew={() => setIsCreating(true)}
                onSyncAll={() => handleSyncFromMeta(false)}
                isSyncingAll={isSyncing}
              />
            )
          )}

          {activeTab === "ad-sets" && (
            <AdSetsView
              ads={ads}
              businessPhone={businessPhone}
              onNavigateTab={handleSelectTab}
              onCreateAd={handleCreateAdTrigger}
            />
          )}

          {activeTab === "ads" && (
            <IndividualAdsView
              ads={ads}
              onCreateAd={handleCreateAdTrigger}
              onAdUpdated={handleAdUpdated}
              onAdDeleted={handleAdDeleted}
            />
          )}


          {activeTab === "creatives" && (
            <CreativesView
              ads={ads}
              onCreateAd={handleCreateAdTrigger}
            />
          )}

          {activeTab === "audiences" && (
            <AudiencesView ads={ads} />
          )}

          {activeTab === "insights" && (
            <InsightsView ads={ads} />
          )}

          {activeTab === "billing" && (
            <BillingView
              ads={ads}
              adAccountId={currentAdAccountId}
            />
          )}

          {activeTab === "settings" && (
            <AdsSettingsView
              adAccountId={currentAdAccountId}
              facebookPageId={currentFacebookPageId}
              isWhatsAppConnected={isWhatsAppConnected}
              onOpenSettingsModal={() => setIsSettingsOpen(true)}
              onSwitchAccount={() => setIsSelectingAccount(true)}
              onDisconnected={handleDisconnected}
            />
          )}
        </>
      )}

      {/* Ads Settings Modal */}
      <AdsSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        adAccountId={currentAdAccountId}
        facebookPageId={currentFacebookPageId}
        onSwitchAccount={() => {
          setIsSettingsOpen(false);
          setIsSelectingAccount(true);
        }}
        onDisconnected={handleDisconnected}
      />

      {/* Account Selection Modal */}
      <SelectAdAccountAndPageModal
        isOpen={isSelectingAccount}
        onClose={() => {
          setIsSelectingAccount(false);
          if (typeof window !== "undefined") {
            const url = new URL(window.location.href);
            url.searchParams.delete("status");
            url.searchParams.delete("select_account");
            window.history.replaceState({}, "", url.toString());
          }
        }}
        currentAdAccountId={currentAdAccountId}
        currentFacebookPageId={currentFacebookPageId}
        onSaved={handleAccountSaved}
      />
    </div>
  );
}
