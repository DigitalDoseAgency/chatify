"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type SessionUser } from "@/lib/auth";
import { type BusinessCredential } from "@/lib/db/schema";
import { type Agent } from "@/lib/db/schema/agents";
import WhatsAppProfileClient from "@/components/whatsapp/WhatsAppProfileClient";
import WhatsAppWebhookDiagnosticCard from "@/components/whatsapp/WhatsAppWebhookDiagnosticCard";
import MetaAdsConfigCard from "@/components/whatsapp/MetaAdsConfigCard";
import AgentsClient from "@/components/agents/AgentsClient";
import OptinManagementTab from "@/components/manage/OptinManagementTab";
import BusinessSettingsTab, {
  type DaySchedule,
  DEFAULT_DAYS,
} from "@/components/manage/BusinessSettingsTab";
import LiveChatSettingsTab from "@/components/manage/LiveChatSettingsTab";
import ManageNavTabs, { type ManageTabId } from "@/components/manage/ManageNavTabs";
import MarketingMessagesReadinessCard from "@/components/manage/MarketingMessagesReadinessCard";

export { type DaySchedule, DEFAULT_DAYS, type ManageTabId };

export interface ManageClientProps {
  user: SessionUser;
  credential?: BusinessCredential | null;
  initialAgents?: Agent[];
  initialProfile?: any;
  initialAccount?: any;
  isConnected?: boolean;
  isTokenExpired?: boolean;
  initialSyncedAt?: string | null;
  initialError?: string | null;
  fullUser?: any;
  userPlan?: any;
  initialBusinessSettings?: any;
  initialLiveChatSettings?: any;
}

