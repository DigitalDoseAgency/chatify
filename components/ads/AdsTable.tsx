"use client";

import React, { useState } from "react";
import {
  Play,
  Pause,
  RefreshCw,
  ExternalLink,
  MessageCircle,
  Eye,
  TrendingUp,
  DollarSign,
  Image as ImageIcon,
  Megaphone,
  Plus,
  CheckCircle2,
  AlertCircle,
} from "./icons";
import { type MetaAd } from "@/lib/db/schema/meta-ads";

interface AdsTableProps {
  ads: MetaAd[];
  adAccountId?: string | null;
  onAdUpdated: (updatedAd: MetaAd) => void;
  onCreateNew: () => void;
}

export function AdsTable({ ads, adAccountId, onAdUpdated, onCreateNew }: AdsTableProps) {
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const handleToggleStatus = async (ad: MetaAd) => {
    setTogglingId(ad.id);
    setActionError(null);
    setActionSuccess(null);

    const targetStatus = ad.status === "ACTIVE" ? "PAUSED" : "ACTIVE";

    try {
      const res = await fetch(`/api/whatsapp/ads/${ad.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: targetStatus }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update ad status.");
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
    setSyncingId(ad.id);
    setActionError(null);
    setActionSuccess(null);

    try {
      const res = await fetch(`/api/whatsapp/ads/${ad.id}/insights`, {
        method: "POST",
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to sync telemetry from Meta Insights API.");
      }

      onAdUpdated(data.ad);
      setActionSuccess(`Synced live metrics for "${ad.name}".`);
      setTimeout(() => setActionSuccess(null), 4000);
    } catch (err: any) {
      console.error("Sync error:", err);
      setActionError(err.message || "Failed to fetch telemetry from Meta.");
    } finally {
      setSyncingId(null);
    }
  };

  if (ads.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center shadow-xs">
        <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 mx-auto flex items-center justify-center mb-3.5 border border-emerald-100">
          <Megaphone className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">
          No Click to WhatsApp Campaigns Yet
        </h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-5 leading-relaxed">
          Reach prospective customers on Facebook and Instagram and guide them straight into WhatsApp conversations.
          All conversations initiated from your ads include Meta’s official 72-hour zero-fee messaging window.
        </p>
        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 cursor-pointer transition-all active:scale-[0.98]"
        >
          <Plus className="w-4 h-4" /> Create First WhatsApp Campaign
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Action Notification Banners */}
      {actionError && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 shadow-2xs">
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{actionError}</span>
        </div>
      )}
      {actionSuccess && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          <span>{actionSuccess}</span>
        </div>
      )}

      {/* Main Table Container */}
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-3.5 px-4">Campaign & Creative</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4">Daily Budget</th>
                <th className="py-3.5 px-4">Conversations</th>
                <th className="py-3.5 px-4">Cost / Conv</th>
                <th className="py-3.5 px-4">Impressions / Spend</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {ads.map((ad) => {
                const insights = ad.cachedInsights || {};
                const isToggling = togglingId === ad.id;
                const isSyncing = syncingId === ad.id;
                const isActive = ad.status === "ACTIVE";

                // Meta Ads Manager external link
                const metaLink = adAccountId
                  ? `https://adsmanager.facebook.com/adsmanager/manage/ads?act=${adAccountId.replace("act_", "")}&selected_ad_ids=${ad.metaAdId}`
                  : `https://adsmanager.facebook.com/adsmanager/`;

                return (
                  <tr
                    key={ad.id}
                    className="hover:bg-slate-50/60 transition-colors"
                  >
                    {/* Campaign & Creative */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200 flex items-center justify-center">
                          {ad.mediaUrl ? (
                            <img
                              src={ad.mediaUrl}
                              alt={ad.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ImageIcon className="w-5 h-5 text-slate-400" />
                          )}
                        </div>
                        <div className="max-w-[220px]">
                          <span className="font-bold text-slate-900 block truncate">
                            {ad.name}
                          </span>
                          <span className="text-[11px] text-slate-500 block truncate">
                            {ad.headline || "No headline"}
                          </span>
                          <span className="text-[10px] text-emerald-700 font-mono block">
                            ID: {ad.metaAdId.slice(0, 14)}...
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Status Toggle Switch */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isToggling}
                          onClick={() => handleToggleStatus(ad)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                            isActive
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                              : "bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200"
                          } ${isToggling ? "opacity-50 cursor-wait" : "hover:scale-105 active:scale-95"}`}
                        >
                          {isActive ? (
                            <>
                              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                              ACTIVE
                            </>
                          ) : (
                            <>
                              <span className="w-2 h-2 rounded-full bg-slate-400" />
                              PAUSED
                            </>
                          )}
                        </button>
                      </div>
                    </td>

                    {/* Daily Budget */}
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-900">
                        ${((ad.dailyBudget || 2000) / 100).toFixed(2)}
                      </span>
                      <span className="text-[10px] text-slate-400 block">/ day</span>
                    </td>

                    {/* Conversations Started */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1.5 font-bold text-slate-900">
                        <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{insights.conversationsStarted ?? 0}</span>
                      </div>
                      <span className="text-[10px] text-slate-400 block">WhatsApp Chats</span>
                    </td>

                    {/* Cost per Conversation */}
                    <td className="py-3.5 px-4">
                      {insights.costPerConversation ? (
                        <span className="font-semibold text-slate-900">
                          ${insights.costPerConversation.toFixed(2)}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    {/* Impressions & Spend */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1 text-slate-700 font-medium">
                        <Eye className="w-3 h-3 text-slate-400" />
                        <span>{(insights.impressions || 0).toLocaleString()}</span>
                      </div>
                      <span className="text-[10px] text-slate-500 block">
                        Spend: ${(insights.spend || 0).toFixed(2)}
                      </span>
                    </td>

                    {/* Action buttons */}
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {/* Sync Telemetry */}
                        <button
                          type="button"
                          title="Sync real-time telemetry from Meta"
                          disabled={isSyncing}
                          onClick={() => handleSyncInsights(ad)}
                          className={`p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-emerald-700 transition-all cursor-pointer ${
                            isSyncing ? "animate-spin text-emerald-600" : ""
                          }`}
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                        </button>

                        {/* Open in Meta Ads Manager */}
                        <a
                          href={metaLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          title="Open in Meta Ads Manager"
                          className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600 hover:text-emerald-700 transition-all"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
