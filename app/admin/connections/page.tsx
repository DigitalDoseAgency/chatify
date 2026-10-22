"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useAdmin } from "@/components/admin/AdminContext";
import { CopyIconButton, IconSearch, IconMessageSquare, IconMegaphone } from "@/components/admin/AdminShell";
import { formatMessagingTier } from "@/lib/meta/constants";

export default function WabaMetaAdsPage() {
  const { usersList, metrics, copiedField, handleCopy } = useAdmin();
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "waba" | "ads" | "commerce">("all");

  const connectedUsers = useMemo(() => {
    return usersList.filter((u) => {
      // Filter type
      if (filterType === "waba" && !u.isWhatsAppConnected) return false;
      if (filterType === "ads" && !u.adAccountId && !u.hasMetaAdsToken) return false;
      if (filterType === "commerce" && !u.isCartEnabled && !u.isCatalogVisible) return false;

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = u.username?.toLowerCase().includes(q);
        const matchesEmail = u.email?.toLowerCase().includes(q);
        const matchesWaba = u.wabaId?.toLowerCase().includes(q);
        const matchesPhone = u.phoneNumberId?.toLowerCase().includes(q);
        const matchesAd = u.adAccountId?.toLowerCase().includes(q);
        const matchesPage = u.facebookPageId?.toLowerCase().includes(q);
        if (!matchesName && !matchesEmail && !matchesWaba && !matchesPhone && !matchesAd && !matchesPage) {
          return false;
        }
      }

      return true;
    });
  }, [usersList, searchQuery, filterType]);

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Page Header (Clean Enterprise Setup) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            WABA & Meta Ads Integrations
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor WhatsApp Business API numbers, catalog sync statuses, and Meta Marketing API tokens across tenants.
          </p>
        </div>
      </div>

      {/* 3 Metric Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block">
              Connected WhatsApp Numbers
            </span>
            <IconMessageSquare className="w-4 h-4 text-emerald-600" />
          </div>
          <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.connected}
          </span>
          <p className="text-[11px] text-slate-400 mt-1">
            Active Phone Number & WABA IDs
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block">
              Meta Marketing API Tenants
            </span>
            <IconMegaphone className="w-4 h-4 text-blue-600" />
          </div>
          <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.withMetaAds}
          </span>
          <p className="text-[11px] text-slate-400 mt-1">
            Configured for Click-to-WhatsApp ads
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block">
              Platform Adoption Rate
            </span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
              Active
            </span>
          </div>
          <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.connectionRate}%
          </span>
          <p className="text-[11px] text-slate-400 mt-1">
            Of tenants connected to WhatsApp Cloud API
          </p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 items-center justify-between">
        <div className="w-full sm:w-80 relative">
          <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search WABA, Phone ID, Ad Account, or business..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium placeholder:text-slate-400 outline-none focus:bg-white focus:ring-1 focus:ring-slate-400 focus:border-slate-400 transition"
          />
        </div>

        <div className="flex items-center gap-1.5 self-start sm:self-auto overflow-x-auto w-full sm:w-auto">
          {[
            { id: "all", label: "All Integrations" },
            { id: "waba", label: "WABA Linked" },
            { id: "ads", label: "Meta Ads Active" },
            { id: "commerce", label: "Commerce Enabled" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer shrink-0 ${
                filterType === tab.id
                  ? "bg-[#008069] text-white font-semibold shadow-2xs"
                  : "bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200/70"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Connections Detail Table */}
      <div className="rounded-xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-900">
              Tenant WhatsApp & Meta Cloud Credentials
            </h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Live credential bindings, messaging limits, and commerce visibility settings
            </p>
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Showing {connectedUsers.length} of {usersList.length} Tenants
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Business User</th>
                <th className="px-4 py-3">WABA ID</th>
                <th className="px-4 py-3">Phone Number ID</th>
                <th className="px-4 py-3">Messaging Tier</th>
                <th className="px-4 py-3">Ad Account ID</th>
                <th className="px-4 py-3">Commerce Settings</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {connectedUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    No matching WhatsApp or Meta Ads credentials found.
                  </td>
                </tr>
              ) : (
                connectedUsers.map((u) => {
                  const tierInfo = formatMessagingTier(u.messageLimitByMeta);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-semibold text-slate-900 block truncate max-w-[160px]">
                          {u.username || u.email}
                        </span>
                        <span className="text-[11px] text-slate-400 block truncate font-mono max-w-[160px]">
                          {u.email}
                        </span>
                      </td>

                      <td className="px-4 py-3 font-mono text-[11px]">
                        {u.wabaId ? (
                          <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200/60 px-1.5 py-0.5 rounded">
                            <span className="text-slate-700">{u.wabaId}</span>
                            <CopyIconButton
                              text={u.wabaId}
                              label={`WABA-${u.id}`}
                              copiedField={copiedField}
                              onCopy={handleCopy}
                            />
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3 font-mono text-[11px]">
                        {u.phoneNumberId ? (
                          <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200/60 px-1.5 py-0.5 rounded">
                            <span className="text-slate-700">{u.phoneNumberId}</span>
                            <CopyIconButton
                              text={u.phoneNumberId}
                              label={`Phone-${u.id}`}
                              copiedField={copiedField}
                              onCopy={handleCopy}
                            />
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {u.isWhatsAppConnected ? (
                          <div className="flex items-center gap-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60 font-mono">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              {tierInfo.display}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 font-mono text-[11px]">Not Connected</span>
                        )}
                      </td>

                      <td className="px-4 py-3 font-mono text-[11px]">
                        {u.adAccountId ? (
                          <div className="inline-flex items-center gap-1 bg-blue-50 border border-blue-200/60 px-1.5 py-0.5 rounded text-blue-800 font-medium">
                            <span>{u.adAccountId}</span>
                            <CopyIconButton
                              text={u.adAccountId}
                              label={`AdAccount-${u.id}`}
                              copiedField={copiedField}
                              onCopy={handleCopy}
                            />
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                              u.isCartEnabled
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                                : "bg-slate-50 text-slate-400 border-slate-200/60"
                            }`}
                          >
                            Cart: {u.isCartEnabled ? "ON" : "OFF"}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                              u.isCatalogVisible
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                                : "bg-slate-50 text-slate-400 border-slate-200/60"
                            }`}
                          >
                            Catalog: {u.isCatalogVisible ? "ON" : "OFF"}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3 text-right">
                        <Link
                          href={`/admin/users/${u.id}`}
                          className="px-2.5 py-1 rounded-md border border-slate-200/80 hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer shadow-2xs inline-flex items-center"
                        >
                          View Details
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