export default function ManageClient({
  user,
  credential,
  initialAgents = [],
  initialProfile,
  initialAccount,
  isConnected = false,
  isTokenExpired = false,
  initialSyncedAt = null,
  initialError = null,
  fullUser = null,
  userPlan = null,
  initialBusinessSettings = null,
  initialLiveChatSettings = null,
}: ManageClientProps) {
  const searchParams = useSearchParams();
  const rawTab = searchParams?.get("tab") as string | null;
  let normalizedTab = rawTab;
  if (rawTab === "waba-profile") normalizedTab = "profile";
  if (rawTab === "live-chat-settings") normalizedTab = "business-settings";
  if (rawTab === "analytics" || rawTab === "operational-health") normalizedTab = "business-settings";
  const tabParam = normalizedTab as ManageTabId | null;

  const validTabs: ManageTabId[] = [
    "business-settings",
    "live-chat-settings",
    "optin-management",
    "agents",
    "billing-usage",
    "profile",
    "developer-webhooks",
  ];
  const [activeTab, setActiveTab] = useState<ManageTabId>(
    tabParam && validTabs.includes(tabParam)
      ? (tabParam === "live-chat-settings" ? "business-settings" : tabParam)
      : "business-settings"
  );
  // Sync activeTab when query param changes
  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setActiveTab(tabParam === "live-chat-settings" ? "business-settings" : tabParam);
    }
  }, [tabParam]);

  const handleSelectTab = (tabId: ManageTabId) => {
    setActiveTab(tabId);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", tabId);
      window.history.replaceState({}, "", url.toString());
    }
  };

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50/50">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-lg bg-[#008069] text-white shadow-xl text-xs font-semibold animate-in slide-in-from-bottom-2 duration-200">
          <svg className="w-4 h-4 text-emerald-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* TOP HORIZONTAL TABS BAR */}
      <div className="bg-white border-b border-slate-200/90 px-4 sm:px-6 lg:px-8 py-3 shrink-0">
        <div className="max-w-6xl mx-auto">
          <ManageNavTabs
            activeTab={activeTab}
            onSelectTab={handleSelectTab}
            agentsCount={initialAgents.length}
          />
        </div>
      </div>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
        {/* TAB 1: BUSINESS SETTINGS */}
        {(activeTab === "business-settings" || activeTab === "live-chat-settings") && (
          <BusinessSettingsTab
            user={user}
            credential={credential}
            isConnected={isConnected}
            showToast={showToast}
            initialSettings={initialBusinessSettings || initialLiveChatSettings}
          />
        )}

        {/* TAB: OPT-IN MANAGEMENT */}
        {activeTab === "optin-management" && (
          <OptinManagementTab
            user={user}
            credential={credential}
            isConnected={isConnected}
            showToast={showToast}
          />
        )}

        {/* TAB 2: PROFILE */}
        {activeTab === "profile" && (
          <div className="space-y-6 max-w-5xl">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
                Profile & WhatsApp Business Account
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                View, update, and synchronize your official WhatsApp Business profile and phone details
              </p>
            </div>
            <WhatsAppProfileClient
              initialProfile={initialProfile}
              initialAccount={initialAccount}
              isConnected={isConnected}
              isTokenExpired={isTokenExpired}
              initialSyncedAt={initialSyncedAt}
              initialError={initialError}
              user={user}
              fullUser={fullUser}
              userPlan={userPlan}
              credential={credential}
            />
          </div>
        )}

        {/* TAB 3: DEVELOPER & WEBHOOKS */}
        {activeTab === "developer-webhooks" && (
          <div className="space-y-6 max-w-5xl">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
                Developer Webhooks & Meta Ads
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Inspect live webhook health, event listeners, and Meta Ads conversion tracking credentials
              </p>
            </div>
            <WhatsAppWebhookDiagnosticCard isConnected={isConnected} />
            <MetaAdsConfigCard
              initialAdAccountId={credential?.adAccountId}
              initialFacebookPageId={credential?.facebookPageId}
              initialMetaDatasetId={credential?.metaDatasetId}
              initialMetaAdsAccessToken={credential?.metaAdsAccessToken}
              isConnected={isConnected}
            />
          </div>
        )}

        {/* TAB: AGENTS */}
        {activeTab === "agents" && (
          <div className="space-y-6 max-w-6xl">
            <AgentsClient initialAgents={initialAgents} />
          </div>
        )}

        {/* TAB: BILLING & USAGE */}
        {activeTab === "billing-usage" && (
          <div className="space-y-6 max-w-5xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
                  Billing & Quota Usage
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Review WhatsApp messaging tier limits, daily dispatch capacity, and active subscription plan
                </p>
              </div>
              <Link
                href="/plans"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#008069] hover:bg-[#006a57] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <span>Manage Plans</span>
                <span>→</span>
              </Link>
            </div>

            {/* 3-Card Summary Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* Card 1: Meta 24-Hour Tier */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Messaging Tier
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                    Active
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">
                    {credential?.messageLimitByMeta || initialAccount?.messagingLimitTier || "TIER_250"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    {credential?.messageLimitByMeta === "TIER_1K"
                      ? "1,000 unique customer conversations per 24 hours"
                      : credential?.messageLimitByMeta === "TIER_10K"
                      ? "10,000 unique customer conversations per 24 hours"
                      : credential?.messageLimitByMeta === "TIER_100K"
                      ? "100,000 unique customer conversations per 24 hours"
                      : credential?.messageLimitByMeta === "TIER_UNLIMITED"
                      ? "Unlimited customer conversations per 24 hours"
                      : "250 unique customer conversations per 24 hours"}
                  </p>
                </div>
              </div>

              {/* Card 2: Current Platform Plan */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Platform Plan
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                    Subscribed
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800">
                    {userPlan?.name || "Professional Plan"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Includes campaign dispatches, team agent routing, and WhatsApp storefront integration
                  </p>
                </div>
              </div>

              {/* Card 3: WhatsApp Phone Number */}
              <div className="rounded-xl bg-white border border-slate-200/90 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Sender Phone
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                    Connected
                  </span>
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-800 font-mono">
                    {initialAccount?.displayPhoneNumber || fullUser?.phoneNumber || "Phone Connected"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed truncate">
                    WABA ID: {credential?.wabaId || initialAccount?.wabaId || "Configured"}
                  </p>
                </div>
              </div>
            </div>

            {/* Explanatory Policy Card */}
            <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-2">
              <h4 className="text-sm font-semibold text-slate-800">
                About WhatsApp Business Tier Upgrades
              </h4>
              <p className="text-xs text-slate-500 leading-relaxed">
                Meta automatically upgrades your account tier limit (from 250 to 1K, 10K, and 100K) as you consistently dispatch messages with a High quality rating over a rolling 7-day period. Keep your opt-out compliance enabled to ensure top delivery rates and prevent template pauses.
              </p>
            </div>

            {/* Marketing Messages API Readiness & Meta Sunset 2027 Migration Card */}
            <MarketingMessagesReadinessCard
              wabaId={credential?.wabaId || initialAccount?.wabaId}
              phoneNumberId={credential?.phoneNumberId || initialAccount?.phoneNumberId}
            />
          </div>
        )}
        </div>
      </main>


      {/* Floating WhatsApp Action Button (matching screenshot) */}
      <button
        type="button"
        onClick={() => {
          showToast("WhatsApp support assistant online");
        }}
        className="fixed bottom-6 right-6 z-40 h-12 w-12 rounded-full bg-[#25D366] hover:bg-[#20bd5a] text-white flex items-center justify-center shadow-lg shadow-[#25D366]/30 transition-transform hover:scale-105 active:scale-95 cursor-pointer"
        title="WhatsApp Assistant"
      >
        <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
          <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
        </svg>
      </button>
    </div>
  );
}
