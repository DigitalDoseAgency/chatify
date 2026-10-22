"use client";

import React, { useState, useEffect, useMemo } from "react";
import { type MetaAd } from "@/lib/db/schema/meta-ads";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  ComposedChart,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  Legend as RechartsLegend,
  ReferenceLine,
} from "recharts";
import {
  Megaphone,
  CreditCard,
  MessageCircle,
  TrendingUp,
  Activity,
  Plus,
  Settings,
  RefreshCw,
  Layers,
  MousePointerClick,
  Palette,
  Users,
  ExternalLink,
  CheckCircle2,
  Copy,
  Check,
  ShieldCheck,
  ChevronRight,
  Target,
  Image as ImageIcon,
  Receipt,
  Sparkles,
  Phone,
  BarChart3,
  Filter,
  Search,
  Info,
  Pencil,
  Trash2,
} from "./icons";
import { MetaFullDetailsModal } from "./MetaFullDetailsModal";
import { EditAdModal } from "./EditAdModal";
import { DeleteAdModal } from "./DeleteAdModal";

import { type AdsTabId } from "./AdsNavTabs";
import {
  getCurrencySymbol,
  formatCurrencyAmount,
  formatBudgetFromCents,
  resolvePrimaryCurrency,
  calculateEstimatedConversationSavings,
} from "@/lib/meta/ads-currency";

function useIsMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  return mounted;
}

const CHART_PALETTE = [
  "#10b981", // Emerald
  "#0ea5e9", // Sky
  "#6366f1", // Indigo
  "#f59e0b", // Amber
  "#14b8a6", // Teal
  "#ec4899", // Pink
  "#8b5cf6", // Violet
  "#3b82f6", // Blue
];

interface CleanChartTooltipProps {
  active?: boolean;
  payload?: any[];
  label?: string;
  currencySymbol?: string;
}

