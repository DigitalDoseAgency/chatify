"use client";

import React from "react";
import { useAdmin } from "@/components/admin/AdminContext";

export default function PlatformTelemetryPage() {
  const { usersList, metrics } = useAdmin();

  const businessCount = usersList.filter((u) => u.role === "business").length;
  const standardUsersCount = usersList.filter((u) => u.role === "user").length;
  const adminCount = usersList.filter((u) => u.role === "admin").length;

  const connectedCount = usersList.filter((u) => u.isWhatsAppConnected).length;
  const metaAdsCount = usersList.filter((u) => u.hasMetaAdsToken || u.adAccountId).length;
  const cartEnabledCount = usersList.filter((u) => u.isCartEnabled).length;
  const catalogVisibleCount = usersList.filter((u) => u.isCatalogVisible).length;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Platform Telemetry & Metrics
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time aggregate tenant audience reach, broadcast throughput, and feature adoption breakdown.
          </p>
        </div>
      </div>

      {/* 3 Core Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-2">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
            Total Audience Reach
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.totalContacts.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 font-medium">contacts</span>
          </div>
          <p className="text-xs text-slate-500 pt-1 leading-relaxed">
            Aggregate customer telephone records stored across all tenant databases.
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-2">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
            Broadcast Campaigns
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.totalCampaigns.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 font-medium">campaigns</span>
          </div>
          <p className="text-xs text-slate-500 pt-1 leading-relaxed">
            Total template marketing and transactional campaigns executed.
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-2">
          <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
            Avg. Density / Tenant
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {businessCount > 0
                ? Math.round(metrics.totalContacts / businessCount).toLocaleString()
                : 0}
            </span>
            <span className="text-xs text-slate-400 font-medium">contacts/business</span>
          </div>
          <p className="text-xs text-slate-500 pt-1 leading-relaxed">
            Average contact list volume per registered business workspace.
          </p>
        </div>
      </div>

      {/* Role Distribution Summary */}
      <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div>
          <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-900">
            Tenant Role Distribution
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Active permissions split across administrative tiers
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
          <div className="p-4 rounded-lg bg-blue-50/50 border border-blue-200/50">
            <span className="text-xs font-semibold text-blue-700 block">Business Tenants</span>
            <span className="text-2xl font-bold tracking-tight text-slate-900 mt-1 block tabular-nums">
              {businessCount}
            </span>
            <span className="text-[10px] text-slate-400 mt-1 block">
              {metrics.total > 0 ? `${Math.round((businessCount / metrics.total) * 100)}% of accounts` : "0%"}
            </span>
          </div>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/60">
            <span className="text-xs font-semibold text-slate-700 block">Agents & Operators</span>
            <span className="text-2xl font-bold tracking-tight text-slate-900 mt-1 block tabular-nums">
              {standardUsersCount}
            </span>
            <span className="text-[10px] text-slate-400 mt-1 block">
              {metrics.total > 0 ? `${Math.round((standardUsersCount / metrics.total) * 100)}% of accounts` : "0%"}
            </span>
          </div>
          <div className="p-4 rounded-lg bg-purple-50/50 border border-purple-200/50">
            <span className="text-xs font-semibold text-purple-700 block">Super Admins</span>
            <span className="text-2xl font-bold tracking-tight text-slate-900 mt-1 block tabular-nums">
              {adminCount}
            </span>
            <span className="text-[10px] text-slate-400 mt-1 block">
              {metrics.total > 0 ? `${Math.round((adminCount / metrics.total) * 100)}% of accounts` : "0%"}
            </span>
          </div>
        </div>
      </div>

      {/* Feature Adoption Breakdown */}
      <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div>
          <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-900">
            Meta Feature Adoption Breakdown
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Key integrations configured across the tenant base
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
            <span className="text-[10px] text-slate-500 font-semibold uppercase block">WABA Connected</span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-xl font-bold text-slate-900 tabular-nums">{connectedCount}</span>
              <span className="text-xs text-emerald-600 font-semibold">{metrics.connectionRate}%</span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
            <span className="text-[10px] text-slate-500 font-semibold uppercase block">Meta Ads / CAPI</span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-xl font-bold text-slate-900 tabular-nums">{metaAdsCount}</span>
              <span className="text-xs text-blue-600 font-semibold">
                {metrics.total > 0 ? `${Math.round((metaAdsCount / metrics.total) * 100)}%` : "0%"}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
            <span className="text-[10px] text-slate-500 font-semibold uppercase block">In-Chat Cart</span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-xl font-bold text-slate-900 tabular-nums">{cartEnabledCount}</span>
              <span className="text-xs text-slate-600 font-semibold">
                {metrics.total > 0 ? `${Math.round((cartEnabledCount / metrics.total) * 100)}%` : "0%"}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
            <span className="text-[10px] text-slate-500 font-semibold uppercase block">Catalogs Active</span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-xl font-bold text-slate-900 tabular-nums">{catalogVisibleCount}</span>
              <span className="text-xs text-slate-600 font-semibold">
                {metrics.total > 0 ? `${Math.round((catalogVisibleCount / metrics.total) * 100)}%` : "0%"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
