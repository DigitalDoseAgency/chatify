"use client";

import React, { useState } from "react";
import { type MetaCatalog, type MetaCommerceSettings } from "@/lib/meta/catalog";

interface CatalogSwitcherBarProps {
  catalogs: MetaCatalog[];
  selectedCatalogId: string | null;
  activeCatalogId: string | null;
  hasCatalogPermission: boolean;
  commerceSettings: MetaCommerceSettings;
  businessId?: string | null;
  productCount?: number;
  onSelectCatalog: (catalogId: string) => void;
  onRequestSwitch: (targetCatalog: MetaCatalog) => void;
  onOpenManageModal: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onToggleCommerceSetting: (setting: keyof MetaCommerceSettings, value: boolean) => Promise<void>;
}

export function CatalogSwitcherBar({
  catalogs,
  selectedCatalogId,
  activeCatalogId,
  hasCatalogPermission,
  commerceSettings,
  businessId,
  productCount = 0,
  onSelectCatalog,
  onRequestSwitch,
  onOpenManageModal,
  onRefresh,
  isRefreshing,
  onToggleCommerceSetting,
}: CatalogSwitcherBarProps) {
  const [isUpdatingSettings, setIsUpdatingSettings] = useState(false);

  const selectedCatalog = catalogs.find((c) => c.id === selectedCatalogId) || catalogs[0] || null;
  const isSelectedActive = selectedCatalog?.id === activeCatalogId;

  async function handleToggle(setting: keyof MetaCommerceSettings) {
    setIsUpdatingSettings(true);
    try {
      await onToggleCommerceSetting(setting, !commerceSettings[setting]);
    } catch (err: any) {
      alert(err.message || "Failed to update commerce settings");
    } finally {
      setIsUpdatingSettings(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Scope Warning Banner if missing catalog_management */}
      {!hasCatalogPermission && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-3.5 rounded-lg border border-amber-200 bg-amber-50 text-amber-900 gap-3 shadow-2xs">
          <div className="flex items-center gap-2.5">
            <svg className="w-5 h-5 text-amber-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
            <p className="text-xs">
              <strong className="font-semibold">Catalog Permissions Needed:</strong> Your connected WhatsApp Business account lacks the <code className="px-1 py-0.5 rounded-sm bg-amber-100 font-mono text-[11px]">catalog_management</code> permission required for inventory updates.
            </p>
          </div>
          <a
            href="/dashboard?reconnect=true"
            className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-700 transition-colors shrink-0 shadow-2xs"
          >
            Re-authorize WhatsApp
          </a>
        </div>
      )}

      {/* First Section: Catalog Name & Manage Catalog Header Card */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-5">
        {/* Top Row: Catalog Title, Badges & Action Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          {/* Left: Catalog Name & Identifiers */}
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-emerald-50 border border-emerald-200/80 text-[#008069] flex items-center justify-center shrink-0 shadow-2xs">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
                  {selectedCatalog?.name || "WhatsApp Catalog"}
                </h1>
                {isSelectedActive ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Active WhatsApp Storefront
                  </span>
                ) : selectedCatalog ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 text-xs font-medium rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                    Secondary Catalog
                  </span>
                ) : null}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                {selectedCatalog && (
                  <span className="font-mono text-[11px] text-slate-600 bg-slate-50 px-2 py-0.5 rounded border border-slate-200">
                    ID: {selectedCatalog.id}
                  </span>
                )}
                {businessId && (
                  <span className="text-slate-400 text-xs">
                    • Portfolio ID: {businessId}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right: Switcher, Set Storefront, Manage Catalogs, and Sync */}
          <div className="flex items-center gap-2.5 flex-wrap sm:flex-nowrap">
            {/* Catalog Switcher Dropdown */}
            <div className="relative">
              <select
                value={selectedCatalogId || ""}
                onChange={(e) => onSelectCatalog(e.target.value)}
                className="appearance-none pl-3 pr-8 py-2 text-xs font-semibold rounded-lg border border-slate-200 bg-white text-slate-800 hover:border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors cursor-pointer shadow-2xs"
              >
                {catalogs.map((catalog) => (
                  <option key={catalog.id} value={catalog.id}>
                    {catalog.name} {catalog.id === activeCatalogId ? "★ (Active)" : ""}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-400">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                </svg>
              </div>
            </div>

            {/* Set as Storefront Button (if secondary) */}
            {!isSelectedActive && selectedCatalog && (
              <button
                type="button"
                onClick={() => onRequestSwitch(selectedCatalog)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-white bg-[#008069] hover:bg-[#006e5a] transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
                <span>Set as Storefront</span>
              </button>
            )}

            {/* Manage Catalogs Button - Prominent in first section */}
            <button
              type="button"
              onClick={onOpenManageModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-[#008069] hover:bg-[#006e5a] rounded-lg transition-colors shadow-2xs cursor-pointer whitespace-nowrap"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span>Manage Catalogs</span>
            </button>

            {/* Sync Storefront Button */}
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors disabled:opacity-50 cursor-pointer shadow-2xs whitespace-nowrap"
              title="Sync latest catalogs and settings from WhatsApp Business"
            >
              <svg
                className={`w-3.5 h-3.5 text-slate-500 ${isRefreshing ? "animate-spin text-emerald-600" : ""}`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>{isRefreshing ? "Syncing..." : "Sync"}</span>
            </button>
          </div>
        </div>

        {/* Bottom Strip: 3 Key Metric Cards & Quick Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Metric 1: Total Products */}
          <div className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Total Products
              </span>
              <span className="text-xl font-bold text-slate-800 tracking-tight mt-0.5 block">
                {productCount}
              </span>
              <span className="text-[11px] text-slate-400">In this catalog</span>
            </div>
            <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 text-slate-500 flex items-center justify-center">
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
              </svg>
            </div>
          </div>

          {/* Metric 2: Storefront Visibility */}
          <div className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Storefront Visibility
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`text-sm font-bold ${
                    commerceSettings.is_catalog_visible ? "text-emerald-700" : "text-slate-500"
                  }`}
                >
                  {commerceSettings.is_catalog_visible ? "Visible in Profile" : "Hidden"}
                </span>
              </div>
              <span className="text-[11px] text-slate-400">Shopping bag icon in chat</span>
            </div>
            <button
              type="button"
              onClick={() => handleToggle("is_catalog_visible")}
              disabled={isUpdatingSettings}
              title="Toggle whether catalog bag icon is shown in WhatsApp profile"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                commerceSettings.is_catalog_visible
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  commerceSettings.is_catalog_visible ? "bg-emerald-500" : "bg-slate-300"
                }`}
              />
              <span>{commerceSettings.is_catalog_visible ? "Turn Off" : "Turn On"}</span>
            </button>
          </div>

          {/* Metric 3: In-Chat Shopping Cart */}
          <div className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200/80 flex items-center justify-between">
            <div>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider block">
                Shopping Cart
              </span>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span
                  className={`text-sm font-bold ${
                    commerceSettings.is_cart_enabled ? "text-emerald-700" : "text-slate-500"
                  }`}
                >
                  {commerceSettings.is_cart_enabled ? "Instant Checkout" : "Inquiry Mode"}
                </span>
              </div>
              <span className="text-[11px] text-slate-400">Add to Cart vs Message</span>
            </div>
            <button
              type="button"
              onClick={() => handleToggle("is_cart_enabled")}
              disabled={isUpdatingSettings}
              title="Toggle shopping cart inside WhatsApp customer chats"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                commerceSettings.is_cart_enabled
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  commerceSettings.is_cart_enabled ? "bg-emerald-500" : "bg-slate-300"
                }`}
              />
              <span>{commerceSettings.is_cart_enabled ? "Turn Off" : "Turn On"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
