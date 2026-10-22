"use client";

import React, { useState } from "react";
import {
  RefreshCw,
  ExternalLink,
  MessageCircle,
  Eye,
  ImageIcon,
  Megaphone,
  Plus,
  CheckCircle2,
  AlertCircle,
  Search,
  Filter,
  Info,
  Pencil,
  Trash2,
} from "./icons";
import { MetaFullDetailsModal } from "./MetaFullDetailsModal";
import { EditAdModal } from "./EditAdModal";
import { DeleteAdModal } from "./DeleteAdModal";
import { type MetaAd } from "@/lib/db/schema/meta-ads";
import {
  isClickToWhatsAppAd,
  getObjectiveLabel,
} from "@/lib/meta/ads-classification";
import {
  getCurrencySymbol,
  formatCurrencyAmount,
  formatBudgetFromCents,
  resolvePrimaryCurrency,
} from "@/lib/meta/ads-currency";


interface AdsTableProps {
  ads: MetaAd[];
  adAccountId?: string | null;
  onAdUpdated: (updatedAd: MetaAd) => void;
  onAdDeleted?: (deletedId: string, campaignId?: string) => void;
  onCreateNew: () => void;
  onSyncAll?: () => Promise<void> | void;
  isSyncingAll?: boolean;
}

export function AdsTable({
  ads,
  adAccountId,
  onAdUpdated,
  onAdDeleted,
  onCreateNew,
  onSyncAll,
  isSyncingAll = false,
}: AdsTableProps) {

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState<"whatsapp" | "all">(
    "whatsapp"
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | "ACTIVE" | "PAUSED"
  >("all");
  const [inspectingAd, setInspectingAd] = useState<MetaAd | null>(null);
  const [inspectingTab, setInspectingTab] = useState<
    "overview" | "campaign" | "adset" | "creative" | "insights" | "raw"
  >("campaign");
  const [editingAd, setEditingAd] = useState<MetaAd | null>(null);
  const [deletingAd, setDeletingAd] = useState<MetaAd | null>(null);


  const handleToggleStatus = async (
    ad: MetaAd,
    currentCampaignStatus?: string
  ) => {
    const identifier = ad.id || ad.metaAdId || ad.metaCampaignId;
    if (!identifier) {
      setActionError("Cannot update status: Missing campaign/ad identifier.");
      return;
    }

    setTogglingId(ad.id);
    setActionError(null);
    setActionSuccess(null);

    const effectiveStatus = currentCampaignStatus || ad.status;
    const targetStatus = effectiveStatus === "ACTIVE" ? "PAUSED" : "ACTIVE";

    try {
      const res = await fetch(
        `/api/whatsapp/ads/${encodeURIComponent(identifier)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: targetStatus }),
        }
      );

      const contentType = res.headers.get("content-type") || "";
      let data: any = null;

      if (contentType.includes("application/json")) {
        try {
          data = await res.json();
        } catch {
          data = null;
        }
      } else {
        const text = await res.text().catch(() => "");
        console.warn(
          "[AdsTable toggle status non-JSON response]:",
          text.slice(0, 300)
        );
      }

      if (!res.ok || !data?.success) {
        let errorMsg = data?.error;
        if (!errorMsg) {
          if (res.status === 401) {
            errorMsg =
              "Your session has expired. Please log in again to continue.";
          } else if (res.status === 403) {
            errorMsg = "Permission denied: Business access required.";
          } else if (res.status === 404) {
            errorMsg = "The selected campaign or ad was not found.";
          } else {
            errorMsg = `Server error (${res.status}). Failed to update ad status.`;
          }
        }
        throw new Error(errorMsg);
      }

      onAdUpdated(data.ad);
      setActionSuccess(`Ad "${ad.name}" is now ${targetStatus}.`);
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err: any) {
      console.error("Status toggle error:", err);
      setActionError(err.message || "Failed to update ad status on Meta.");
    } finally {
      setTogglingId(null);
    }
  };

  const handleSyncInsights = async (ad: MetaAd) => {
    const identifier = ad.id || ad.metaAdId || ad.metaCampaignId;
    if (!identifier) {
      setActionError("Cannot sync performance: Missing ad identifier.");
      return;
    }

    setSyncingId(ad.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await fetch(
        `/api/whatsapp/ads/${encodeURIComponent(identifier)}/insights`,
        {
          method: "POST",
        }
      );

      const contentType = res.headers.get("content-type") || "";
      let data: any = null;

      if (contentType.includes("application/json")) {
        try {
          data = await res.json();
        } catch {
          data = null;
        }
      } else {
        const text = await res.text().catch(() => "");
        console.warn(
          "[AdsTable sync insights non-JSON response]:",
          text.slice(0, 300)
        );
      }

      if (!res.ok || !data?.success) {
        let errorMsg = data?.error;
        if (!errorMsg) {
          if (res.status === 401) {
            errorMsg =
              "Your session has expired. Please log in again to continue.";
          } else if (res.status === 403) {
            errorMsg = "Permission denied: Business access required.";
          } else if (res.status === 404) {
            errorMsg = "The selected campaign or ad was not found.";
          } else {
            errorMsg = `Server error (${res.status}). Failed to sync performance.`;
          }
        }
        throw new Error(errorMsg);
      }

      onAdUpdated(data.ad);
      setActionSuccess(`Synced live metrics for "${ad.name}".`);
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err: any) {
      console.error("Sync error:", err);
      setActionError(err.message || "Failed to fetch performance from Meta.");
    } finally {
      setSyncingId(null);
    }
  };

  // Helper for delivery status badge with diagnostics
  const renderDeliveryBadge = (
    status: string,
    issuesInfo?: Array<{
      error_code?: number;
      error_message?: string;
      error_summary?: string;
      error_type?: string;
    }>,
    adReviewFeedback?: Record<string, unknown>
  ) => {
    const s = (status || "PAUSED").toUpperCase();
    const firstIssue = issuesInfo?.[0];
    const issueText =
      firstIssue?.error_message ||
      firstIssue?.error_summary ||
      (adReviewFeedback
        ? "Flagged by Meta review policies. Check Meta Ads Manager."
        : null);

    let badge = null;
    switch (s) {
      case "ACTIVE":
        badge = (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            ACTIVE
          </span>
        );
        break;
      case "CAMPAIGN_PAUSED":
        badge = (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200"
            title="Parent campaign is paused on Meta Ads Manager"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Campaign Paused
          </span>
        );
        break;
      case "ADSET_PAUSED":
        badge = (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200"
            title="Parent ad set is paused on Meta Ads Manager"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Ad Set Paused
          </span>
        );
        break;
      case "PENDING_REVIEW":
      case "PREAPPROVED":
        badge = (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200"
            title={issueText || "Under Meta editorial review"}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
            In Review
          </span>
        );
        break;
      case "DISAPPROVED":
        badge = (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200"
            title={issueText || "Disapproved by Meta policy"}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Disapproved
          </span>
        );
        break;
      case "WITH_ISSUES":
        badge = (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-orange-50 text-orange-700 border border-orange-200"
            title={issueText || "Requires advertiser attention"}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-orange-500" />
            Needs Attention
          </span>
        );
        break;
      case "PAUSED":
      default:
        badge = (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            PAUSED
          </span>
        );
        break;
    }

    if (issueText && (s === "WITH_ISSUES" || s === "DISAPPROVED" || s === "PENDING_REVIEW")) {
      return (
        <div className="space-y-1">
          {badge}
          <div
            className="text-[10px] text-rose-700 bg-rose-50 p-1.5 rounded-md border border-rose-200/80 line-clamp-2 max-w-[210px] font-medium leading-tight"
            title={issueText}
          >
            {issueText}
          </div>
        </div>
      );
    }

    return badge;
  };


  // Group ads into distinct campaigns by metaCampaignId
  const campaignMap = new Map<
    string,
    {
      campaignId: string;
      name: string;
      objective: string;
      status: string;
      dailyBudget: number | null;
      currency: string;
      isWhatsApp: boolean;
      ads: MetaAd[];
      primaryAd: MetaAd;
      totalImpressions: number;
      totalReach: number;
      totalSpend: number;
      totalConversations: number;
      totalResults: number;
      costPerResult: number;
      resultType: string;
      costPerConversation: number;
    }
  >();

  for (const ad of ads) {
    const campKey = ad.metaCampaignId || ad.id;
    const existing = campaignMap.get(campKey);
    const insights = ad.cachedInsights || {};
    const adSpend = Number(insights.spend || 0);
    const adConv = Number(insights.conversationsStarted || 0);
    const adResults = Number(insights.results !== undefined ? insights.results : adConv);
    const adImp = Number(insights.impressions || 0);
    const adReach = Number(insights.reach || 0);
    const isCtwa = isClickToWhatsAppAd(ad);

    const primaryCurrency = resolvePrimaryCurrency(ads, "INR");
    const rowCurrency = (ad.currency && ad.currency.toUpperCase() !== "USD") ? ad.currency : (primaryCurrency || "INR");

    const resultType = insights.resultType || (isCtwa ? "WhatsApp Chats" : "Results");
    const adCostPerResult = Number(
      insights.costPerResult ||
      (adResults > 0 && adSpend > 0 ? adSpend / adResults : (insights.costPerConversation || 0))
    );

    if (existing) {
      existing.ads.push(ad);
      existing.totalSpend += adSpend;
      existing.totalConversations += adConv;
      existing.totalResults += adResults;
      existing.totalImpressions += adImp;
      existing.totalReach += adReach;
      if (ad.status === "ACTIVE") {
        existing.status = "ACTIVE";
      }
      if (isCtwa) {
        existing.isWhatsApp = true;
      }
      if (existing.totalConversations > 0) {
        existing.costPerConversation =
          existing.totalSpend / existing.totalConversations;
      }
      if (existing.totalResults > 0) {
        existing.costPerResult =
          existing.totalSpend / existing.totalResults;
      }
      if (!existing.primaryAd.mediaUrl && ad.mediaUrl) {
        existing.primaryAd = ad;
      }
    } else {
      campaignMap.set(campKey, {
        campaignId: campKey,
        name: ad.name,
        objective: ad.objective,
        status: ad.status,
        dailyBudget: ad.dailyBudget,
        currency: rowCurrency,
        isWhatsApp: isCtwa,
        ads: [ad],
        primaryAd: ad,
        totalSpend: adSpend,
        totalConversations: adConv,
        totalResults: adResults,
        resultType,
        totalImpressions: adImp,
        totalReach: adReach,
        costPerResult: adCostPerResult,
        costPerConversation:
          adConv > 0
            ? adSpend / adConv
            : Number(insights.costPerConversation || 0),
      });
    }
  }

  const allCampaigns = Array.from(campaignMap.values());
  const ctwaCount = allCampaigns.filter((c) => c.isWhatsApp).length;

  const filteredCampaigns = allCampaigns.filter((camp) => {
    // 1. Channel filter (WhatsApp Only vs All Campaigns)
    if (channelFilter === "whatsapp" && !camp.isWhatsApp) {
      return false;
    }

    // 2. Status filter
    if (statusFilter !== "all" && camp.status !== statusFilter) {
      return false;
    }

    // 3. Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const nameMatch = camp.name.toLowerCase().includes(q);
      const headlineMatch = camp.ads.some(
        (a) => a.headline && a.headline.toLowerCase().includes(q)
      );
      const idMatch =
        camp.campaignId.toLowerCase().includes(q) ||
        camp.ads.some((a) => a.metaAdId.toLowerCase().includes(q));
      if (!nameMatch && !headlineMatch && !idMatch) {
        return false;
      }
    }

    return true;
  });

  // Zero campaigns in entire account
  if (ads.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center shadow-xs">
        <div className="w-14 h-14 rounded-xl bg-emerald-50 text-[#008069] mx-auto flex items-center justify-center mb-3.5 border border-emerald-100">
          <Megaphone className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-800">
          No Campaigns Found Yet
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-6 leading-relaxed">
          Create a new Click to WhatsApp campaign with automated 72-hour zero-fee
          messaging, or sync your existing campaigns directly from Meta Ads
          Manager.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {onSyncAll && (
            <button
              type="button"
              disabled={isSyncingAll}
              onClick={() => onSyncAll()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shadow-2xs cursor-pointer transition-all disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncingAll ? "animate-spin text-[#008069]" : "text-slate-500"}`}
              />
              <span>{isSyncingAll ? "Syncing from Meta..." : "Sync from Meta"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#008069] hover:bg-[#006a57] text-white text-xs font-bold shadow-md shadow-[#008069]/20 cursor-pointer transition-all active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" /> Create WhatsApp Campaign
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Action Notification Banners */}
      {actionError && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 shadow-2xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{actionError}</span>
        </div>
      )}
      {actionSuccess && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[#008069]" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Toolbar & Filter Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs">
        {/* Left: Search input */}
        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search campaigns or headlines..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 bg-slate-50/50 text-xs text-slate-800 placeholder:text-slate-400 outline-hidden transition-all focus:bg-white focus:border-[#008069] focus:ring-1 focus:ring-[#008069]"
          />
        </div>

        {/* Right: Segmented Filters and Sync Action */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Channel Filter: Click to WhatsApp Only vs All Campaigns */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setChannelFilter("whatsapp")}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                channelFilter === "whatsapp"
                  ? "bg-white text-emerald-800 shadow-2xs font-bold border border-emerald-200/80"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#008069]" />
              <span>WhatsApp Ads</span>
              <span
                className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  channelFilter === "whatsapp"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {ctwaCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setChannelFilter("all")}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                channelFilter === "all"
                  ? "bg-white text-slate-800 shadow-2xs font-bold border border-slate-200/80"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              <span>All Campaigns</span>
              <span
                className={`ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  channelFilter === "all"
                    ? "bg-slate-200 text-slate-800 font-bold"
                    : "bg-slate-200 text-slate-600"
                }`}
              >
                {allCampaigns.length}
              </span>
            </button>
          </div>

          {/* Status Filter */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/60 text-xs font-semibold">
            {(["all", "ACTIVE", "PAUSED"] as const).map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setStatusFilter(filter)}
                className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all capitalize ${
                  statusFilter === filter
                    ? "bg-white text-slate-800 shadow-2xs font-bold border border-slate-200/80"
                    : "text-slate-600 hover:text-slate-800"
                }`}
              >
                {filter === "all" ? "All Status" : filter.toLowerCase()}
              </button>
            ))}
          </div>

          {/* Sync Trigger Button */}
          {onSyncAll && (
            <button
              type="button"
              disabled={isSyncingAll}
              onClick={() => onSyncAll()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-all shadow-2xs cursor-pointer disabled:opacity-50"
              title="Sync latest campaigns and performance from Meta Ads Manager"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isSyncingAll ? "animate-spin text-[#008069]" : "text-slate-500"
                }`}
              />
              <span className="hidden sm:inline">
                {isSyncingAll ? "Syncing..." : "Sync from Meta"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Filtered Empty State */}
      {filteredCampaigns.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center shadow-xs">
          <Filter className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <h4 className="text-sm font-bold text-slate-800">
            No matching campaigns found
          </h4>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
            {channelFilter === "whatsapp" && ctwaCount === 0 && allCampaigns.length > 0
              ? `You have ${allCampaigns.length} campaigns running in Meta Ads Manager that drive destinations outside WhatsApp.`
              : "Try adjusting your search query, status, or channel filter to view other campaigns."}
          </p>
          <div className="flex items-center justify-center gap-2">
            {channelFilter === "whatsapp" && allCampaigns.length > 0 && (
              <button
                type="button"
                onClick={() => setChannelFilter("all")}
                className="px-3.5 py-1.5 rounded-xl bg-[#008069] text-white text-xs font-bold cursor-pointer hover:bg-[#006a57] transition-all shadow-xs"
              >
                View All {allCampaigns.length} Campaigns
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
                setChannelFilter("all");
              }}
              className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-50 transition-all"
            >
              Reset Filters
            </button>
          </div>
        </div>
      ) : (
        /* Main Table Container */
        <div className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-3.5 px-4">Campaign & Creative</th>
                  <th className="py-3.5 px-4">Delivery Status</th>
                  <th className="py-3.5 px-4">Daily Budget</th>
                  <th className="py-3.5 px-4">Results</th>
                  <th className="py-3.5 px-4">Cost / Result</th>
                  <th className="py-3.5 px-4">Impressions / Spend</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredCampaigns.map((camp) => {
                  const isToggling = togglingId === camp.primaryAd.id;
                  const isSyncing = syncingId === camp.primaryAd.id;
                  const isCtwa = camp.isWhatsApp;

                  return (
                    <tr
                      key={camp.campaignId}
                      className="hover:bg-slate-50/60 transition-colors"
                    >
                      {/* Campaign & Creative Details */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectingAd(camp.primaryAd);
                              setInspectingTab("campaign");
                            }}
                            className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200 flex items-center justify-center cursor-pointer hover:border-emerald-400 transition-colors"
                            title="Inspect full Meta campaign details"
                          >
                            {camp.primaryAd.mediaUrl ? (
                              <img
                                src={camp.primaryAd.mediaUrl}
                                alt={camp.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="w-5 h-5 text-slate-400" />
                            )}
                          </button>
                          <div className="max-w-[240px]">
                            <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                              {isCtwa ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <MessageCircle className="w-2.5 h-2.5 text-emerald-600" />
                                  WhatsApp Campaign
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                  {getObjectiveLabel(camp.objective)}
                                </span>
                              )}
                              {camp.ads.length > 1 && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                                  {camp.ads.length} Ads
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setInspectingAd(camp.primaryAd);
                                setInspectingTab("campaign");
                              }}
                              className="font-bold text-slate-800 block truncate text-left hover:text-[#008069] hover:underline cursor-pointer"
                              title={camp.name}
                            >
                              {camp.name}
                            </button>
                            <span
                              className="text-[11px] text-slate-500 block truncate"
                              title={camp.primaryAd.headline || ""}
                            >
                              {camp.primaryAd.headline ||
                                "WhatsApp Click-to-Chat Campaign"}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono block">
                              Campaign ID: {camp.campaignId}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Delivery Status & Toggle */}
                      <td className="py-3.5 px-4">
                        <div className="space-y-1.5">
                          <div>
                            {renderDeliveryBadge(
                              camp.status,
                              camp.primaryAd.cachedInsights?.issuesInfo,
                              camp.primaryAd.cachedInsights?.adReviewFeedback
                            )}
                          </div>
                          <div>
                            <button
                              type="button"
                              disabled={isToggling}
                              onClick={() =>
                                handleToggleStatus(camp.primaryAd, camp.status)
                              }
                              className={`text-[10px] font-semibold underline underline-offset-2 transition-colors cursor-pointer ${
                                camp.status === "ACTIVE"
                                    ? "text-slate-500 hover:text-slate-800"
                                    : "text-[#008069] hover:text-[#006a57]"
                              } ${isToggling ? "opacity-40 cursor-wait" : ""}`}
                            >
                              {isToggling
                                ? "Updating..."
                                : camp.status === "ACTIVE"
                                  ? "Pause campaign"
                                  : "Resume campaign"}
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Daily Budget */}
                      <td className="py-3.5 px-4">
                        <span className="font-bold text-slate-800">
                          {formatBudgetFromCents(camp.dailyBudget, camp.currency)}
                        </span>
                        {camp.dailyBudget !== null && camp.dailyBudget !== undefined ? (
                          <span className="text-[10px] text-slate-400 block">
                            {camp.currency || "USD"} / day
                          </span>
                        ) : (
                          <span className="text-[10px] text-slate-400 block">
                            Unspecified
                          </span>
                        )}
                      </td>

                      {/* Results */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 font-bold text-slate-800">
                          <MessageCircle
                            className={`w-3.5 h-3.5 ${
                              isCtwa ? "text-[#008069]" : "text-slate-400"
                            }`}
                          />
                          <span>{camp.totalResults.toLocaleString()}</span>
                        </div>
                        <span
                          className="text-[10px] text-slate-400 block truncate max-w-[130px]"
                          title={camp.resultType}
                        >
                          {camp.resultType}
                        </span>
                      </td>

                      {/* Cost per Result */}
                      <td className="py-3.5 px-4">
                        {camp.costPerResult ? (
                          <span className="font-semibold text-slate-800">
                            {formatCurrencyAmount(camp.costPerResult, camp.currency)}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Impressions & Spend */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1 text-slate-700 font-medium">
                          <Eye className="w-3 h-3 text-slate-400" />
                          <span>
                            {camp.totalImpressions.toLocaleString()}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-500 block">
                          Spend: {formatCurrencyAmount(camp.totalSpend, camp.currency)}
                        </span>
                        {camp.primaryAd.cachedInsights?.inlineLinkClicks ? (
                          <span className="text-[10px] text-emerald-700 font-semibold block">
                            {camp.primaryAd.cachedInsights.inlineLinkClicks.toLocaleString()} link clicks
                          </span>
                        ) : null}
                      </td>

                      {/* Action buttons */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Live Shareable Ad Preview on FB/IG */}
                          {camp.primaryAd.cachedInsights?.previewShareableLink && (
                            <a
                              href={camp.primaryAd.cachedInsights.previewShareableLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Preview live ad on Facebook / Instagram"
                              className="p-2 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-emerald-700 transition-all inline-flex items-center shadow-2xs"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}

                          {/* Sync Individual Campaign Performance */}
                          <button
                            type="button"
                            title="Sync latest campaign performance from Meta"
                            disabled={isSyncing}
                            onClick={() => handleSyncInsights(camp.primaryAd)}
                            className={`p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-emerald-700 transition-all cursor-pointer shadow-2xs ${
                              isSyncing ? "animate-spin text-emerald-600" : ""
                            }`}
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>

                          {/* Edit Ad / Campaign */}
                          <button
                            type="button"
                            title="Edit campaign name, daily budget, and ad creative"
                            onClick={() => setEditingAd(camp.primaryAd)}
                            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-emerald-700 transition-all inline-flex items-center shadow-2xs cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Campaign */}
                          <button
                            type="button"
                            title="Delete campaign and ads permanently from Meta"
                            onClick={() => setDeletingAd(camp.primaryAd)}
                            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-all inline-flex items-center shadow-2xs cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

                          {/* View Ad Details */}
                          <button
                            type="button"
                            title="View ad details and performance"
                            onClick={() => {
                              setInspectingAd(camp.primaryAd);
                              setInspectingTab("campaign");
                            }}
                            className="p-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-emerald-700 transition-all inline-flex items-center shadow-2xs cursor-pointer"
                          >
                            <Info className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Meta Full Details Modal */}
      <MetaFullDetailsModal
        isOpen={Boolean(inspectingAd)}
        onClose={() => setInspectingAd(null)}
        ad={inspectingAd}
        initialTab={inspectingTab}
        onEditAd={(adToEdit) => {
          setInspectingAd(null);
          setEditingAd(adToEdit);
        }}
        onDeleteAd={(adToDelete) => {
          setInspectingAd(null);
          setDeletingAd(adToDelete);
        }}
      />

      {/* Edit Ad Modal */}
      <EditAdModal
        isOpen={Boolean(editingAd)}
        onClose={() => setEditingAd(null)}
        ad={editingAd}
        onAdUpdated={(updated) => {
          onAdUpdated(updated);
          setActionSuccess(`Campaign "${updated.name}" updated successfully.`);
          setTimeout(() => setActionSuccess(null), 5000);
        }}
      />

      {/* Delete Ad Modal */}
      <DeleteAdModal
        isOpen={Boolean(deletingAd)}
        onClose={() => setDeletingAd(null)}
        ad={deletingAd}
        onDeleted={(deletedId, campaignId) => {
          onAdDeleted?.(deletedId, campaignId);
          setActionSuccess("Campaign deleted successfully from Meta Ads Manager.");
          setTimeout(() => setActionSuccess(null), 5000);
        }}
        isCampaignLevel={true}
      />
    </div>
  );
}

