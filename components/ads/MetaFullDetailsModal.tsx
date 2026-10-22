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
  AlertCircle,
  Calendar,
  Phone,
  Video,
  Target,
  Globe,
  Users,
  Smartphone,
  Layers,
  ShieldCheck,
  CheckCircle2,
  BarChart3,
  Code,
  MousePointerClick,
  Activity,
  Pencil,
  Trash2,
  WhatsAppGlyph,
} from "./icons";

import { type MetaAd } from "@/lib/db/schema/meta-ads";
import {
  formatCurrencyAmount,
  formatBudgetFromCents,
} from "@/lib/meta/ads-currency";
import {
  isClickToWhatsAppAd,
  getObjectiveLabel,
} from "@/lib/meta/ads-classification";

export interface MetaFullDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  ad: MetaAd | null;
  initialTab?: string;
  onEditAd?: (ad: MetaAd) => void;
  onDeleteAd?: (ad: MetaAd) => void;
}


type TabType = "performance" | "insights" | "targeting" | "creative" | "json";

export function MetaFullDetailsModal({
  isOpen,
  onClose,
  ad,
  initialTab = "performance",
  onEditAd,
  onDeleteAd,
}: MetaFullDetailsModalProps) {

  const getTab = (tab?: string): TabType => {
    if (tab === "insights") return "insights";
    if (tab === "creative") return "creative";
    if (tab === "targeting") return "targeting";
    if (tab === "json") return "json";
    return "performance";
  };

  const [activeTab, setActiveTab] = useState<TabType>(getTab(initialTab));
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Sync tab if initialTab changes when opening
  React.useEffect(() => {
    if (isOpen) {
      setActiveTab(getTab(initialTab));
    }
  }, [isOpen, initialTab]);

  if (!isOpen || !ad) return null;

  const insights = ad.cachedInsights || {};
  const isWhatsApp = isClickToWhatsAppAd(ad);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const welcomeOptions: Array<{ title?: string }> =
    Array.isArray((ad.welcomeMessageData as any)?.text_format?.options)
      ? (ad.welcomeMessageData as any).text_format.options
      : Array.isArray((ad.welcomeMessageData as any)?.options)
      ? (ad.welcomeMessageData as any).options
      : [];

  const autofillGreeting =
    (ad.welcomeMessageData as any)?.autofill_text ||
    "Hi! I saw your ad and would like more information.";

  // Extract targeting details
  const targeting = insights.targeting || {};
  const geoLocations = targeting.geo_locations || {};
  const countries = Array.isArray(geoLocations.countries) ? geoLocations.countries : [];
  const ageMin = targeting.age_min || 18;
  const ageMax = targeting.age_max ? (targeting.age_max >= 65 ? "65+" : String(targeting.age_max)) : "65+";
  const genders = Array.isArray(targeting.genders)
    ? targeting.genders.includes(1) && !targeting.genders.includes(2)
      ? "Women only"
      : targeting.genders.includes(2) && !targeting.genders.includes(1)
      ? "Men only"
      : "All genders (18 - 65+)"
    : "All genders (18 - 65+)";
  const publisherPlatforms = Array.isArray(targeting.publisher_platforms) && targeting.publisher_platforms.length > 0
    ? targeting.publisher_platforms
    : ["facebook", "instagram", "messenger"];
  const devicePlatforms = Array.isArray(targeting.device_platforms) && targeting.device_platforms.length > 0
    ? targeting.device_platforms
    : ["mobile", "desktop"];

  // Construct structured insights JSON details
  const insightsJsonDetails = {
    ad_id: ad.metaAdId,
    ad_name: ad.name,
    currency: ad.currency,
    last_synced_at: insights.lastSyncedAt || ad.updatedAt || null,
    optimization_goal: insights.optimizationGoal || (isWhatsApp ? "CONVERSATIONS" : "LINK_CLICKS"),
    spend_and_budget: {
      spend: insights.spend || 0,
      daily_budget: ad.dailyBudget ? ad.dailyBudget / 100 : null,
      budget_remaining: insights.budgetRemaining || null,
      lifetime_budget: insights.lifetimeBudget || null,
      billing_event: insights.billingEvent || "IMPRESSIONS",
    },
    conversions_and_results: {
      results: insights.results || insights.conversationsStarted || 0,
      result_type: insights.resultType || (isWhatsApp ? "WhatsApp Conversations" : "Results"),
      cost_per_result: insights.costPerResult || insights.costPerConversation || null,
      whatsapp_conversations_started: insights.conversationsStarted || 0,
      cost_per_whatsapp_conversation: insights.costPerConversation || null,
    },
    traffic_and_delivery: {
      impressions: insights.impressions || 0,
      reach: insights.reach || 0,
      frequency: insights.frequency || 1,
      clicks: insights.clicks || 0,
      inline_link_clicks: insights.inlineLinkClicks || 0,
      cost_per_inline_link_click: insights.costPerInlineLinkClick || null,
      click_through_rate_pct: insights.ctr || 0,
      cost_per_click: insights.cpc || null,
      cost_per_1000_impressions_cpm: insights.cpm || null,
    },
    review_and_delivery_issues: insights.issuesInfo || [],
    raw_insights_node: (ad.cachedInsights as any)?.rawAdSnapshot?.insights || null,
  };

  // Construct structured full ad JSON details
  const jsonDetails = {
    id: ad.metaAdId,
    name: ad.name,
    status: ad.status,
    objective: ad.objective,
    daily_budget: ad.dailyBudget,
    currency: ad.currency,
    hierarchy: {
      campaign_id: ad.metaCampaignId,
      campaign_name: insights.campaignName || ad.name,
      adset_id: ad.metaAdSetId,
      adset_name: insights.adSetName || null,
      creative_id: ad.metaCreativeId,
      creative_name: insights.creativeName || ad.name,
      ad_id: ad.metaAdId,
    },
    creative: {
      headline: ad.headline,
      primary_text: ad.primaryText,
      media_url: ad.mediaUrl,
      media_type: ad.mediaType,
      image_hash: ad.imageHash || null,
      call_to_action: insights.ctaType || (isWhatsApp ? "WHATSAPP_MESSAGE" : "LEARN_MORE"),
      link_url: insights.linkUrl || null,
      preview_shareable_link: insights.previewShareableLink || null,
    },
    whatsapp_experience: {
      welcome_message_type: ad.welcomeMessageType,
      autofill_text: autofillGreeting,
      ice_breakers: welcomeOptions,
    },
    targeting: {
      geo_locations: geoLocations,
      age_min: ageMin,
      age_max: targeting.age_max || null,
      genders: targeting.genders || null,
      publisher_platforms: publisherPlatforms,
      device_platforms: devicePlatforms,
    },
    delivery_settings: {
      optimization_goal: insights.optimizationGoal || (isWhatsApp ? "CONVERSATIONS" : "LINK_CLICKS"),
      destination_type: insights.destinationType || (isWhatsApp ? "WHATSAPP" : "WEBSITE"),
      bid_strategy: insights.bidStrategy || "LOWEST_COST_WITHOUT_CAP",
      billing_event: insights.billingEvent || "IMPRESSIONS",
      pacing_type: insights.pacingType || ["standard"],
      buying_type: insights.buyingType || "AUCTION",
      special_ad_categories: insights.specialAdCategories || ["NONE"],
      promoted_object: insights.promotedObject || null,
      start_time: insights.startTime || null,
      end_time: insights.endTime || null,
    },
    insights: insightsJsonDetails,
    issues_info: insights.issuesInfo || [],
    ad_review_feedback: insights.adReviewFeedback || null,
    raw_meta_node: insights.rawAdSnapshot || null,
  };

  const formattedJson = JSON.stringify(jsonDetails, null, 2);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-emerald-950/40 backdrop-blur-xs transition-opacity"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-3xl bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in-0 zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-100 bg-white shrink-0 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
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
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                    <MessageCircle className="w-3.5 h-3.5 text-[#008069]" />
                    Click-to-WhatsApp
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    {getObjectiveLabel(ad.objective)}
                  </span>
                )}

                <span className="text-xs text-slate-500 font-medium">
                  {ad.currency} • {formatBudgetFromCents(ad.dailyBudget, ad.currency)}/day
                </span>
              </div>

              <h2 className="text-base sm:text-lg font-bold text-slate-800 truncate">
                {ad.name}
              </h2>
              <p className="text-xs text-slate-500 truncate">
                Campaign: {insights.campaignName || ad.name}
              </p>
            </div>

            {/* Quick Actions */}
            <div className="flex items-center gap-2 shrink-0">
              {onEditAd && (
                <button
                  type="button"
                  onClick={() => onEditAd(ad)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                  title="Edit ad campaign copy and budget"
                >
                  <Pencil className="w-3.5 h-3.5 text-slate-600" />
                  <span className="hidden sm:inline">Edit</span>
                </button>
              )}

              {onDeleteAd && (
                <button
                  type="button"
                  onClick={() => onDeleteAd(ad)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                  title="Delete ad permanently from Meta"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span className="hidden sm:inline">Delete</span>
                </button>
              )}

              {insights.previewShareableLink && (
                <a
                  href={insights.previewShareableLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 text-xs font-semibold transition-all"
                  title="Live preview on Facebook/Instagram"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Feed Preview</span>
                  <ExternalLink className="w-3 h-3 ml-0.5" />
                </a>
              )}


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

          {/* Clean Navigation Tabs (Strictly 1 Line) */}
          <div className="flex items-center gap-1.5 border-t border-slate-100 pt-3 overflow-x-auto scrollbar-none whitespace-nowrap">
            <button
              type="button"
              onClick={() => setActiveTab("performance")}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "performance"
                  ? "bg-emerald-50 text-[#008069] border border-emerald-200 shadow-2xs"
                  : "text-slate-600 hover:text-slate-800 hover:bg-slate-100/70 border border-transparent"
              }`}
            >
              <TrendingUp className={`w-3.5 h-3.5 ${activeTab === "performance" ? "text-[#008069]" : "text-slate-400"}`} />
              Performance & Details
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("insights")}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "insights"
                  ? "bg-emerald-50 text-[#008069] border border-emerald-200 shadow-2xs"
                  : "text-slate-600 hover:text-slate-800 hover:bg-slate-100/70 border border-transparent"
              }`}
            >
              <BarChart3 className={`w-3.5 h-3.5 ${activeTab === "insights" ? "text-[#008069]" : "text-slate-400"}`} />
              Insights
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("targeting")}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "targeting"
                  ? "bg-emerald-50 text-[#008069] border border-emerald-200 shadow-2xs"
                  : "text-slate-600 hover:text-slate-800 hover:bg-slate-100/70 border border-transparent"
              }`}
            >
              <Target className={`w-3.5 h-3.5 ${activeTab === "targeting" ? "text-[#008069]" : "text-slate-400"}`} />
              Targeting & Settings
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("creative")}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "creative"
                  ? "bg-emerald-50 text-[#008069] border border-emerald-200 shadow-2xs"
                  : "text-slate-600 hover:text-slate-800 hover:bg-slate-100/70 border border-transparent"
              }`}
            >
              <ImageIcon className={`w-3.5 h-3.5 ${activeTab === "creative" ? "text-[#008069]" : "text-slate-400"}`} />
              Creative & Message
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("json")}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === "json"
                  ? "bg-emerald-50 text-[#008069] border border-emerald-200 shadow-2xs"
                  : "text-slate-600 hover:text-slate-800 hover:bg-slate-100/70 border border-transparent"
              }`}
            >
              <Code className={`w-3.5 h-3.5 ${activeTab === "json" ? "text-[#008069]" : "text-slate-400"}`} />
              JSON Details
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs text-slate-700 bg-slate-50/50 flex-1">
          {/* TAB 1: PERFORMANCE & DETAILS */}
          {activeTab === "performance" && (
            <div className="space-y-4">
              {/* Key Stats Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                  <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                    Total Spend
                  </div>
                  <div className="text-base sm:text-lg font-bold text-slate-800">
                    {formatCurrencyAmount(insights.spend || 0, ad.currency)}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Budget spent</span>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                  <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                    WhatsApp Chats
                  </div>
                  <div className="text-base sm:text-lg font-bold text-emerald-700">
                    {(insights.conversationsStarted || 0).toLocaleString()}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Leads connected</span>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                  <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                    Cost / Chat
                  </div>
                  <div className="text-base sm:text-lg font-bold text-slate-800">
                    {insights.costPerConversation
                      ? formatCurrencyAmount(insights.costPerConversation, ad.currency)
                      : "—"}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">Per conversation</span>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                  <div className="text-slate-400 text-[10px] font-bold uppercase tracking-wider mb-1">
                    Impressions & Clicks
                  </div>
                  <div className="text-base sm:text-lg font-bold text-slate-800">
                    {(insights.impressions || 0).toLocaleString()}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-0.5 block">
                    {(insights.clicks || 0).toLocaleString()} clicks • {(insights.ctr || 0).toFixed(1)}% CTR
                  </span>
                </div>
              </div>

              {/* Secondary Metrics Grid */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                <span className="text-[10px] uppercase font-bold text-slate-400 block mb-3">
                  Engagement & Efficiency Metrics
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block mb-0.5">Reach</span>
                    <span className="font-bold text-slate-800 text-xs">
                      {(insights.reach || 0).toLocaleString()}
                    </span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Unique accounts</span>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block mb-0.5">Frequency</span>
                    <span className="font-bold text-slate-800 text-xs">
                      {(insights.frequency || 1).toFixed(2)}x
                    </span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Avg views / person</span>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block mb-0.5">Cost Per Click (CPC)</span>
                    <span className="font-bold text-slate-800 text-xs">
                      {insights.cpc ? formatCurrencyAmount(insights.cpc, ad.currency) : "—"}
                    </span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Avg click cost</span>
                  </div>

                  <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block mb-0.5">CPM (per 1K views)</span>
                    <span className="font-bold text-slate-800 text-xs">
                      {insights.cpm ? formatCurrencyAmount(insights.cpm, ad.currency) : "—"}
                    </span>
                    <span className="text-[9px] text-slate-400 block mt-0.5">Cost / 1,000 views</span>
                  </div>
                </div>
              </div>

              {/* Delivery Issue Alert (if any) */}
              {insights.issuesInfo && insights.issuesInfo.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <span className="font-semibold text-xs text-amber-900">Delivery Notice</span>
                    {insights.issuesInfo.map((issue: any, idx: number) => (
                      <p key={idx} className="text-xs text-amber-700">
                        {issue.error_summary || issue.error_message || "Campaign review in progress."}
                      </p>
                    ))}
                  </div>
                </div>
              )}

              {/* Campaign Overview Card */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  Campaign Overview
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Objective
                    </span>
                    <span className="font-semibold text-slate-800">
                      {isWhatsApp ? "Click-to-WhatsApp Leads" : getObjectiveLabel(ad.objective)}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Daily Budget
                    </span>
                    <span className="font-semibold text-slate-800">
                      {formatBudgetFromCents(ad.dailyBudget, ad.currency)} / day
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Destination
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                      <Phone className="w-3.5 h-3.5 text-[#008069]" />
                      WhatsApp Business Chat
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Schedule
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {insights.startTime ? `Started: ${new Date(insights.startTime).toLocaleDateString()}` : "Continuous"}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Buying Type
                    </span>
                    <span className="font-semibold text-slate-800">
                      {insights.buyingType || "AUCTION"}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Special Ad Categories
                    </span>
                    <span className="font-semibold text-slate-800">
                      {Array.isArray(insights.specialAdCategories) && insights.specialAdCategories.length > 0
                        ? insights.specialAdCategories.join(", ")
                        : "None (Commercial)"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Meta Hierarchy & Reference IDs */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-2.5">
                <span className="text-[10px] uppercase font-bold text-slate-400 block">
                  Meta Identifiers Hierarchy
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { label: "Campaign ID", val: ad.metaCampaignId, key: "cId" },
                    { label: "Ad Set ID", val: ad.metaAdSetId, key: "sId" },
                    { label: "Ad ID", val: ad.metaAdId, key: "aId" },
                    { label: "Creative ID", val: ad.metaCreativeId, key: "crId" },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="p-2.5 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-400 block">{item.label}</span>
                        <span className="font-mono text-xs font-semibold text-slate-700 truncate block">
                          {item.val || "—"}
                        </span>
                      </div>
                      {item.val && (
                        <button
                          type="button"
                          onClick={() => handleCopy(item.val, item.key)}
                          className="p-1.5 rounded-md hover:bg-white text-slate-400 hover:text-slate-700 border border-transparent hover:border-slate-200 transition-all cursor-pointer shrink-0"
                          title="Copy ID"
                        >
                          {copiedKey === item.key ? (
                            <Check className="w-3.5 h-3.5 text-[#008069]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: INSIGHTS & ANALYTICS */}
          {activeTab === "insights" && (() => {
            const clicksCount = insights.clicks || 0;
            const impressionsCount = insights.impressions || 0;
            const reachCount = insights.reach || 0;
            const conversationsCount = insights.conversationsStarted || insights.results || 0;
            const clickToChatRate = clicksCount > 0 ? `${((conversationsCount / clicksCount) * 100).toFixed(1)}%` : "—";
            const costPerInline = insights.costPerInlineLinkClick
              ? formatCurrencyAmount(insights.costPerInlineLinkClick, ad.currency)
              : insights.cpc
              ? formatCurrencyAmount(insights.cpc, ad.currency)
              : "—";
            const frequencyVal = insights.frequency || (reachCount > 0 && impressionsCount > 0 ? impressionsCount / reachCount : 1);

            return (
              <div className="space-y-4">
                {/* Insights Header Card */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <BarChart3 className="w-3.5 h-3.5 text-[#008069]" />
                        Ad Insights & Analytics
                      </h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Granular performance metrics and live telemetry from Meta Marketing API.
                      </p>
                    </div>

                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#008069]" />
                      Live Synced
                    </span>
                  </div>

                  {/* Performance Highlights Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1 border-t border-slate-100">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Spend
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {formatCurrencyAmount(insights.spend || 0, ad.currency)}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {formatBudgetFromCents(ad.dailyBudget, ad.currency)} / day
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Conversations
                      </span>
                      <span className="text-sm font-bold text-emerald-700 block mt-0.5">
                        {conversationsCount.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {insights.costPerConversation ? `${formatCurrencyAmount(insights.costPerConversation, ad.currency)} / chat` : "—"}
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Reach & Frequency
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {reachCount.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {Number(frequencyVal).toFixed(2)}x frequency
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Clicks & CTR
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {clicksCount.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        {(insights.ctr || 0).toFixed(2)}% CTR • {insights.cpc ? formatCurrencyAmount(insights.cpc, ad.currency) : "—"} CPC
                      </span>
                    </div>
                  </div>
                </div>

                {/* Traffic Data Card */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <MousePointerClick className="w-3.5 h-3.5 text-[#008069]" />
                      Traffic & Engagement Data
                    </h3>
                    <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                      Traffic Flow
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Link Clicks
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {clicksCount.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Total ad clicks
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Click-Through (CTR)
                      </span>
                      <span className="text-sm font-bold text-emerald-700 block mt-0.5">
                        {(insights.ctr || 0).toFixed(2)}%
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Clicks per view
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Cost Per Click (CPC)
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {insights.cpc ? formatCurrencyAmount(insights.cpc, ad.currency) : "—"}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Average click cost
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Click-to-Chat
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {clickToChatRate}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Conversion ratio
                      </span>
                    </div>
                  </div>

                  {/* Destination & Action Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 border-t border-slate-100">
                    <div className="p-2.5 bg-slate-50/70 rounded-lg border border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Traffic Destination</span>
                        <span className="font-semibold text-xs text-slate-700 flex items-center gap-1.5 mt-0.5">
                          {isWhatsApp ? (
                            <>
                              <MessageCircle className="w-3.5 h-3.5 text-[#008069]" />
                              WhatsApp Direct Chat
                            </>
                          ) : (
                            <>
                              <Globe className="w-3.5 h-3.5 text-blue-600" />
                              {insights.destinationType || "Website / External Link"}
                            </>
                          )}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {insights.destinationType || (isWhatsApp ? "WHATSAPP" : "WEBSITE")}
                      </span>
                    </div>

                    <div className="p-2.5 bg-slate-50/70 rounded-lg border border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 block font-medium">Cost / Link Click</span>
                        <span className="font-semibold text-xs text-slate-700 block mt-0.5">
                          {costPerInline}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        Inline click cost
                      </span>
                    </div>
                  </div>
                </div>

                {/* Delivery Data Card */}
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#008069]" />
                      Delivery & Distribution Data
                    </h3>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      ad.status === "ACTIVE"
                        ? "text-emerald-700 bg-emerald-50 border-emerald-200"
                        : "text-slate-600 bg-slate-50 border-slate-200"
                    }`}>
                      {ad.status === "ACTIVE" ? "Delivering" : ad.status}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Impressions
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {impressionsCount.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Total impressions
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Unique Reach
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {reachCount.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Unique people
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        Frequency
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {Number(frequencyVal).toFixed(2)}x
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Views / person
                      </span>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium uppercase tracking-wider">
                        CPM
                      </span>
                      <span className="text-sm font-bold text-slate-800 block mt-0.5">
                        {insights.cpm ? formatCurrencyAmount(insights.cpm, ad.currency) : "—"}
                      </span>
                      <span className="text-[10px] text-slate-400 block mt-0.5">
                        Per 1,000 views
                      </span>
                    </div>
                  </div>

                  {/* Delivery Engine & Pacing Rows */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 border-t border-slate-100">
                    <div className="p-2.5 bg-slate-50/70 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">Optimization Goal</span>
                      <span className="font-semibold text-xs text-emerald-700 block mt-0.5 truncate">
                        {insights.optimizationGoal || (isWhatsApp ? "CONVERSATIONS" : "LINK_CLICKS")}
                      </span>
                    </div>

                    <div className="p-2.5 bg-slate-50/70 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">Bid Strategy & Billing</span>
                      <span className="font-semibold text-xs text-slate-700 block mt-0.5 truncate">
                        {insights.bidStrategy || "LOWEST_COST_WITHOUT_CAP"} • {insights.billingEvent || "IMPRESSIONS"}
                      </span>
                    </div>

                    <div className="p-2.5 bg-slate-50/70 rounded-lg border border-slate-100">
                      <span className="text-[10px] text-slate-400 block font-medium">Schedule & Pacing</span>
                      <span className="font-semibold text-xs text-slate-700 block mt-0.5 truncate">
                        {Array.isArray(insights.pacingType) ? insights.pacingType.join(", ") : "Standard Daily Delivery"}
                      </span>
                    </div>
                  </div>

                  {/* Distribution Channels & Sync Timestamp */}
                  <div className="p-2.5 bg-slate-50/70 rounded-lg border border-slate-100 flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-slate-400 font-medium mr-1">Distribution:</span>
                      {publisherPlatforms.map((plat: string) => (
                        <span
                          key={plat}
                          className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white border border-slate-200 text-slate-700 capitalize"
                        >
                          {plat}
                        </span>
                      ))}
                      {devicePlatforms.map((dev: string) => (
                        <span
                          key={dev}
                          className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold bg-white border border-slate-200 text-slate-600 capitalize"
                        >
                          {dev}
                        </span>
                      ))}
                    </div>

                    <span className="text-[10px] text-slate-400">
                      Last Synced: {insights.lastSyncedAt ? new Date(insights.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just now"}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* TAB 3: TARGETING & SETTINGS */}
          {activeTab === "targeting" && (
            <div className="space-y-4">
              {/* Ad Set & Delivery Configuration */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Target className="w-3.5 h-3.5 text-[#008069]" />
                  Ad Set & Delivery Settings
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Ad Set Name
                    </span>
                    <span className="font-semibold text-slate-800 block truncate">
                      {insights.adSetName || `${ad.name} (Ad Set)`}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Optimization Goal
                    </span>
                    <span className="font-semibold text-[#008069] block">
                      {insights.optimizationGoal || "CONVERSATIONS (WhatsApp)"}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Bid Strategy
                    </span>
                    <span className="font-semibold text-slate-800 block">
                      {insights.bidStrategy || "LOWEST_COST_WITHOUT_CAP (Auto-Bid)"}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Billing Event
                    </span>
                    <span className="font-semibold text-slate-800 block">
                      {insights.billingEvent || "IMPRESSIONS"}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Destination Type
                    </span>
                    <span className="font-semibold text-slate-800 block">
                      {insights.destinationType || "WHATSAPP"}
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Pacing
                    </span>
                    <span className="font-semibold text-slate-800 block">
                      {Array.isArray(insights.pacingType) ? insights.pacingType.join(", ") : "Standard Daily Delivery"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Audience Targeting Card */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#008069]" />
                  Audience Targeting & Demographics
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5 flex items-center gap-1">
                      <Globe className="w-3 h-3 text-slate-400" /> Locations
                    </span>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {countries.length > 0 ? (
                        countries.map((c: string) => (
                          <span
                            key={c}
                            className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                          >
                            {c}
                          </span>
                        ))
                      ) : (
                        <span className="font-semibold text-slate-800 text-xs">
                          Worldwide / Configured in Set
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Age Range
                    </span>
                    <span className="font-semibold text-slate-800 text-xs block mt-1">
                      {ageMin} - {ageMax} years
                    </span>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                      Gender
                    </span>
                    <span className="font-semibold text-slate-800 text-xs block mt-1">
                      {genders}
                    </span>
                  </div>
                </div>
              </div>

              {/* Placements & Platforms */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#008069]" />
                  Placements & Distribution Channels
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5">
                      Publisher Platforms
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {publisherPlatforms.map((p: string) => (
                        <span
                          key={p}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs font-medium text-slate-700 capitalize"
                        >
                          <CheckCircle2 className="w-3 h-3 text-[#008069]" />
                          {p}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-1.5">
                      Device Platforms
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {devicePlatforms.map((d: string) => (
                        <span
                          key={d}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs font-medium text-slate-700 capitalize"
                        >
                          <Smartphone className="w-3.5 h-3.5 text-[#008069]" />
                          {d}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {insights.promotedObject?.page_id && (
                  <div className="p-2.5 bg-emerald-50/50 rounded-lg border border-emerald-100 flex items-center justify-between text-xs">
                    <span className="text-emerald-800 font-medium">
                      Connected Meta Page ID:
                    </span>
                    <span className="font-mono text-emerald-900 font-semibold">
                      {insights.promotedObject.page_id}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: CREATIVE & MESSAGE */}
          {activeTab === "creative" && (
            <div className="space-y-4">
              {/* Creative Visual & Copy Preview */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-4">
                <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                  Ad Creative & Copy
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                  {/* Media Thumbnail */}
                  <div className="md:col-span-5 bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-col items-center justify-center">
                    {ad.mediaUrl ? (
                      <div className="w-full aspect-square rounded-lg overflow-hidden bg-slate-100 relative border border-slate-200">
                        <img
                          src={ad.mediaUrl}
                          alt={ad.headline || "Ad Media"}
                          className="w-full h-full object-cover"
                        />
                        {ad.mediaType === "video" && (
                          <div className="absolute inset-0 bg-slate-800/40 flex items-center justify-center">
                            <Video className="w-8 h-8 text-white" />
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="w-full aspect-square rounded-lg bg-slate-100 flex flex-col items-center justify-center text-slate-400">
                        <ImageIcon className="w-8 h-8 mb-1" />
                        <span className="text-[10px]">No image asset</span>
                      </div>
                    )}
                    <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wider mt-2">
                      Media Format: {ad.mediaType || "Image"}
                    </span>
                    {ad.imageHash && (
                      <span className="text-[9px] font-mono text-slate-400 truncate max-w-xs mt-0.5">
                        Hash: {ad.imageHash}
                      </span>
                    )}
                  </div>

                  {/* Copy & Button Details */}
                  <div className="md:col-span-7 space-y-3">
                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                        Headline
                      </span>
                      <p className="text-xs font-semibold text-slate-800">
                        {ad.headline || "Chat with us on WhatsApp"}
                      </p>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                      <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                        Primary Text
                      </span>
                      <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {ad.primaryText || "No caption provided."}
                      </p>
                    </div>

                    <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">
                          Call to Action
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#008069]">
                          <MessageCircle className="w-3.5 h-3.5" />
                          Send WhatsApp Message
                        </span>
                      </div>

                      {insights.previewShareableLink && (
                        <a
                          href={insights.previewShareableLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg bg-[#008069] text-white text-xs font-semibold inline-flex items-center gap-1 hover:bg-[#006a57] transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" /> Live Preview
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Carousel Child Attachments / Cards (if Carousel) */}
              {(() => {
                const carouselCards = (ad.cachedInsights as any)?.carouselCards;
                if (!Array.isArray(carouselCards) || carouselCards.length === 0) return null;
                return (
                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#008069]" />
                        Carousel Cards ({carouselCards.length} Cards)
                      </h3>
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                        Meta Carousel Multi-Image
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {carouselCards.map((card: any, idx: number) => (
                        <div
                          key={idx}
                          className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex flex-col justify-between space-y-2.5"
                        >
                          <div className="space-y-2">
                            {card.imageUrl ? (
                              <div className="w-full aspect-square rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                                <img
                                  src={card.imageUrl}
                                  alt={card.headline || `Card #${idx + 1}`}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ) : (
                              <div className="w-full aspect-square rounded-lg bg-slate-100 flex items-center justify-center text-slate-400 border border-slate-200">
                                <ImageIcon className="w-6 h-6" />
                              </div>
                            )}

                            <div>
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span className="w-4 h-4 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center">
                                  {idx + 1}
                                </span>
                                <span className="font-bold text-xs text-slate-800 truncate block">
                                  {card.headline || `Card ${idx + 1}`}
                                </span>
                              </div>
                              {card.description && (
                                <p className="text-[11px] text-slate-500 truncate">
                                  {card.description}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-[10px]">
                            <span className="font-semibold text-emerald-800 flex items-center gap-1">
                              <WhatsAppGlyph className="w-2.5 h-2.5" />
                              WhatsApp Action
                            </span>
                            {card.imageHash && (
                              <span className="font-mono text-slate-400 text-[9px]">
                                {card.imageHash.slice(0, 8)}...
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* WhatsApp Welcome Experience */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                    <MessageCircle className="w-3.5 h-3.5 text-[#008069]" />
                    WhatsApp Customer Greeting
                  </h3>
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                    Customer Experience
                  </span>
                </div>

                <p className="text-[11px] text-slate-500">
                  When a customer taps your ad, WhatsApp opens with this message ready to send:
                </p>

                {ad.welcomeMessageType === "ice_breakers" && welcomeOptions.length > 0 ? (
                  <div className="p-3.5 bg-emerald-50/40 rounded-xl border border-emerald-100 space-y-2">
                    <span className="text-[11px] font-semibold text-emerald-900 block">
                      Quick question prompts:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {welcomeOptions.map((opt, i) => (
                        <div
                          key={i}
                          className="px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-xs font-medium shadow-2xs"
                        >
                          💬 &ldquo;{opt.title || String(opt)}&rdquo;
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-3.5 bg-emerald-50/40 rounded-xl border border-emerald-100">
                    <div className="max-w-md bg-white p-3 rounded-lg border border-emerald-200 shadow-2xs">
                      <span className="text-[10px] text-emerald-700 font-semibold uppercase tracking-wider block mb-1">
                        Pre-filled Message
                      </span>
                      <p className="text-xs text-slate-800 font-medium italic">
                        &ldquo;{autofillGreeting}&rdquo;
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: JSON DETAILS */}
          {activeTab === "json" && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <div>
                    <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5">
                      <Code className="w-3.5 h-3.5 text-[#008069]" />
                      Ad JSON Details & API Payload
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Structured data payload synchronized from Meta Marketing API.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopy(formattedJson, "fullJson")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs cursor-pointer transition-all"
                  >
                    {copiedKey === "fullJson" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#008069]" />
                        <span className="text-[#008069]">Copied JSON!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-slate-500" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Key Summary Badges */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-slate-100">
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-medium">Meta Ad ID</span>
                    <span className="font-mono text-xs font-semibold text-slate-800 truncate block">
                      {ad.metaAdId}
                    </span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-medium">Campaign ID</span>
                    <span className="font-mono text-xs font-semibold text-slate-800 truncate block">
                      {ad.metaCampaignId}
                    </span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-medium">Status</span>
                    <span className="text-xs font-bold text-emerald-700 block">
                      {ad.status}
                    </span>
                  </div>
                  <div className="p-2 bg-slate-50 rounded-lg border border-slate-100">
                    <span className="text-[10px] text-slate-400 block font-medium">Payload Size</span>
                    <span className="font-mono text-xs font-semibold text-slate-800 block">
                      {(new Blob([formattedJson]).size / 1024).toFixed(1)} KB
                    </span>
                  </div>
                </div>

                {/* Code / JSON Box */}
                <div className="relative rounded-xl border border-slate-200 bg-slate-50/70 p-4 overflow-hidden">
                  <pre className="font-mono text-[11px] leading-relaxed text-slate-700 overflow-x-auto max-h-[380px] scrollbar-thin select-all whitespace-pre">
                    <code>{formattedJson}</code>
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 bg-white flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-400 font-mono hidden sm:inline truncate max-w-sm">
            Ad ID: {ad.metaAdId}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs cursor-pointer transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
