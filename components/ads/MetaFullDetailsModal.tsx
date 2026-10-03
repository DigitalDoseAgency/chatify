"use client";

import React, { useState } from "react";
import {
  X,
  Copy,
  Check,
  ExternalLink,
  MessageCircle,
  Eye,
  ImageIcon,
  TrendingUp,
  Target,
  Layers,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Calendar,
  Globe,
  Phone,
  Code,
  FileText,
  MousePointerClick,
  Sliders,
  DollarSign,
  Video,
  Info,
} from "./icons";
import { type MetaAd } from "@/lib/db/schema/meta-ads";
import {
  formatCurrencyAmount,
  formatBudgetFromCents,
  getCurrencySymbol,
} from "@/lib/meta/ads-currency";
import {
  isClickToWhatsAppAd,
  getObjectiveLabel,
} from "@/lib/meta/ads-classification";

export interface MetaFullDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  ad: MetaAd | null;
  initialTab?: "overview" | "campaign" | "adset" | "creative" | "insights" | "raw";
}

type TabType = "overview" | "campaign" | "adset" | "creative" | "insights" | "raw";

export function MetaFullDetailsModal({
  isOpen,
  onClose,
  ad,
  initialTab = "overview",
}: MetaFullDetailsModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Sync tab if initialTab changes when opening
  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  if (!isOpen || !ad) return null;

  const insights = ad.cachedInsights || {};
  const targeting = insights.targeting || {};
  const isWhatsApp = isClickToWhatsAppAd(ad);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const getAdsManagerDeepLink = (campaignId?: string) => {
    if (!campaignId) return "https://adsmanager.facebook.com/adsmanager/manage/campaigns";
    return `https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${campaignId}&selected_campaign_ids=${campaignId}`;
  };

  const welcomeOptions: Array<{ title?: string }> =
    Array.isArray((ad.welcomeMessageData as any)?.text_format?.options)
      ? (ad.welcomeMessageData as any).text_format.options
      : Array.isArray((ad.welcomeMessageData as any)?.options)
      ? (ad.welcomeMessageData as any).options
      : [];

  const rawJsonData = insights.rawAdSnapshot || {
    id: ad.metaAdId,
    name: ad.name,
    status: ad.status,
    objective: ad.objective,
    daily_budget: ad.dailyBudget,
    currency: ad.currency,
    headline: ad.headline,
    primary_text: ad.primaryText,
    media_url: ad.mediaUrl,
    media_type: ad.mediaType,
    welcome_message_type: ad.welcomeMessageType,
    welcome_message_data: ad.welcomeMessageData,
    campaign: {
      id: ad.metaCampaignId,
      name: insights.campaignName || ad.name,
      objective: ad.objective,
      buying_type: insights.buyingType || "AUCTION",
      start_time: insights.startTime,
      stop_time: insights.endTime,
      budget_remaining: insights.budgetRemaining,
      lifetime_budget: insights.lifetimeBudget,
      special_ad_categories: insights.specialAdCategories || ["NONE"],
    },
    adset: {
      id: ad.metaAdSetId,
      name: insights.adSetName || `${ad.name} - Ad Set`,
      destination_type: insights.destinationType || (isWhatsApp ? "WHATSAPP" : "WEBSITE"),
      optimization_goal: insights.optimizationGoal || "CONVERSATIONS",
      bid_strategy: insights.bidStrategy || "LOWEST_COST_WITHOUT_CAP",
      billing_event: insights.billingEvent || "IMPRESSIONS",
      targeting: insights.targeting,
      promoted_object: insights.promotedObject,
    },
    creative: {
      id: ad.metaCreativeId,
      name: insights.creativeName || ad.headline || ad.name,
      title: ad.headline,
      body: ad.primaryText,
      call_to_action_type: insights.ctaType || (isWhatsApp ? "WHATSAPP_MESSAGE" : undefined),
      image_url: ad.mediaUrl,
      page_welcome_message: ad.welcomeMessageData,
    },
    insights: {
      spend: insights.spend,
      impressions: insights.impressions,
      reach: insights.reach,
      frequency: insights.frequency,
      clicks: insights.clicks,
      inline_link_clicks: insights.inlineLinkClicks,
      cpc: insights.cpc,
      cpm: insights.cpm,
      ctr: insights.ctr,
      conversations_started: insights.conversationsStarted,
      cost_per_conversation: insights.costPerConversation,
      quality_ranking: insights.qualityRanking,
      engagement_rate_ranking: insights.engagementRateRanking,
      conversion_rate_ranking: insights.conversionRateRanking,
    },
    issues_info: insights.issuesInfo,
    ad_review_feedback: insights.adReviewFeedback,
    created_at: ad.createdAt,
    updated_at: ad.updatedAt,
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-slate-900/40 backdrop-blur-xs transition-opacity"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in-0 zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 bg-white shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    ad.status === "ACTIVE"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : ad.status === "PAUSED"
                      ? "bg-slate-100 text-slate-700 border border-slate-200"
                      : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {ad.status}
                </span>

                {isWhatsApp ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <MessageCircle className="w-3 h-3 text-emerald-600" />
                    Click-to-WhatsApp
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                    {getObjectiveLabel(ad.objective)}
                  </span>
                )}

                <span className="text-xs text-slate-400 font-mono">
                  {ad.currency} • {formatBudgetFromCents(ad.dailyBudget, ad.currency)}/day
                </span>
              </div>

              <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                {ad.name}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                {ad.headline || "Meta Marketing Graph API v26.0 Live Record"}
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2 shrink-0">
              {insights.previewShareableLink && (
                <a
                  href={insights.previewShareableLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-bold transition-all"
                  title="Live preview on Facebook/Instagram"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Feed Preview</span>
                  <ExternalLink className="w-3 h-3 ml-0.5" />
                </a>
              )}

              <a
                href={getAdsManagerDeepLink(ad.metaCampaignId)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all"
                title="Open directly in Meta Ads Manager"
              >
                <span className="hidden sm:inline">Ads Manager</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pt-4 mt-2 border-t border-slate-100 no-scrollbar text-xs font-semibold">
            {[
              { id: "overview", label: "Overview", icon: FileText },
              { id: "campaign", label: "Campaign", icon: Target },
              { id: "adset", label: "Ad Set & Targeting", icon: Layers },
              { id: "creative", label: "Creative & Experience", icon: Sparkles },
              { id: "insights", label: "Insights & Telemetry", icon: TrendingUp },
              { id: "raw", label: "Meta API JSON", icon: Code },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as TabType)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? "bg-emerald-50 text-emerald-800 font-bold border border-emerald-200/80 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? "text-emerald-600" : "text-slate-400"}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Modal Scrollable Content */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-xs text-slate-700 bg-slate-50/50 flex-1">
          {/* TAB 1: OVERVIEW */}
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* Identifiers Grid */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-emerald-600" />
                  Meta Graph API Identifiers & Hierarchy
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: "Campaign ID", val: ad.metaCampaignId, key: "cId" },
                    { label: "Ad Set ID", val: ad.metaAdSetId, key: "asId" },
                    { label: "Ad ID", val: ad.metaAdId, key: "aId" },
                    { label: "Creative ID", val: ad.metaCreativeId, key: "crId" },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="p-3 bg-slate-50 rounded-xl border border-slate-200/70 relative group"
                    >
                      <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">
                        {item.label}
                      </div>
                      <div className="font-mono text-xs font-semibold text-slate-800 truncate" title={item.val}>
                        {item.val || "—"}
                      </div>
                      {item.val && (
                        <button
                          type="button"
                          onClick={() => handleCopy(item.val, item.key)}
                          className="absolute right-2 top-2 p-1.5 rounded-lg bg-white border border-slate-200 text-slate-400 hover:text-slate-700 shadow-2xs cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Copy ID"
                        >
                          {copiedKey === item.key ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Telemetry KPI Highlights */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="text-slate-400 text-[10px] font-bold uppercase mb-1">Total Spend</div>
                  <div className="text-lg font-bold text-slate-900">
                    {formatCurrencyAmount(insights.spend || 0, ad.currency)}
                  </div>
                  <span className="text-[10px] text-slate-400">Account currency</span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="text-slate-400 text-[10px] font-bold uppercase mb-1">WhatsApp Chats</div>
                  <div className="text-lg font-bold text-emerald-700">
                    {(insights.conversationsStarted || 0).toLocaleString()}
                  </div>
                  <span className="text-[10px] text-slate-400">7-day attribution</span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="text-slate-400 text-[10px] font-bold uppercase mb-1">Cost / Chat</div>
                  <div className="text-lg font-bold text-slate-900">
                    {insights.costPerConversation
                      ? formatCurrencyAmount(insights.costPerConversation, ad.currency)
                      : "—"}
                  </div>
                  <span className="text-[10px] text-slate-400">Blended avg</span>
                </div>

                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
                  <div className="text-slate-400 text-[10px] font-bold uppercase mb-1">Impressions</div>
                  <div className="text-lg font-bold text-slate-900">
                    {(insights.impressions || 0).toLocaleString()}
                  </div>
                  <span className="text-[10px] text-slate-400">
                    Reach: {(insights.reach || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Status and Diagnostics Alert */}
              {insights.issuesInfo && insights.issuesInfo.length > 0 && (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="font-bold text-xs">Meta Policy or Delivery Notice</h4>
                    {insights.issuesInfo.map((issue, idx) => (
                      <p key={idx} className="text-xs text-amber-800">
                        {issue.error_summary || issue.error_message || "Policy review pending or action needed."}
                      </p>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CAMPAIGN */}
          {activeTab === "campaign" && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-5">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Target className="w-4 h-4 text-emerald-600" />
                  Campaign Specifications
                </h3>
                <span className="text-xs font-mono text-slate-400">
                  ID: {ad.metaCampaignId}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Campaign Name</div>
                  <div className="text-xs font-bold text-slate-900">
                    {insights.campaignName || ad.name}
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Campaign Objective</div>
                  <div className="text-xs font-bold text-slate-900">
                    {ad.objective} ({getObjectiveLabel(ad.objective)})
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Daily Budget</div>
                  <div className="text-xs font-bold text-slate-900">
                    {formatBudgetFromCents(ad.dailyBudget, ad.currency)} / day
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Buying Type</div>
                  <div className="text-xs font-bold text-slate-900">
                    {insights.buyingType || "AUCTION"}
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Schedule Window</div>
                  <div className="text-xs font-medium text-slate-800">
                    {insights.startTime ? `Start: ${new Date(insights.startTime).toLocaleString()}` : "Continuous"}
                    {insights.endTime ? ` • End: ${new Date(insights.endTime).toLocaleString()}` : ""}
                  </div>
                </div>

                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                  <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Special Ad Categories</div>
                  <div className="text-xs font-medium text-slate-800">
                    {insights.specialAdCategories?.length
                      ? insights.specialAdCategories.join(", ")
                      : "NONE"}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: AD SET & TARGETING */}
          {activeTab === "adset" && (
            <div className="space-y-5">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Layers className="w-4 h-4 text-emerald-600" />
                    Ad Set Delivery & Configuration
                  </h3>
                  <span className="text-xs font-mono text-slate-400">
                    ID: {ad.metaAdSetId}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Destination Type</div>
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                      <Phone className="w-3.5 h-3.5 text-emerald-600" />
                      {insights.destinationType || (isWhatsApp ? "WHATSAPP" : "WEBSITE")}
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Optimization Goal</div>
                    <span className="font-bold text-slate-900">
                      {insights.optimizationGoal || "CONVERSATIONS"}
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Billing Event</div>
                    <span className="font-bold text-slate-900">
                      {insights.billingEvent || "IMPRESSIONS"}
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Bid Strategy</div>
                    <span className="font-semibold text-slate-800">
                      {insights.bidStrategy || "LOWEST_COST_WITHOUT_CAP"}
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 col-span-2">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Promoted Object</div>
                    <span className="font-mono text-xs text-slate-800">
                      {insights.promotedObject?.whatsapp_phone_number
                        ? `WhatsApp Number: ${insights.promotedObject.whatsapp_phone_number}`
                        : "Default Connected Page WhatsApp"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Targeting Demographics */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Globe className="w-4 h-4 text-emerald-600" />
                  Targeting & Demographics
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Age Range</div>
                    <span className="text-sm font-bold text-slate-900">
                      {targeting.age_min || 18} – {targeting.age_max || "65+"} years
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Genders</div>
                    <span className="text-sm font-bold text-slate-900">
                      {!targeting.genders || targeting.genders.length === 0
                        ? "All Genders"
                        : targeting.genders.map((g: number) => (g === 1 ? "Men" : "Women")).join(", ")}
                    </span>
                  </div>

                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                    <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Target Locations</div>
                    <span className="text-sm font-bold text-slate-900">
                      {targeting.geo_locations?.countries?.length
                        ? targeting.geo_locations.countries.join(", ")
                        : "India (IN)"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: CREATIVE & EXPERIENCE */}
          {activeTab === "creative" && (
            <div className="space-y-5">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    Creative Copy & Visual Assets
                  </h3>
                  <span className="text-xs font-mono text-slate-400">
                    ID: {ad.metaCreativeId}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* Media Preview */}
                  <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200 flex flex-col items-center justify-center text-center">
                    {ad.mediaUrl ? (
                      <div className="w-full h-44 rounded-xl overflow-hidden bg-slate-100 relative mb-2 border border-slate-200/80">
                        <img
                          src={ad.mediaUrl}
                          alt={ad.headline || "Ad Media"}
                          className="w-full h-full object-cover"
                        />
                        {ad.mediaType === "video" && (
                          <div className="absolute inset-0 bg-slate-900/30 flex items-center justify-center">
                            <Video className="w-8 h-8 text-white" />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-full h-44 rounded-xl bg-slate-100 flex flex-col items-center justify-center text-slate-400 mb-2">
                        <ImageIcon className="w-8 h-8 mb-1" />
                        <span className="text-[10px]">No image asset</span>
                      </div>
                    )}
                    <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                      Media Type: {ad.mediaType}
                    </span>
                  </div>

                  {/* Copy & CTA */}
                  <div className="sm:col-span-2 space-y-3">
                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                      <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Headline</div>
                      <div className="text-xs font-bold text-slate-900">
                        {ad.headline || "Chat with us on WhatsApp"}
                      </div>
                    </div>

                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70">
                      <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Primary Body Text</div>
                      <div className="text-xs text-slate-800 whitespace-pre-wrap">
                        {ad.primaryText || "No primary caption configured."}
                      </div>
                    </div>

                    <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] uppercase font-bold text-slate-400 mb-0.5">Call to Action</div>
                        <div className="text-xs font-bold text-emerald-700">
                          {insights.ctaType || (isWhatsApp ? "WHATSAPP_MESSAGE" : "LEARN_MORE")}
                        </div>
                      </div>
                      {insights.previewShareableLink && (
                        <a
                          href={insights.previewShareableLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-emerald-500 transition-colors"
                        >
                          <Eye className="w-3 h-3" /> Live Preview
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* WhatsApp Welcome Experience */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-emerald-600" />
                  WhatsApp Conversation Experience
                </h4>

                <div className="p-4 bg-emerald-50/50 rounded-2xl border border-emerald-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-900">
                      Experience: {ad.welcomeMessageType === "ice_breakers" ? "Interactive Icebreakers" : "Pre-filled Autofill Text"}
                    </span>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                      Automated Prompt
                    </span>
                  </div>

                  {ad.welcomeMessageType === "ice_breakers" && welcomeOptions.length > 0 ? (
                    <div className="space-y-2">
                      <div className="text-[11px] text-slate-600">Quick-tap prompt buttons shown to customers:</div>
                      <div className="flex flex-wrap gap-2">
                        {welcomeOptions.map((opt, i) => (
                          <div
                            key={i}
                            className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold shadow-2xs"
                          >
                            💬 &ldquo;{opt.title || String(opt)}&rdquo;
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="p-3 bg-white rounded-xl border border-emerald-200 text-slate-800 text-xs font-mono">
                      &ldquo;{(ad.welcomeMessageData?.autofill_text as string) || "Hi! I am interested in this."}&rdquo;
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: INSIGHTS & TELEMETRY */}
          {activeTab === "insights" && (
            <div className="space-y-5">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                    Meta Marketing API Performance Metrics
                  </h3>
                  <span className="text-[10px] text-slate-400">
                    Synced: {insights.lastSyncedAt ? new Date(insights.lastSyncedAt).toLocaleString() : "Live"}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                  {[
                    { label: "Spend", val: formatCurrencyAmount(insights.spend || 0, ad.currency) },
                    { label: "Impressions", val: (insights.impressions || 0).toLocaleString() },
                    { label: "Unique Reach", val: (insights.reach || 0).toLocaleString() },
                    { label: "Frequency", val: insights.frequency ? Number(insights.frequency).toFixed(2) : "1.00" },
                    { label: "Total Clicks", val: (insights.clicks || 0).toLocaleString() },
                    { label: "Inline Link Clicks", val: (insights.inlineLinkClicks || 0).toLocaleString() },
                    { label: "Click-Through Rate (CTR)", val: `${(insights.ctr || 0).toFixed(2)}%` },
                    { label: "Avg Cost Per Click (CPC)", val: formatCurrencyAmount(insights.cpc || 0, ad.currency) },
                    { label: "Cost Per 1,000 Impressions (CPM)", val: formatCurrencyAmount(insights.cpm || 0, ad.currency) },
                    { label: "WhatsApp Chats Started", val: (insights.conversationsStarted || 0).toLocaleString() },
                    {
                      label: "Cost Per Chat",
                      val: insights.costPerConversation
                        ? formatCurrencyAmount(insights.costPerConversation, ad.currency)
                        : "—",
                    },
                    { label: "Cost / Link Click", val: insights.costPerInlineLinkClick ? formatCurrencyAmount(insights.costPerInlineLinkClick, ad.currency) : "—" },
                  ].map((stat, i) => (
                    <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-200/70">
                      <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">{stat.label}</div>
                      <div className="text-xs font-bold text-slate-900">{stat.val}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Meta Quality & Competitive Rankings */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Meta Ad Auction Quality Rankings
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { label: "Quality Ranking", val: insights.qualityRanking },
                    { label: "Engagement Rate Ranking", val: insights.engagementRateRanking },
                    { label: "Conversion Rate Ranking", val: insights.conversionRateRanking },
                  ].map((r, i) => (
                    <div key={i} className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 text-center">
                      <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">{r.label}</div>
                      <span
                        className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold ${
                          r.val?.includes("ABOVE")
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : r.val?.includes("BELOW")
                            ? "bg-rose-50 text-rose-700 border border-rose-200"
                            : "bg-slate-100 text-slate-700 border border-slate-200"
                        }`}
                      >
                        {r.val || "AVERAGE"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: RAW META API JSON */}
          {activeTab === "raw" && (
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="space-y-0.5">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <Code className="w-4 h-4 text-emerald-600" />
                    Raw Meta Marketing Graph API Payload
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Exact JSON response returned from Meta API v26.0 for this campaign and ad unit.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(JSON.stringify(rawJsonData, null, 2), "rawJson")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white text-slate-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
                >
                  {copiedKey === "rawJson" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span className="text-emerald-700">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-500" />
                      <span>Copy JSON</span>
                    </>
                  )}
                </button>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 font-mono text-[11px] leading-relaxed text-slate-800 overflow-x-auto max-h-[460px] select-all">
                <pre>{JSON.stringify(rawJsonData, null, 2)}</pre>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-100 bg-white flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-400 font-mono hidden sm:inline">
            Meta API v26.0 • Graph Node: /act_{ad.metaCampaignId}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs cursor-pointer transition-colors"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
}
