"use client";

import React, { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import {
  Megaphone,
  DollarSign,
  MessageCircle,
  TrendingUp,
  Activity,
  Plus,
  Search,
  Settings,
  AlertCircle,
  CheckCircle2,
} from "./icons";
import { type MetaAd } from "@/lib/db/schema/meta-ads";
import { AdsTable } from "./AdsTable";
import { AdCreationWizard } from "./AdCreationWizard";
import AdsOnboardingView from "./AdsOnboardingView";
import SelectAdAccountAndPageModal from "./SelectAdAccountAndPageModal";
import AdsSettingsModal from "./AdsSettingsModal";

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
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "ACTIVE" | "PAUSED">("all");
  const [successToast, setSuccessToast] = useState<string | null>(null);
  const [errorToast, setErrorToast] = useState<string | null>(null);

  // Modals
  const [isSelectingAccount, setIsSelectingAccount] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // Check URL parameters for post-OAuth redirect indicators
  useEffect(() => {
    if (!searchParams) return;
    const statusParam = searchParams.get("status");
    const selectAccountParam = searchParams.get("select_account");
    const errorParam = searchParams.get("error");

    if (errorParam) {
      setErrorToast(decodeURIComponent(errorParam));
    } else if (statusParam === "connected" || selectAccountParam === "true") {
      setHasToken(true);
      setIsSelectingAccount(true);
      setSuccessToast("Meta Ads authorized successfully! Please select your Ad Account.");
    }
  }, [searchParams]);

  const isAdsConnected = Boolean(currentAdAccountId && hasToken);

  // Compute aggregate KPI stats
  const totalSpend = ads.reduce((acc, ad) => acc + (ad.cachedInsights?.spend || 0), 0);
  const activeAdsCount = ads.filter((ad) => ad.status === "ACTIVE").length;
  const totalConversations = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.conversationsStarted || 0),
    0
  );
  const totalImpressions = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.impressions || 0),
    0
  );
  const avgCostPerConv =
    totalConversations > 0 ? (totalSpend / totalConversations).toFixed(2) : "0.00";

  // Filter ads based on search and status
  const filteredAds = ads.filter((ad) => {
    const matchesSearch =
      ad.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ad.headline && ad.headline.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === "all" || ad.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleAdCreated = (newAd: MetaAd) => {
    setAds((prev) => [newAd, ...prev]);
    setIsCreating(false);
    setSuccessToast(`Ad "${newAd.name}" successfully created on Meta!`);
    setTimeout(() => setSuccessToast(null), 5000);
  };

  const handleAdUpdated = (updatedAd: MetaAd) => {
    setAds((prev) => prev.map((ad) => (ad.id === updatedAd.id ? updatedAd : ad)));
  };

  const handleAccountSaved = (newAccountId: string, newPageId?: string | null) => {
    setCurrentAdAccountId(newAccountId);
    if (newPageId) setCurrentFacebookPageId(newPageId);
    setHasToken(true);
    setSuccessToast(`Ad Account ${newAccountId} connected successfully!`);
    setTimeout(() => setSuccessToast(null), 5000);
  };

  const handleDisconnected = () => {
    setCurrentAdAccountId(null);
    setCurrentFacebookPageId(null);
    setHasToken(false);
    setSuccessToast("Meta Ads account disconnected.");
    setTimeout(() => setSuccessToast(null), 5000);
  };

  // If user has not connected an ad account, show the Onboarding View
  if (!isAdsConnected) {
    return (
      <div className="space-y-6">
        {/* Error or Success feedback */}
        {errorToast && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between shadow-xs">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorToast(null)}
              className="text-red-400 hover:text-red-600 font-bold ml-2 cursor-pointer"
            >
              ✕
            </button>
          </div>
        )}

        {successToast && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2.5 shadow-xs">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="font-semibold">{successToast}</span>
          </div>
        )}

        <AdsOnboardingView />

        <SelectAdAccountAndPageModal
          isOpen={isSelectingAccount}
          onClose={() => setIsSelectingAccount(false)}
          currentAdAccountId={currentAdAccountId}
          currentFacebookPageId={currentFacebookPageId}
          onSaved={handleAccountSaved}
        />
      </div>
    );
  }

  // If user is connected, render the active Dashboard
  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Top Action Card */}
      <div className="rounded-3xl bg-white border border-slate-200 shadow-xs p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-slate-900">
                  Meta Click to WhatsApp Ads
                </h2>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  {currentAdAccountId}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Manage Click to WhatsApp ad campaigns with automated 72-hour zero-fee messaging.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-all shadow-2xs cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-400" />
              <span>Ads Settings</span>
            </button>

            {!isCreating && (
              <button
                type="button"
                onClick={() => setIsCreating(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 cursor-pointer transition-all active:scale-[0.98]"
              >
                <Plus className="w-4 h-4" /> Create Ad Campaign
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Success Toast */}
      {successToast && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2.5 shadow-xs animate-in fade-in duration-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span className="font-semibold">{successToast}</span>
        </div>
      )}

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Active Ads */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block">
              Active Campaigns
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-slate-900">
                {activeAdsCount}
              </span>
              <span className="text-[11px] text-slate-400">/ {ads.length} total</span>
            </div>
          </div>
        </div>

        {/* Card 2: Total WhatsApp Conversations */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block">
              Conversations Started
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-slate-900">
                {totalConversations.toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md font-bold border border-emerald-200/60">
                100% Attributed
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Total Ad Spend */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
            <DollarSign className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block">
              Total Spend
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-slate-900">
                ${totalSpend.toFixed(2)}
              </span>
              <span className="text-[11px] text-slate-400">USD</span>
            </div>
          </div>
        </div>

        {/* Card 4: Avg Cost per Conversation */}
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-2xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 border border-sky-100">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block">
              Avg Cost / Conv
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-slate-900">
                ${avgCostPerConv}
              </span>
              <span className="text-[11px] text-slate-400">/ lead</span>
            </div>
          </div>
        </div>
      </div>

      {/* View Switcher: Wizard vs Table */}
      {isCreating ? (
        <AdCreationWizard
          businessName={businessName}
          businessPhone={businessPhone}
          isWhatsAppConnected={isWhatsAppConnected}
          onSuccess={handleAdCreated}
          onCancel={() => setIsCreating(false)}
        />
      ) : (
        <div className="space-y-4">
          {/* Table Action Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ads by name..."
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 placeholder:text-slate-400 outline-hidden shadow-2xs focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
              />
            </div>

            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-stretch sm:self-auto border border-slate-200/60">
              {(["all", "ACTIVE", "PAUSED"] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setStatusFilter(filter)}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-all ${
                    statusFilter === filter
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {filter}
                </button>
              ))}
            </div>
          </div>

          <AdsTable
            ads={filteredAds}
            adAccountId={currentAdAccountId}
            onAdUpdated={handleAdUpdated}
            onCreateNew={() => setIsCreating(true)}
          />
        </div>
      )}

      {/* Ads Settings Modal */}
      <AdsSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        adAccountId={currentAdAccountId}
        facebookPageId={currentFacebookPageId}
        onSwitchAccount={() => setIsSelectingAccount(true)}
        onDisconnected={handleDisconnected}
      />

      {/* Account Selection Modal */}
      <SelectAdAccountAndPageModal
        isOpen={isSelectingAccount}
        onClose={() => setIsSelectingAccount(false)}
        currentAdAccountId={currentAdAccountId}
        currentFacebookPageId={currentFacebookPageId}
        onSaved={handleAccountSaved}
      />
    </div>
  );
}