function CleanChartTooltip({
  active,
  payload,
  label,
  currencySymbol = "$",
}: CleanChartTooltipProps) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-white text-slate-800 p-3 rounded-xl shadow-lg border border-slate-200/90 text-xs space-y-1.5 min-w-[170px] pointer-events-none">
      <p className="font-bold text-slate-800 border-b border-slate-100 pb-1 text-xs truncate max-w-[220px]">
        {label}
      </p>
      <div className="space-y-1 pt-0.5">
        {payload.map((entry: any, idx: number) => {
          const name = entry.name || "";
          const isCurrency =
            name.toLowerCase().includes("spend") ||
            name.toLowerCase().includes("cost");
          const val =
            typeof entry.value === "number"
              ? isCurrency
                ? `${currencySymbol}${entry.value.toFixed(2)}`
                : entry.value.toLocaleString()
              : entry.value;

          return (
            <div
              key={idx}
              className="flex items-center justify-between gap-3 text-[11px]"
            >
              <span className="flex items-center gap-1.5 text-slate-500 font-medium">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color || entry.fill }}
                />
                {name}:
              </span>
              <span className="font-mono font-bold text-slate-800">{val}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* =========================================================================
   1. OVERVIEW VIEW
   ========================================================================= */
export interface AdsOverviewViewProps {
  ads: MetaAd[];
  adAccountId?: string | null;
  facebookPageId?: string | null;
  isSyncing: boolean;
  onSyncFromMeta: () => void;
  onOpenSettings: () => void;
  onCreateAd: () => void;
  onNavigateTab: (tab: AdsTabId) => void;
}

export function AdsOverviewView({
  ads,
  adAccountId,
  facebookPageId,
  isSyncing,
  onSyncFromMeta,
  onOpenSettings,
  onCreateAd,
  onNavigateTab,
}: AdsOverviewViewProps) {
  const totalSpend = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.spend || 0),
    0,
  );
  const uniqueCampaignIds = new Set(
    ads.map((ad) => ad.metaCampaignId || ad.id),
  );
  const totalCampaignsCount = uniqueCampaignIds.size;
  const activeCampaignsCount = new Set(
    ads
      .filter((ad) => ad.status === "ACTIVE")
      .map((ad) => ad.metaCampaignId || ad.id),
  ).size;

  const totalConversations = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.conversationsStarted || 0),
    0,
  );
  const totalResults = ads.reduce(
    (acc, ad) =>
      acc +
      (ad.cachedInsights?.results !== undefined
        ? ad.cachedInsights.results
        : ad.cachedInsights?.conversationsStarted || 0),
    0,
  );
  const totalImpressions = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.impressions || 0),
    0,
  );
  const totalReach = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.reach || 0),
    0,
  );
  const avgCostPerResult =
    totalResults > 0
      ? (totalSpend / totalResults).toFixed(2)
      : totalConversations > 0
        ? (totalSpend / totalConversations).toFixed(2)
        : "0.00";
  const avgCostPerConv = avgCostPerResult;

  const primaryCurrency = resolvePrimaryCurrency(ads, "USD");
  const currencySymbol = getCurrencySymbol(primaryCurrency);

  // Estimated savings from Meta 72h zero-fee conversation window (avg ~$0.05 / ~₹4.50 per convo)
  const estimatedSavings = calculateEstimatedConversationSavings(
    totalConversations,
    primaryCurrency,
  );

  const recentAds = ads.slice(0, 5);
  const isMounted = useIsMounted();

  const overviewChartData = useMemo(() => {
    return ads.slice(0, 6).map((ad) => {
      const name = ad.name || "Ad Campaign";
      const shortName = name.length > 16 ? `${name.slice(0, 14)}…` : name;
      const conversations =
        ad.cachedInsights?.results !== undefined
          ? ad.cachedInsights.results
          : ad.cachedInsights?.conversationsStarted || 0;
      const spend = ad.cachedInsights?.spend || 0;
      return {
        name,
        shortName,
        conversations,
        spend,
      };
    });
  }, [ads]);

  return (
    <div className="space-y-6">
      {/* Top Banner Card */}
      <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <Megaphone className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-slate-800">
                  Meta Click to WhatsApp Ads
                </h2>
                {adAccountId && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    {adAccountId}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Automated Click-to-WhatsApp campaigns with 72-hour zero-fee
                conversation window.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncFromMeta}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-all shadow-2xs cursor-pointer disabled:opacity-60"
              title="Synchronize all campaigns from Meta Ads Manager"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-slate-500 ${
                  isSyncing ? "animate-spin text-emerald-600" : ""
                }`}
              />
              <span>{isSyncing ? "Syncing..." : "Sync from Meta"}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-all shadow-2xs cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-400" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={onCreateAd}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-md shadow-emerald-600/20 cursor-pointer transition-all active:scale-[0.98]"
            >
              <Plus className="w-4 h-4" /> Create Ad Campaign
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Active Campaigns */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block">
              Active Campaigns
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-slate-800">
                {activeCampaignsCount}
              </span>
              <span className="text-[11px] text-slate-400">
                / {totalCampaignsCount} total
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: Total Results / Conversations */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block">
              Total Results / Leads
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-extrabold text-slate-800">
                {totalResults.toLocaleString()}
              </span>
              <span className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md font-bold border border-emerald-200/60">
                100% Attributed
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Total Spend */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block">
              Total Spend
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-slate-800">
                {formatCurrencyAmount(totalSpend, primaryCurrency)}
              </span>
              <span className="text-[11px] text-slate-400">
                {primaryCurrency}
              </span>
            </div>
          </div>
        </div>

        {/* Card 4: Avg Cost / Result */}
        <div className="bg-white border border-slate-200/90 rounded-xl p-4 sm:p-5 shadow-xs flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0 border border-sky-100">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] uppercase tracking-wider font-semibold text-slate-400 block">
              Avg Cost / Result
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-slate-800">
                {formatCurrencyAmount(avgCostPerResult, primaryCurrency)}
              </span>
              <span className="text-[11px] text-slate-400">/ result</span>
            </div>
          </div>
        </div>
      </div>

      {/* 72-Hour Free Conversation Window Banner - Clean light theme */}
      <div className="rounded-xl bg-gradient-to-r from-emerald-50 via-teal-50/70 to-emerald-50 border border-emerald-200/90 text-slate-800 p-5 sm:p-6 shadow-xs relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1 max-w-xl">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Meta 72-Hour Free Window Policy
              </span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-800">
              Free Messaging for CTWA Leads
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              When users click your ad and message your WhatsApp Business
              Account, Meta does not charge any conversation fee for the first
              72 hours.
            </p>
          </div>
          <div className="bg-white border border-emerald-200/90 rounded-xl px-4 py-3 flex items-center gap-3 shrink-0 shadow-2xs">
            <div>
              <span className="text-[10px] uppercase font-semibold text-emerald-800 block">
                Estimated Messaging Fee Savings
              </span>
              <span className="text-lg font-extrabold text-emerald-700">
                ~
                {formatCurrencyAmount(estimatedSavings, primaryCurrency, {
                  showCode: true,
                })}
              </span>
            </div>
            <span className="text-xs bg-emerald-100 text-emerald-800 border border-emerald-300/80 px-2 py-0.5 rounded-full font-bold">
              Saved
            </span>
          </div>
        </div>
      </div>

      {/* Top Campaigns Performance Quick Chart */}
      {isMounted && overviewChartData.length > 0 && (
        <div className="bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-800">
                  Campaign Performance Overview
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Top campaigns by WhatsApp conversation results and spend.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab("insights")}
              className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer self-start sm:self-auto"
            >
              <span>Explore Detailed Analytics & Charts</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="h-64 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={overviewChartData}
                margin={{ top: 10, right: 10, left: -15, bottom: 25 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="#f1f5f9"
                  vertical={false}
                />
                <XAxis
                  dataKey="shortName"
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "#e2e8f0" }}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "#e2e8f0" }}
                />
                <RechartsTooltip
                  content={
                    <CleanChartTooltip currencySymbol={currencySymbol} />
                  }
                />
                <Bar
                  dataKey="conversations"
                  name="WhatsApp Chats"
                  fill="#10b981"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={44}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Recent Campaigns Section */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Recent Campaigns
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Quick view of your Click-to-WhatsApp ad campaigns.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab("campaigns")}
            className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:text-emerald-800 cursor-pointer"
          >
            <span>View All in Campaigns</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentAds.length === 0 ? (
          <div className="text-center py-8 border border-dashed border-slate-200 rounded-xl">
            <Megaphone className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-700">
              No campaigns found
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Create your first Click to WhatsApp ad campaign to get started.
            </p>
            <button
              type="button"
              onClick={onCreateAd}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Create Campaign
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[10px]">
                  <th className="pb-3 pl-2">Campaign Name</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Daily Budget</th>
                  <th className="pb-3">Total Spend</th>
                  <th className="pb-3 pr-2 text-right">Results</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentAds.map((ad) => (
                  <tr
                    key={ad.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3 pl-2 font-semibold text-slate-800">
                      {ad.name}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          ad.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {ad.status}
                      </span>
                    </td>
                    <td className="py-3 text-slate-600">
                      {ad.dailyBudget
                        ? `${formatBudgetFromCents(ad.dailyBudget, ad.currency)}/day`
                        : "—"}
                    </td>
                    <td className="py-3 font-semibold text-slate-800">
                      {formatCurrencyAmount(
                        ad.cachedInsights?.spend || 0,
                        ad.currency,
                      )}
                    </td>
                    <td className="py-3 pr-2 text-right font-bold text-emerald-700">
                      {(
                        ad.cachedInsights?.results ??
                        ad.cachedInsights?.conversationsStarted ??
                        0
                      ).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================================
   2. AD ACCOUNTS VIEW
   ========================================================================= */
export interface AdAccountsViewProps {
  adAccountId?: string | null;
  facebookPageId?: string | null;
  hasToken: boolean;
  businessName?: string;
  onSwitchAccount: () => void;
  onSyncFromMeta: () => void;
  isSyncing: boolean;
}

export function AdAccountsView({
  adAccountId,
  facebookPageId,
  hasToken,
  businessName = "Your Business",
  onSwitchAccount,
  onSyncFromMeta,
  isSyncing,
}: AdAccountsViewProps) {
  const [copied, setCopied] = useState(false);

  const copyId = () => {
    if (adAccountId) {
      navigator.clipboard.writeText(adAccountId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Account Details Card */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <CreditCard className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-800">
                  {businessName} Meta Ad Account
                </h3>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  Active
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Primary Meta Marketing API connection for Click-to-WhatsApp ad
                campaigns.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isSyncing}
              onClick={onSyncFromMeta}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-all cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-slate-500 ${isSyncing ? "animate-spin text-emerald-600" : ""}`}
              />
              <span>{isSyncing ? "Syncing..." : "Sync Account"}</span>
            </button>
            <button
              type="button"
              onClick={onSwitchAccount}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs cursor-pointer"
            >
              <span>Switch Ad Account</span>
            </button>
          </div>
        </div>

        {/* Account Details Table */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-6">
          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Ad Account ID
            </span>
            <div className="flex items-center gap-2">
              <span className="text-sm font-mono font-bold text-slate-800">
                {adAccountId || "Not Configured"}
              </span>
              {adAccountId && (
                <button
                  type="button"
                  onClick={copyId}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                  title="Copy ID"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Connected Facebook Page
            </span>
            <span className="text-sm font-bold text-slate-800">
              {facebookPageId
                ? `Page ID: ${facebookPageId}`
                : "Linked Page Ready"}
            </span>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Marketing Token Status
            </span>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span className="text-xs font-semibold text-emerald-700">
                Authenticated & Verified
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Permissions & Scopes Card */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-4">
        <h4 className="text-sm font-bold text-slate-800">
          Meta Marketing API Permissions & Scopes
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { scope: "ads_management", label: "Ads Management", active: true },
            { scope: "ads_read", label: "Ads Read Access", active: true },
            {
              scope: "pages_show_list",
              label: "Facebook Pages Access",
              active: true,
            },
            {
              scope: "whatsapp_business_messaging",
              label: "WhatsApp Messaging",
              active: true,
            },
          ].map((item) => (
            <div
              key={item.scope}
              className="p-3 rounded-xl border border-slate-100 bg-slate-50/70 flex items-center justify-between"
            >
              <div>
                <span className="text-xs font-bold text-slate-800 block">
                  {item.label}
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {item.scope}
                </span>
              </div>
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   3. AD SETS VIEW
   ========================================================================= */
export interface AdSetsViewProps {
  ads: MetaAd[];
  businessPhone?: string;
  onNavigateTab: (tab: AdsTabId) => void;
  onCreateAd: () => void;
}

export function AdSetsView({
  ads,
  businessPhone,
  onNavigateTab,
  onCreateAd,
}: AdSetsViewProps) {
  const [inspectingAd, setInspectingAd] = useState<MetaAd | null>(null);

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                Ad Sets ({ads.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Targeting demographics, budget allocation, optimization goals, and WhatsApp destination settings.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCreateAd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Ad Set
          </button>
        </div>

        {ads.length === 0 ? (
          <div className="text-center py-10">
            <Layers className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-700">
              No Ad Sets found
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Create an ad campaign to generate your first WhatsApp ad set.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[10px]">
                  <th className="pb-3 pl-2">Ad Set & IDs</th>
                  <th className="pb-3">Campaign</th>
                  <th className="pb-3">Destination & Goal</th>
                  <th className="pb-3">Demographic Targeting</th>
                  <th className="pb-3">Daily Budget</th>
                  <th className="pb-3">Spend / Results</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 pr-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ads.map((ad) => {
                  const insights = ad.cachedInsights || {};
                  const targeting = insights.targeting || {};
                  return (
                    <tr
                      key={ad.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 pl-2">
                        <button
                          type="button"
                          onClick={() => setInspectingAd(ad)}
                          className="font-bold text-slate-800 block truncate text-left hover:text-emerald-700 hover:underline cursor-pointer"
                        >
                          {insights.adSetName || `${ad.name} - Ad Set`}
                        </button>
                        <span className="font-mono text-[10px] text-slate-400 block mt-0.5">
                          ID: {ad.metaAdSetId}
                        </span>
                      </td>
                      <td className="py-3.5 text-slate-700 max-w-[140px] truncate" title={ad.name}>
                        {insights.campaignName || ad.name}
                      </td>
                      <td className="py-3.5">
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                            <Phone className="w-3 h-3 text-emerald-600" />
                            {insights.destinationType || "WHATSAPP"}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            Goal: {insights.optimizationGoal || "CONVERSATIONS"}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 text-slate-600 font-medium">
                        <div className="space-y-0.5">
                          <span className="font-semibold text-slate-800 block text-[11px]">
                            Age {targeting.age_min || 18}–{targeting.age_max || "65+"}
                          </span>
                          <span className="text-[10px] text-slate-400 block">
                            {targeting.geo_locations?.countries?.length
                              ? targeting.geo_locations.countries.join(", ")
                              : "India (IN)"}
                            {!targeting.genders || targeting.genders.length === 0
                              ? " • All genders"
                              : targeting.genders.map((g: number) => (g === 1 ? " • Men" : " • Women")).join("")}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 font-semibold text-slate-800">
                        {ad.dailyBudget
                          ? `${formatBudgetFromCents(ad.dailyBudget, ad.currency)}/day`
                          : "Default"}
                      </td>
                      <td className="py-3.5">
                        <div className="space-y-0.5">
                          <span className="font-bold text-slate-800 block">
                            {formatCurrencyAmount(insights.spend || 0, ad.currency)}
                          </span>
                          <span className="text-[10px] text-emerald-700 font-semibold block">
                            {(insights.conversationsStarted || 0).toLocaleString()} chats
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ad.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {ad.status}
                        </span>
                      </td>
                      <td className="py-3.5 pr-2 text-right">
                        <button
                          type="button"
                          onClick={() => setInspectingAd(ad)}
                          title="View Ad Set details"
                          className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-emerald-700 transition-all inline-flex items-center shadow-2xs cursor-pointer"
                        >
                          <Info className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Meta Full Details Modal */}
      <MetaFullDetailsModal
        isOpen={Boolean(inspectingAd)}
        onClose={() => setInspectingAd(null)}
        ad={inspectingAd}
        initialTab="adset"
      />
    </div>
  );
}

/* =========================================================================
   4. INDIVIDUAL ADS VIEW
   ========================================================================= */
export interface IndividualAdsViewProps {
  ads: MetaAd[];
  onCreateAd: () => void;
  onAdUpdated?: (updatedAd: MetaAd) => void;
  onAdDeleted?: (deletedId: string, campaignId?: string) => void;
}

export function IndividualAdsView({
  ads,
  onCreateAd,
  onAdUpdated,
  onAdDeleted,
}: IndividualAdsViewProps) {
  const [inspectingAd, setInspectingAd] = useState<MetaAd | null>(null);
  const [editingAd, setEditingAd] = useState<MetaAd | null>(null);
  const [deletingAd, setDeletingAd] = useState<MetaAd | null>(null);


  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <MousePointerClick className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                Ads ({ads.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Individual Click-to-WhatsApp ad units, creative copy, welcome experience, and live delivery performance.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCreateAd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Create Ad
          </button>
        </div>

        {ads.length === 0 ? (
          <div className="text-center py-10">
            <MousePointerClick className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-700">No Ads found</p>
            <p className="text-xs text-slate-400 mt-1">
              Create an ad campaign to see individual ad units here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto mt-4">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[10px]">
                  <th className="pb-3 pl-2">Ad Unit & IDs</th>
                  <th className="pb-3">Headline & CTA</th>
                  <th className="pb-3">WhatsApp Experience</th>
                  <th className="pb-3">Spend & Reach</th>
                  <th className="pb-3">Results & Cost/Chat</th>
                  <th className="pb-3">Quality Ranking</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 pr-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ads.map((ad) => {
                  const insights = ad.cachedInsights || {};
                  const isIcebreakers = ad.welcomeMessageType === "ice_breakers";
                  return (
                    <tr
                      key={ad.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3.5 pl-2">
                        <div className="flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setInspectingAd(ad)}
                            className="w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-slate-200 cursor-pointer hover:border-emerald-400 transition-colors"
                            title="Inspect full Meta ad details"
                          >
                            {ad.mediaUrl ? (
                              <img
                                src={ad.mediaUrl}
                                alt=""
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs">
                                WA
                              </div>
                            )}
                          </button>
                          <div>
                            <button
                              type="button"
                              onClick={() => setInspectingAd(ad)}
                              className="font-semibold text-slate-800 block truncate max-w-[180px] text-left hover:text-emerald-700 hover:underline cursor-pointer"
                              title={ad.name}
                            >
                              {ad.name}
                            </button>
                            <span className="text-[10px] font-mono text-slate-400 block">
                              Ad ID: {ad.metaAdId}
                            </span>
                            {insights.issuesInfo?.length ? (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-medium text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded mt-0.5 max-w-[180px] truncate"
                                title={
                                  insights.issuesInfo[0].error_message ||
                                  insights.issuesInfo[0].error_summary
                                }
                              >
                                ⚠️ {insights.issuesInfo[0].error_summary || "Review Issue"}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 max-w-[180px]">
                        <span className="text-slate-800 font-semibold block truncate" title={ad.headline || ""}>
                          {ad.headline || "Chat on WhatsApp"}
                        </span>
                        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60 inline-block mt-0.5">
                          {insights.ctaType || "WHATSAPP_MESSAGE"}
                        </span>
                      </td>
                      <td className="py-3.5 max-w-[170px]">
                        <span className="text-[11px] text-slate-600 font-medium block truncate">
                          {isIcebreakers ? "Interactive Icebreakers" : "Autofill Greeting"}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono block truncate" title={String(ad.welcomeMessageData?.autofill_text || "")}>
                          {(ad.welcomeMessageData?.autofill_text as string) || "Hi! I am interested in this."}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <span className="font-bold text-slate-800 block">
                          {formatCurrencyAmount(insights.spend || 0, ad.currency)}
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          {(insights.reach || 0).toLocaleString()} reach
                        </span>
                      </td>
                      <td className="py-3.5">
                        <span className="font-bold text-emerald-700 block">
                          {(insights.conversationsStarted || insights.results || 0).toLocaleString()} chats
                        </span>
                        <span className="text-[10px] text-slate-500 block">
                          {insights.costPerConversation
                            ? `${formatCurrencyAmount(insights.costPerConversation, ad.currency)} / chat`
                            : "—"}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                            insights.qualityRanking?.includes("ABOVE")
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : insights.qualityRanking?.includes("BELOW")
                              ? "bg-rose-50 text-rose-700 border border-rose-200"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {insights.qualityRanking || "AVERAGE"}
                        </span>
                      </td>
                      <td className="py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ad.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {ad.status}
                        </span>
                      </td>
                      <td className="py-3.5 pr-2 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {insights.previewShareableLink && (
                            <a
                              href={insights.previewShareableLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-all inline-flex items-center shadow-2xs"
                              title="View live ad preview on Facebook / Instagram"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          {/* Edit Ad */}
                          <button
                            type="button"
                            onClick={() => setEditingAd(ad)}
                            title="Edit ad copy, creative, and budget"
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-emerald-700 transition-all inline-flex items-center shadow-2xs cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          {/* Delete Ad */}
                          <button
                            type="button"
                            onClick={() => setDeletingAd(ad)}
                            title="Delete ad permanently from Meta"
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-all inline-flex items-center shadow-2xs cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setInspectingAd(ad)}
                            title="View ad details"
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 hover:text-emerald-700 transition-all inline-flex items-center shadow-2xs cursor-pointer"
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
        )}
      </div>

      {/* Meta Full Details Modal */}
      <MetaFullDetailsModal
        isOpen={Boolean(inspectingAd)}
        onClose={() => setInspectingAd(null)}
        ad={inspectingAd}
        initialTab="creative"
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
          onAdUpdated?.(updated);
        }}
      />

      {/* Delete Ad Modal */}
      <DeleteAdModal
        isOpen={Boolean(deletingAd)}
        onClose={() => setDeletingAd(null)}
        ad={deletingAd}
        onDeleted={(deletedId, campaignId) => {
          onAdDeleted?.(deletedId, campaignId);
        }}
        isCampaignLevel={false}
      />
    </div>

  );
}

/* =========================================================================
   5. CREATIVES VIEW
   ========================================================================= */
export interface CreativesViewProps {
  ads: MetaAd[];
  onCreateAd: () => void;
}

export function CreativesView({ ads, onCreateAd }: CreativesViewProps) {
  const [inspectingAd, setInspectingAd] = useState<MetaAd | null>(null);

  const creatives = ads.filter(
    (ad) => ad.mediaUrl || ad.headline || ad.primaryText,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                Ad Creatives Library ({creatives.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Media assets, headlines, primary copy, and WhatsApp call-to-action buttons.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCreateAd}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            <Plus className="w-4 h-4" /> New Creative
          </button>
        </div>

        {creatives.length === 0 ? (
          <div className="text-center py-10">
            <Palette className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-700">
              No Creatives yet
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Create an ad campaign to save ad creatives in your library.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 pt-6">
            {creatives.map((ad) => (
              <div
                key={ad.id}
                className="rounded-xl border border-slate-200/90 overflow-hidden bg-slate-50/50 hover:shadow-xs transition-shadow flex flex-col"
              >
                {/* Media Preview - Clean light background */}
                <div className="h-44 bg-slate-100/90 border-b border-slate-200/80 flex items-center justify-center relative overflow-hidden">
                  {ad.mediaUrl ? (
                    <img
                      src={ad.mediaUrl}
                      alt={ad.headline || "Ad Media"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center p-4">
                      <ImageIcon className="w-8 h-8 text-slate-400 mx-auto mb-1" />
                      <span className="text-[11px] text-slate-500 font-medium">
                        Click-to-WhatsApp Ad
                      </span>
                    </div>
                  )}
                  <span className="absolute top-2.5 right-2.5 text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/90 text-slate-700 border border-slate-200 shadow-2xs uppercase">
                    {ad.mediaType || "image"}
                  </span>
                </div>

                {/* Creative Copy Body */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3 bg-white">
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-emerald-700 block">
                      {ad.name}
                    </span>
                    <h4 className="text-xs font-bold text-slate-800 leading-snug line-clamp-2">
                      {ad.headline || "Chat with us on WhatsApp"}
                    </h4>
                    {ad.primaryText && (
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {ad.primaryText}
                      </p>
                    )}
                  </div>

                  {/* CTA & Actions */}
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200/60">
                      <Phone className="w-3 h-3 text-emerald-600" />
                      <span>{ad.cachedInsights?.ctaType || "WhatsApp"}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectingAd(ad)}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-emerald-700 px-2 py-1 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer transition-colors shadow-2xs"
                      title="View creative details and welcome message"
                    >
                      <Info className="w-3.5 h-3.5" />
                      <span>View Details</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Meta Full Details Modal */}
      <MetaFullDetailsModal
        isOpen={Boolean(inspectingAd)}
        onClose={() => setInspectingAd(null)}
        ad={inspectingAd}
        initialTab="creative"
      />
    </div>
  );
}

/* =========================================================================
   6. AUDIENCES VIEW
   ========================================================================= */
export interface AudiencesViewProps {
  ads: MetaAd[];
}

export function AudiencesView({ ads }: AudiencesViewProps) {
  const totalConversations = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.conversationsStarted || 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">
              WhatsApp Audiences & Targeting
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Audience segments derived from Click to WhatsApp interactions.
            </p>
          </div>
        </div>

        {/* Audience Segment Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-xl border border-slate-200/90 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                WhatsApp Inbound Leads
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                Active
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Users who initiated a chat through your Click-to-WhatsApp ads.
            </p>
            <div className="pt-2 text-xl font-extrabold text-slate-800">
              {totalConversations.toLocaleString()} contacts
            </div>
          </div>

          <div className="p-5 rounded-xl border border-slate-200/90 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                72-Hour Free Window Cohort
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                Zero Fees
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Contacts within Meta's 72-hour zero-fee conversation window.
            </p>
            <div className="pt-2 text-xl font-extrabold text-emerald-700">
              100% Attributed
            </div>
          </div>

          <div className="p-5 rounded-xl border border-slate-200/90 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Lookalike & Custom Audiences
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-700">
                Meta Sync
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Audience expansion configured via Meta Marketing API targeting.
            </p>
            <div className="pt-2 text-xs font-semibold text-slate-600">
              Synchronized with Ad Sets
            </div>
          </div>
        </div>

        {/* Targeting Info */}
        <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100 text-xs text-slate-700 space-y-1.5">
          <span className="font-bold text-emerald-900 block">
            Automatic Contact Synchronization
          </span>
          <p className="text-slate-600 text-[11px] leading-relaxed">
            Every lead who clicks your WhatsApp ad and sends an inbound message
            is automatically captured into your Chatify Contacts CRM with the
            attributed campaign tag.
          </p>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   7. INSIGHTS VIEW
   ========================================================================= */
export interface InsightsViewProps {
  ads: MetaAd[];
}

export function InsightsView({ ads }: InsightsViewProps) {
  const isMounted = useIsMounted();
  const [chartMetric, setChartMetric] = useState<
    "spend_conversations" | "impressions_reach" | "clicks_funnel"
  >("spend_conversations");
  const [searchQuery, setSearchQuery] = useState("");

  const totalSpend = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.spend || 0),
    0,
  );
  const totalConversations = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.conversationsStarted || 0),
    0,
  );
  const totalResults = ads.reduce(
    (acc, ad) =>
      acc +
      (ad.cachedInsights?.results !== undefined
        ? ad.cachedInsights.results
        : ad.cachedInsights?.conversationsStarted || 0),
    0,
  );
  const totalImpressions = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.impressions || 0),
    0,
  );
  const totalReach = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.reach || 0),
    0,
  );
  const totalLinkClicks = ads.reduce(
    (acc, ad) =>
      acc +
      (ad.cachedInsights?.inlineLinkClicks || ad.cachedInsights?.clicks || 0),
    0,
  );
  const avgCostPerResult =
    totalResults > 0
      ? (totalSpend / totalResults).toFixed(2)
      : totalConversations > 0
        ? (totalSpend / totalConversations).toFixed(2)
        : "0.00";
  const ctr =
    totalImpressions > 0
      ? ((totalLinkClicks / totalImpressions) * 100).toFixed(2)
      : "0.00";
  const chatRate =
    totalLinkClicks > 0
      ? ((totalResults / totalLinkClicks) * 100).toFixed(1)
      : "0.0";

  const primaryCurrency = resolvePrimaryCurrency(ads, "USD");
  const currencySymbol = getCurrencySymbol(primaryCurrency);

  // Map campaigns to chart dataset
  const campaignData = useMemo(() => {
    return ads.map((ad, idx) => {
      const name = ad.name || `Ad ${idx + 1}`;
      const shortName = name.length > 15 ? `${name.slice(0, 13)}…` : name;
      const spend = Number((ad.cachedInsights?.spend || 0).toFixed(2));
      const impressions = ad.cachedInsights?.impressions || 0;
      const reach = ad.cachedInsights?.reach || 0;
      const linkClicks =
        ad.cachedInsights?.inlineLinkClicks || ad.cachedInsights?.clicks || 0;
      const conversations =
        ad.cachedInsights?.results !== undefined
          ? ad.cachedInsights.results
          : ad.cachedInsights?.conversationsStarted || 0;
      const costPerConv = Number(
        ad.cachedInsights?.costPerResult ||
          (conversations > 0 && spend > 0
            ? (spend / conversations).toFixed(2)
            : 0),
      );

      return {
        id: ad.id,
        name,
        shortName,
        spend,
        impressions,
        reach,
        linkClicks,
        conversations,
        costPerConv,
      };
    });
  }, [ads]);

  // Donut chart dataset for campaign spend share
  const donutData = useMemo(() => {
    const list = campaignData.filter((c) => c.spend > 0).slice(0, 6);
    if (list.length === 0) return [];
    return list.map((c, idx) => ({
      name: c.shortName,
      fullName: c.name,
      value: c.spend,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
      percent: totalSpend > 0 ? ((c.spend / totalSpend) * 100).toFixed(1) : "0",
    }));
  }, [campaignData, totalSpend]);

  // Filter ads for the breakdown table
  const filteredAds = useMemo(() => {
    if (!searchQuery.trim()) return ads;
    const q = searchQuery.toLowerCase();
    return ads.filter(
      (ad) =>
        ad.name?.toLowerCase().includes(q) ||
        ad.metaCampaignId?.toLowerCase().includes(q) ||
        ad.metaAdId?.toLowerCase().includes(q),
    );
  }, [ads, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <TrendingUp className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg font-bold text-slate-800">
                  Campaign Analytics & Performance
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Live Meta Marketing Insights
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Real-time delivery statistics, acquisition funnels, and
                click-through performance across all active ad units.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* KPI Stat Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5">
        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Total Spend
          </span>
          <span className="text-xl font-black text-slate-800 mt-1 block">
            {formatCurrencyAmount(totalSpend, primaryCurrency)}
          </span>
          <span className="text-[10px] text-slate-400 mt-0.5 block">
            {primaryCurrency} Account
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            WhatsApp Chats
          </span>
          <span className="text-xl font-black text-emerald-700 mt-1 block">
            {totalResults.toLocaleString()}
          </span>
          <span className="text-[10px] text-emerald-600 font-semibold mt-0.5 block">
            Inbound Conversations
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Cost / WhatsApp Lead
          </span>
          <span className="text-xl font-black text-slate-800 mt-1 block">
            {formatCurrencyAmount(avgCostPerResult, primaryCurrency)}
          </span>
          <span className="text-[10px] text-slate-400 mt-0.5 block">
            Avg per conversation
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Link Clicks
          </span>
          <span className="text-xl font-black text-slate-800 mt-1 block">
            {totalLinkClicks.toLocaleString()}
          </span>
          <span className="text-[10px] text-sky-600 font-semibold mt-0.5 block">
            CTWA Button Taps
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Total Impressions
          </span>
          <span className="text-xl font-black text-slate-800 mt-1 block">
            {totalImpressions.toLocaleString()}
          </span>
          <span className="text-[10px] text-slate-400 mt-0.5 block">
            {totalReach.toLocaleString()} unique reach
          </span>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-xs">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
            Conversion Rate
          </span>
          <span className="text-xl font-black text-emerald-700 mt-1 block">
            {chatRate}%
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">
            {ctr}% CTR on ads
          </span>
        </div>
      </div>

      {/* Main Interactive Chart Section */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-800">
                Campaign Performance Analytics
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Compare spend, inbound chat volume, and engagement metrics across
              your campaigns.
            </p>
          </div>

          {/* Metric Switcher Segmented Control */}
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200/80 text-xs font-semibold self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setChartMetric("spend_conversations")}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                chartMetric === "spend_conversations"
                  ? "bg-white text-emerald-800 shadow-2xs font-bold border border-emerald-200/80"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              Spend vs. WhatsApp Chats
            </button>
            <button
              type="button"
              onClick={() => setChartMetric("impressions_reach")}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                chartMetric === "impressions_reach"
                  ? "bg-white text-slate-800 shadow-2xs font-bold border border-slate-200/80"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              Impressions & Reach
            </button>
            <button
              type="button"
              onClick={() => setChartMetric("clicks_funnel")}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-all ${
                chartMetric === "clicks_funnel"
                  ? "bg-white text-slate-800 shadow-2xs font-bold border border-slate-200/80"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              Clicks & Conversions
            </button>
          </div>
        </div>

        {/* Recharts Container */}
        {campaignData.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs">
            No campaign metrics available yet. Sync from Meta to view charts.
          </div>
        ) : !isMounted ? (
          <div className="h-72 w-full flex items-center justify-center text-xs text-slate-400">
            Loading charts...
          </div>
        ) : (
          <div className="h-72 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              {chartMetric === "spend_conversations" ? (
                <ComposedChart
                  data={campaignData}
                  margin={{ top: 10, right: 20, left: -10, bottom: 25 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#f1f5f9"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="shortName"
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis
                    yAxisId="left"
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                    tickFormatter={(val) => `${currencySymbol}${val}`}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fill: "#10b981", fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                  />
                  <RechartsTooltip
                    content={
                      <CleanChartTooltip currencySymbol={currencySymbol} />
                    }
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="spend"
                    name="Spend"
                    fill="#0ea5e9"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="conversations"
                    name="WhatsApp Chats"
                    stroke="#10b981"
                    strokeWidth={3}
                    dot={{
                      r: 4,
                      fill: "#10b981",
                      strokeWidth: 2,
                      stroke: "#ffffff",
                    }}
                  />
                </ComposedChart>
              ) : chartMetric === "impressions_reach" ? (
                <AreaChart
                  data={campaignData}
                  margin={{ top: 10, right: 20, left: -10, bottom: 25 }}
                >
                  <defs>
                    <linearGradient id="colorImp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.2} />
                      <stop
                        offset="95%"
                        stopColor="#0ea5e9"
                        stopOpacity={0.0}
                      />
                    </linearGradient>
                    <linearGradient id="colorReach" x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="5%"
                        stopColor="#10b981"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="95%"
                        stopColor="#10b981"
                        stopOpacity={0.0}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#f1f5f9"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="shortName"
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                  />
                  <RechartsTooltip
                    content={
                      <CleanChartTooltip currencySymbol={currencySymbol} />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="impressions"
                    name="Impressions"
                    stroke="#0ea5e9"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorImp)"
                  />
                  <Area
                    type="monotone"
                    dataKey="reach"
                    name="Reach"
                    stroke="#10b981"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorReach)"
                  />
                </AreaChart>
              ) : (
                <BarChart
                  data={campaignData}
                  margin={{ top: 10, right: 20, left: -10, bottom: 25 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#f1f5f9"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="shortName"
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis
                    tick={{ fill: "#64748b", fontSize: 11 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                  />
                  <RechartsTooltip
                    content={
                      <CleanChartTooltip currencySymbol={currencySymbol} />
                    }
                  />
                  <Bar
                    dataKey="linkClicks"
                    name="Link Clicks"
                    fill="#6366f1"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                  <Bar
                    dataKey="conversations"
                    name="WhatsApp Chats"
                    fill="#10b981"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={32}
                  />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Two-Column Analytics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Cost Efficiency per Campaign */}
        <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Cost Per WhatsApp Lead by Campaign
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Campaign acquisition efficiency vs. account average (
                {formatCurrencyAmount(avgCostPerResult, primaryCurrency)}).
              </p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Avg {formatCurrencyAmount(avgCostPerResult, primaryCurrency)}
            </span>
          </div>

          {!isMounted || campaignData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-400">
              No campaign efficiency data.
            </div>
          ) : (
            <div className="h-60 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={campaignData}
                  margin={{ top: 10, right: 10, left: -10, bottom: 25 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#f1f5f9"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="shortName"
                    tick={{ fill: "#64748b", fontSize: 10 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                    angle={-15}
                    textAnchor="end"
                  />
                  <YAxis
                    tick={{ fill: "#64748b", fontSize: 10 }}
                    tickLine={false}
                    axisLine={{ stroke: "#e2e8f0" }}
                    tickFormatter={(val) => `${currencySymbol}${val}`}
                  />
                  <ReferenceLine
                    y={Number(avgCostPerResult)}
                    stroke="#f59e0b"
                    strokeDasharray="4 4"
                    label={{
                      value: "Average",
                      fill: "#d97706",
                      fontSize: 10,
                      position: "top",
                    }}
                  />
                  <RechartsTooltip
                    content={
                      <CleanChartTooltip currencySymbol={currencySymbol} />
                    }
                  />
                  <Bar
                    dataKey="costPerConv"
                    name="Cost / Lead"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  >
                    {campaignData.map((entry, index) => {
                      const isEfficient =
                        entry.costPerConv <= Number(avgCostPerResult);
                      return (
                        <Cell
                          key={`cell-${index}`}
                          fill={isEfficient ? "#10b981" : "#f59e0b"}
                        />
                      );
                    })}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right Column: Spend Allocation Donut Chart */}
        <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Budget & Spend Allocation
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Share of investment across top campaigns.
              </p>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
              Total {formatCurrencyAmount(totalSpend, primaryCurrency)}
            </span>
          </div>

          {!isMounted || donutData.length === 0 ? (
            <div className="h-60 flex items-center justify-center text-xs text-slate-400">
              No spend recorded yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4 h-60">
              <div className="h-56 w-full relative flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={50}
                      outerRadius={75}
                      paddingAngle={3}
                    >
                      {donutData.map((entry, index) => (
                        <Cell key={`donut-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      content={
                        <CleanChartTooltip currencySymbol={currencySymbol} />
                      }
                    />
                  </PieChart>
                </ResponsiveContainer>
                {/* Center metric */}
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] uppercase font-bold text-slate-400">
                    Total
                  </span>
                  <span className="text-sm font-black text-slate-800">
                    {formatCurrencyAmount(totalSpend, primaryCurrency)}
                  </span>
                </div>
              </div>

              {/* Legend List */}
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {donutData.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span
                        className="text-slate-700 font-medium truncate"
                        title={item.fullName}
                      >
                        {item.name}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-slate-800 shrink-0">
                      {item.percent}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4-Stage WhatsApp Acquisition Funnel */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Click-to-WhatsApp Customer Acquisition Funnel
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              End-to-end journey from Meta feed impression to inbound WhatsApp
              chat.
            </p>
          </div>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 self-start sm:self-auto">
            {chatRate}% Overall Conversion
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 pt-2">
          {/* Stage 1: Impressions */}
          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600">
                1. Impressions
              </span>
              <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-slate-200 text-slate-700">
                100%
              </span>
            </div>
            <div className="text-xl font-extrabold text-slate-800">
              {totalImpressions.toLocaleString()}
            </div>
            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
              <div className="bg-slate-400 h-full rounded-full w-full" />
            </div>
            <p className="text-[10px] text-slate-500">
              Ad views across Facebook & Instagram
            </p>
          </div>

          {/* Stage 2: Unique Reach */}
          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600">
                2. Unique Reach
              </span>
              <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-sky-100 text-sky-800">
                {totalImpressions > 0
                  ? ((totalReach / totalImpressions) * 100).toFixed(0)
                  : 0}
                %
              </span>
            </div>
            <div className="text-xl font-extrabold text-slate-800">
              {totalReach.toLocaleString()}
            </div>
            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-sky-500 h-full rounded-full"
                style={{
                  width: `${Math.min(
                    100,
                    totalImpressions > 0
                      ? (totalReach / totalImpressions) * 100
                      : 0,
                  )}%`,
                }}
              />
            </div>
            <p className="text-[10px] text-slate-500">
              Unique prospective customers reached
            </p>
          </div>

          {/* Stage 3: Link Clicks */}
          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-600">
                3. Link Clicks
              </span>
              <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-indigo-100 text-indigo-800">
                {ctr}% CTR
              </span>
            </div>
            <div className="text-xl font-extrabold text-slate-800">
              {totalLinkClicks.toLocaleString()}
            </div>
            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-indigo-500 h-full rounded-full"
                style={{
                  width: `${Math.min(
                    100,
                    totalImpressions > 0
                      ? (totalLinkClicks / totalImpressions) * 100 * 5
                      : 0,
                  )}%`,
                }}
              />
            </div>
            <p className="text-[10px] text-slate-500">
              Taps on "Send WhatsApp Message" CTA
            </p>
          </div>

          {/* Stage 4: WhatsApp Chats */}
          <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-emerald-800">
                4. Inbound Chats
              </span>
              <span className="text-[10px] font-bold px-2 py-0.2 rounded-full bg-emerald-100 text-emerald-800">
                {chatRate}% Conv
              </span>
            </div>
            <div className="text-xl font-extrabold text-emerald-700">
              {totalResults.toLocaleString()}
            </div>
            <div className="w-full bg-emerald-200 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-emerald-600 h-full rounded-full"
                style={{
                  width: `${Math.min(
                    100,
                    totalLinkClicks > 0
                      ? (totalResults / totalLinkClicks) * 100
                      : 0,
                  )}%`,
                }}
              />
            </div>
            <p className="text-[10px] text-emerald-700 font-medium">
              Qualified chats inside 72h free window
            </p>
          </div>
        </div>
      </div>

      {/* Telemetry Breakdown Table */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-800">
              Campaign Performance Breakdown
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Granular metrics recorded directly from Meta Ads Manager.
            </p>
          </div>

          {/* Search Table Filter */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search campaigns..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>
        </div>

        {filteredAds.length === 0 ? (
          <div className="text-center py-10 border border-dashed border-slate-200 rounded-xl">
            <p className="text-xs font-semibold text-slate-700">
              No campaigns found
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {searchQuery
                ? "Try adjusting your search query."
                : "No campaign performance data available."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 font-semibold uppercase text-[10px]">
                  <th className="pb-3 pl-2">Campaign</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3">Impressions</th>
                  <th className="pb-3">Reach</th>
                  <th className="pb-3">Link Clicks</th>
                  <th className="pb-3">Spend</th>
                  <th className="pb-3">Results</th>
                  <th className="pb-3 pr-2 text-right">Cost / Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAds.map((ad) => {
                  const adSpend = ad.cachedInsights?.spend || 0;
                  const adConv = ad.cachedInsights?.conversationsStarted || 0;
                  const adResult =
                    ad.cachedInsights?.results !== undefined
                      ? ad.cachedInsights.results
                      : adConv;
                  const adCost = Number(
                    ad.cachedInsights?.costPerResult ||
                      (adResult > 0 && adSpend > 0
                        ? (adSpend / adResult).toFixed(2)
                        : ad.cachedInsights?.costPerConversation || "0.00"),
                  );
                  const adLinkClicks =
                    ad.cachedInsights?.inlineLinkClicks ||
                    ad.cachedInsights?.clicks ||
                    0;
                  return (
                    <tr
                      key={ad.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 pl-2">
                        <span
                          className="font-semibold text-slate-800 block truncate max-w-[200px]"
                          title={ad.name}
                        >
                          {ad.name}
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">
                          {ad.metaCampaignId || ad.metaAdId}
                        </span>
                      </td>
                      <td className="py-3">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ad.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {ad.status}
                        </span>
                      </td>
                      <td className="py-3 text-slate-600">
                        {(ad.cachedInsights?.impressions || 0).toLocaleString()}
                      </td>
                      <td className="py-3 text-slate-600">
                        {(ad.cachedInsights?.reach || 0).toLocaleString()}
                      </td>
                      <td className="py-3 text-slate-600 font-medium">
                        {adLinkClicks.toLocaleString()}
                      </td>
                      <td className="py-3 font-semibold text-slate-800">
                        {formatCurrencyAmount(
                          adSpend,
                          ad.currency || primaryCurrency,
                        )}
                      </td>
                      <td className="py-3 font-bold text-emerald-700">
                        {adResult.toLocaleString()}
                      </td>
                      <td className="py-3 pr-2 text-right font-semibold text-slate-700">
                        {formatCurrencyAmount(
                          adCost,
                          ad.currency || primaryCurrency,
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* =========================================================================
   8. BILLING VIEW
   ========================================================================= */
export interface BillingViewProps {
  ads: MetaAd[];
  adAccountId?: string | null;
}

export function BillingView({ ads, adAccountId }: BillingViewProps) {
  const totalSpend = ads.reduce(
    (acc, ad) => acc + (ad.cachedInsights?.spend || 0),
    0,
  );

  const primaryCurrency = resolvePrimaryCurrency(ads, "USD");
  const currencySymbol = getCurrencySymbol(primaryCurrency);

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-100">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                Meta Ads Spend & Billing
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Spend tracking and payment status on connected Meta Ad Account.
              </p>
            </div>
          </div>

          <a
            href="https://adsmanager.facebook.com/adsmanager/billing"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-all cursor-pointer"
          >
            <span>Open Meta Ads Billing</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </a>
        </div>

        {/* Spend Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-5 rounded-xl bg-slate-50/70 border border-slate-100 space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Cumulative Ad Spend
            </span>
            <span className="text-2xl font-black text-slate-800">
              {formatCurrencyAmount(totalSpend, primaryCurrency, {
                showCode: true,
              })}
            </span>
          </div>

          <div className="p-5 rounded-xl bg-slate-50/70 border border-slate-100 space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Meta Billing Account ID
            </span>
            <span className="text-sm font-mono font-bold text-slate-800">
              {adAccountId || "Not Configured"}
            </span>
          </div>

          <div className="p-5 rounded-xl bg-slate-50/70 border border-slate-100 space-y-1">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
              Payment Method Standing
            </span>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span className="text-xs font-semibold text-emerald-700">
                Direct Meta Billing Active
              </span>
            </div>
          </div>
        </div>

        {/* Spend by Campaign */}
        <div className="space-y-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Spend Allocation by Campaign
          </h4>
          <div className="divide-y divide-slate-100 border-t border-slate-100">
            {ads.map((ad) => (
              <div
                key={ad.id}
                className="py-3 flex items-center justify-between text-xs"
              >
                <span className="font-semibold text-slate-800">{ad.name}</span>
                <span className="font-bold text-slate-800">
                  {formatCurrencyAmount(
                    ad.cachedInsights?.spend || 0,
                    ad.currency || primaryCurrency,
                    { showCode: true },
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* =========================================================================
   9. SETTINGS VIEW
   ========================================================================= */
export interface AdsSettingsViewProps {
  adAccountId?: string | null;
  facebookPageId?: string | null;
  isWhatsAppConnected: boolean;
  onOpenSettingsModal: () => void;
  onSwitchAccount: () => void;
  onDisconnected: () => void;
}

export function AdsSettingsView({
  adAccountId,
  facebookPageId,
  isWhatsAppConnected,
  onOpenSettingsModal,
  onSwitchAccount,
  onDisconnected,
}: AdsSettingsViewProps) {
  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200/90 p-6 shadow-xs space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 border border-slate-200">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">
              Meta Ads Configurations
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Account bindings, Conversions API, and WhatsApp integration
              settings.
            </p>
          </div>
        </div>

        <div className="space-y-4 max-w-2xl">
          <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/70">
            <div>
              <span className="text-xs font-bold text-slate-800 block">
                Meta Ad Account
              </span>
              <span className="text-xs font-mono text-slate-500">
                {adAccountId || "None selected"}
              </span>
            </div>
            <button
              type="button"
              onClick={onSwitchAccount}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Switch Account
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/70">
            <div>
              <span className="text-xs font-bold text-slate-800 block">
                Facebook Page Binding
              </span>
              <span className="text-xs font-mono text-slate-500">
                {facebookPageId ? `ID: ${facebookPageId}` : "Configured"}
              </span>
            </div>
            <button
              type="button"
              onClick={onSwitchAccount}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              Change Page
            </button>
          </div>

          <div className="flex items-center justify-between p-4 rounded-xl border border-slate-100 bg-slate-50/70">
            <div>
              <span className="text-xs font-bold text-slate-800 block">
                WhatsApp Business Connection
              </span>
              <span className="text-xs text-slate-500">
                {isWhatsAppConnected ? "Connected and active" : "Not connected"}
              </span>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                isWhatsAppConnected
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {isWhatsAppConnected ? "Ready" : "Disconnected"}
            </span>
          </div>

          <div className="pt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenSettingsModal}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
            >
              Open Advanced Modal Settings
            </button>
            <button
              type="button"
              onClick={onDisconnected}
              className="px-4 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-bold cursor-pointer"
            >
              Disconnect Meta Ads
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
