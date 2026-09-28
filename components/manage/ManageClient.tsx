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

export { type DaySchedule, DEFAULT_DAYS };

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

type ManageTabId =
  | "business-settings"
  | "live-chat-settings"
  | "optin-management"
  | "agents"
  | "analytics"
  | "billing-usage"
  | "profile"
  | "developer-webhooks";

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
  const tabParam = normalizedTab as ManageTabId | null;

  const validTabs: ManageTabId[] = [
    "business-settings",
    "live-chat-settings",
    "optin-management",
    "agents",
    "analytics",
    "billing-usage",
    "profile",
    "developer-webhooks",
  ];
  const [activeTab, setActiveTab] = useState<ManageTabId>(
    tabParam && validTabs.includes(tabParam)
      ? (tabParam === "live-chat-settings" ? "business-settings" : tabParam)
      : "business-settings"
  );
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Sync activeTab when query param changes
  useEffect(() => {
    if (tabParam && validTabs.includes(tabParam)) {
      setActiveTab(tabParam === "live-chat-settings" ? "business-settings" : tabParam);
    }
  }, [tabParam]);

  const handleSelectTab = (tabId: ManageTabId) => {
    setActiveTab(tabId);
    setIsMobileMenuOpen(false);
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

  // Nav Items definition for inner sidebar
  const navItems: Array<{
    id: ManageTabId;
    label: string;
    icon: React.ReactNode;
    badge?: string;
  }> = [
    {
      id: "business-settings",
      label: "Business Settings",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
          <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z" />
          <path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2" />
          <path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
          <path d="M10 6h4" />
          <path d="M10 10h4" />
          <path d="M10 14h4" />
          <path d="M10 18h4" />
        </svg>
      ),
    },
    {
      id: "optin-management",
      label: "Opt-in Management",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      ),
    },
    {
      id: "agents",
      label: "Agents",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 shrink-0"
        >
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <line x1="19" y1="8" x2="19" y2="14" />
          <line x1="22" y1="11" x2="16" y2="11" />
        </svg>
      ),
    },
    {
      id: "analytics",
      label: "Analytics",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
          <path d="m22 7-8.5 8.5-5-5L2 17" />
          <path d="M16 7h6v6" />
        </svg>
      ),
    },
    {
      id: "billing-usage",
      label: "Billing & Usage",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
          <rect width="20" height="14" x="2" y="5" rx="2" />
          <line x1="2" y1="10" x2="22" y2="10" />
        </svg>
      ),
    },
    {
      id: "profile",
      label: "Profile",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 shrink-0"
        >
          <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      ),
    },
    {
      id: "developer-webhooks",
      label: "Developer & Webhooks",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
          <polyline points="16 18 22 12 16 6" />
          <polyline points="8 6 2 12 8 18" />
        </svg>
      ),
    },
  ];

  return (
    <div className="flex-1 flex h-full overflow-hidden bg-slate-50/50">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#075e54] text-white shadow-xl text-xs font-semibold animate-in slide-in-from-bottom-2 duration-200">
          <svg className="w-4 h-4 text-emerald-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Mobile Drawer Trigger Bar */}
      <div className="lg:hidden flex items-center justify-between p-3 bg-white border-b border-slate-200 w-full shrink-0">
        <button
          type="button"
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white"
        >
          <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
          <span>Manage Menu</span>
        </button>
        <span className="text-xs font-bold text-slate-800 capitalize">
          {navItems.find((n) => n.id === activeTab)?.label}
        </span>
      </div>

      {/* SECONDARY INNER SIDEBAR (AiSensy style) */}
      <aside
        className={`w-64 border-r border-slate-200/90 bg-white flex flex-col shrink-0 transition-transform duration-200 lg:static lg:translate-x-0 ${
          isMobileMenuOpen
            ? "fixed inset-y-0 left-0 z-40 translate-x-0 shadow-2xl"
            : "hidden lg:flex"
        }`}
      >
        {/* Inner Sidebar Top Header */}
        <div className="h-14 px-5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <h2 className="text-base font-bold text-slate-900 tracking-tight">
            Manage
          </h2>
          {isMobileMenuOpen && (
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            >
              ✕
            </button>
          )}
        </div>

        {/* Inner Nav Items List */}
        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer group ${
                  isActive
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200/80 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent"
                }`}
              >
                <span
                  className={
                    isActive
                      ? "text-emerald-700"
                      : "text-slate-400 group-hover:text-slate-600"
                  }
                >
                  {item.icon}
                </span>
                <span className="truncate flex-1">{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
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
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Profile & WhatsApp Business Account
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                View, update, and synchronize your official Meta WhatsApp Business profile and phone details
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
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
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

        {/* TAB 8: BILLING & USAGE */}
        {activeTab === "billing-usage" && (
          <div className="space-y-6 max-w-5xl">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Billing & Quota Usage
                </h1>
                <p className="text-xs text-slate-500 mt-1">
                  Review Meta messaging tier limits, daily dispatch consumption, and subscription status
                </p>
              </div>
              <Link
                href="/plans"
                className="px-4 py-2 rounded-xl bg-[#075e54] hover:bg-[#064e46] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Manage Plans
              </Link>
            </div>
          </div>
        )}

        {/* OTHER TABS FALLBACK */}
        {activeTab === "analytics" && (
          <div className="space-y-6 max-w-5xl">
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight capitalize">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Configure workspace preferences and operational rules
              </p>
            </div>
            <div className="p-8 rounded-2xl bg-white border border-slate-200/90 shadow-xs text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700">Configuration Active</p>
              <p className="text-xs text-slate-500">
                Settings for {navItems.find((n) => n.id === activeTab)?.label} are active and synchronized with your workspace.
              </p>
            </div>
          </div>
        )}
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
