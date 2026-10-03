"use client";

import React from "react";
import {
  LayoutDashboard,
  Megaphone,
  Layers,
  MousePointerClick,
  Palette,
  Users,
  TrendingUp,
  CreditCard,
  Settings,
} from "./icons";

export type AdsTabId =
  | "overview"
  | "campaigns"
  | "ad-sets"
  | "ads"
  | "creatives"
  | "audiences"
  | "insights"
  | "billing"
  | "settings";

export interface AdsNavTabsProps {
  activeTab: AdsTabId;
  onSelectTab: (tab: AdsTabId) => void;
  campaignsCount?: number;
  adSetsCount?: number;
  adsCount?: number;
  creativesCount?: number;
}

export function AdsNavTabs({
  activeTab,
  onSelectTab,
  campaignsCount = 0,
  adSetsCount = 0,
  adsCount = 0,
  creativesCount = 0,
}: AdsNavTabsProps) {
  const tabs: Array<{
    id: AdsTabId;
    label: string;
    icon: React.ReactNode;
    badge?: string | number;
  }> = [
    {
      id: "overview",
      label: "Overview",
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
    },
    {
      id: "campaigns",
      label: "Campaigns",
      icon: <Megaphone className="w-4 h-4 shrink-0" />,
      badge: campaignsCount > 0 ? campaignsCount : undefined,
    },
    {
      id: "ad-sets",
      label: "Ad Sets",
      icon: <Layers className="w-4 h-4 shrink-0" />,
      badge: adSetsCount > 0 ? adSetsCount : undefined,
    },
    {
      id: "ads",
      label: "Ads",
      icon: <MousePointerClick className="w-4 h-4 shrink-0" />,
      badge: adsCount > 0 ? adsCount : undefined,
    },
    {
      id: "creatives",
      label: "Creatives",
      icon: <Palette className="w-4 h-4 shrink-0" />,
      badge: creativesCount > 0 ? creativesCount : undefined,
    },
    {
      id: "audiences",
      label: "Audiences",
      icon: <Users className="w-4 h-4 shrink-0" />,
    },
    {
      id: "insights",
      label: "Insights",
      icon: <TrendingUp className="w-4 h-4 shrink-0" />,
    },
    {
      id: "billing",
      label: "Billing",
      icon: <CreditCard className="w-4 h-4 shrink-0" />,
    },
    {
      id: "settings",
      label: "Settings",
      icon: <Settings className="w-4 h-4 shrink-0" />,
    },
  ];

  return (
    <div className="w-full bg-white border border-slate-200/90 rounded-2xl p-1.5 shadow-2xs overflow-x-auto scrollbar-none">
      <nav className="flex items-center gap-1.5 min-w-max" aria-label="Ads navigation tabs">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${
                isActive
                  ? "bg-emerald-600 text-white shadow-xs font-bold"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/90 font-medium"
              }`}
            >
              <span className={isActive ? "text-white" : "text-slate-400"}>
                {tab.icon}
              </span>
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold font-mono transition-colors ${
                    isActive
                      ? "bg-white/20 text-white"
                      : "bg-slate-100 text-slate-600 border border-slate-200/60"
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
