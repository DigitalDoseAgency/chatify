"use client";

import React, { useState } from "react";
import { type MetaCommerceSettings } from "@/lib/meta/catalog";

interface CommerceSettingsCardProps {
  commerceSettings: MetaCommerceSettings;
  activeCatalogId: string | null;
  activeCatalogName?: string;
  onUpdateSetting: (
    updates: Partial<MetaCommerceSettings> & { sync_all_phone_numbers?: boolean; force_local?: boolean }
  ) => Promise<void>;
  onOpenManageModal?: () => void;
}

export function CommerceSettingsCard({
  commerceSettings,
  activeCatalogId,
  activeCatalogName,
  onUpdateSetting,
  onOpenManageModal,
}: CommerceSettingsCardProps) {
  const [isUpdating, setIsUpdating] = useState<string | null>(null);
  const [showGuardModal, setShowGuardModal] = useState(false);
  const [simulatorView, setSimulatorView] = useState<"chat" | "profile">("chat");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingToggle, setPendingToggle] = useState<{
    type: "catalog_visible" | "cart_enabled";
    value: boolean;
  } | null>(null);

  async function handleToggleCatalogVisible() {
    const nextValue = !commerceSettings.is_catalog_visible;

    // Prerequisite Guard: If attempting to enable visibility without an active catalog
    if (nextValue && !activeCatalogId) {
      setShowGuardModal(true);
      return;
    }

    setIsUpdating("catalog_visible");
    setErrorMessage(null);
    try {
      await onUpdateSetting({
        is_catalog_visible: nextValue,
      });
      setPendingToggle(null);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to update catalog visibility");
      setPendingToggle({
        type: "catalog_visible",
        value: nextValue,
      });
    } finally {
      setIsUpdating(null);
    }
  }

  async function handleToggleCart() {
    const nextValue = !commerceSettings.is_cart_enabled;

    setIsUpdating("cart_enabled");
    setErrorMessage(null);
    try {
      await onUpdateSetting({
        is_cart_enabled: nextValue,
      });
      setPendingToggle(null);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to update cart settings");
      setPendingToggle({
        type: "cart_enabled",
        value: nextValue,
      });
    } finally {
      setIsUpdating(null);
    }
  }

  async function handleSaveLocally() {
    if (!pendingToggle) return;
    setIsUpdating(pendingToggle.type);
    try {
      if (pendingToggle.type === "catalog_visible") {
        await onUpdateSetting({
          is_catalog_visible: pendingToggle.value,
          force_local: true,
        });
      } else {
        await onUpdateSetting({
          is_cart_enabled: pendingToggle.value,
          force_local: true,
        });
      }
      setErrorMessage(null);
      setPendingToggle(null);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to save setting locally");
    } finally {
      setIsUpdating(null);
    }
  }

  return (
    <>
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-2xs overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-50/50 via-white to-emerald-50/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200/80 text-[#008069] flex items-center justify-center shrink-0 shadow-2xs">
              <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z"
                />
              </svg>
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-800 tracking-tight">
                WhatsApp Commerce Settings
              </h3>
              <p className="text-xs text-slate-500">
                Storefront visibility and cart settings for customer chats
              </p>
            </div>
          </div>
        </div>

        {/* Error notification if any */}
        {errorMessage && (
          <div className="mx-4 sm:mx-5 mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <svg className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div>
                  <strong className="font-bold text-slate-800 block text-xs">
                    {errorMessage.toLowerCase().includes("permission")
                      ? "Meta Permission Required (#10)"
                      : "Commerce Settings Notice"}
                  </strong>
                  <p className="text-slate-600 mt-0.5 leading-relaxed">
                    {errorMessage}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setErrorMessage(null)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
                title="Dismiss"
              >
                ✕
              </button>
            </div>

            {errorMessage.toLowerCase().includes("permission") && (
              <div className="p-3.5 bg-white/90 rounded-lg border border-amber-200/70 text-[11px] text-slate-700 space-y-2.5">
                <span className="font-semibold text-slate-800 block text-xs">
                  How to resolve in Meta Business Suite:
                </span>
                <ol className="list-decimal pl-4 space-y-1.5 text-slate-600">
                  <li>
                    Open <strong>Meta Business Suite</strong> &rarr; <strong>Business Settings</strong> &rarr; <strong>Users</strong> &rarr; <strong>System Users</strong>.
                  </li>
                  <li>
                    Select your token&apos;s System User, click <strong>Assign Assets</strong> &rarr; <strong>WhatsApp Accounts</strong>, and toggle <strong>Full Control (Manage WhatsApp Business Account)</strong> to <strong>ON</strong>.
                  </li>
                  <li>
                    Ensure the generated access token includes the <code>whatsapp_business_management</code> permission scope.
                  </li>
                  <li>
                    Under <strong>Commerce Manager</strong>, verify that your active catalog is connected to this WhatsApp Business Account.
                  </li>
                </ol>

                {pendingToggle && (
                  <div className="pt-2 border-t border-amber-200/60 flex items-center justify-between gap-3 flex-wrap">
                    <span className="text-[11px] text-slate-500">
                      Need to test in the portal right away?
                    </span>
                    <button
                      type="button"
                      disabled={isUpdating !== null}
                      onClick={handleSaveLocally}
                      className="px-3 py-1.5 bg-[#008069] hover:bg-[#006a57] text-white font-medium rounded-lg text-[11px] transition-colors shadow-2xs cursor-pointer flex items-center gap-1.5"
                    >
                      {isUpdating ? (
                        <span>Saving locally...</span>
                      ) : (
                        <>
                          <span>Save in Portal Only (Skip Meta Sync)</span>
                          <span className="text-emerald-100">&rarr;</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 2-Column Grid: Controls on Left, Simulator on Right */}
        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Toggle Switches */}
          <div className="lg:col-span-7 space-y-4">
            {/* Setting 1: Catalog Storefront Visibility */}
            <div
              className={`p-4 rounded-xl border transition-all ${
                commerceSettings.is_catalog_visible
                  ? "border-emerald-200 bg-emerald-50/30"
                  : "border-slate-200 bg-slate-50/40"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-800">
                      Catalog Storefront Visibility
                    </span>
                    {commerceSettings.is_catalog_visible ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Visible
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-700">
                        Hidden
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-normal">
                    Show catalog icon in chats and profile for customers to browse products.
                  </p>
                  {!activeCatalogId && (
                    <p className="text-[11px] text-amber-700 font-medium flex items-center gap-1.5 pt-1">
                      <svg className="w-3.5 h-3.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                      Link a catalog before enabling visibility.
                    </p>
                  )}
                </div>

                {/* Switch Button */}
                <button
                  type="button"
                  onClick={handleToggleCatalogVisible}
                  disabled={isUpdating === "catalog_visible"}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden focus:ring-2 focus:ring-[#008069] focus:ring-offset-2 ${
                    commerceSettings.is_catalog_visible ? "bg-[#008069]" : "bg-slate-300"
                  } ${isUpdating === "catalog_visible" ? "opacity-60 cursor-not-allowed" : ""}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                      commerceSettings.is_catalog_visible ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Direct Link Notice */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/60 text-[11px] text-slate-500 flex items-center justify-between">
                <span>Direct link: <code className="font-mono text-slate-700 bg-white px-1 py-0.5 rounded-sm border border-slate-200">wa.me/c/&lt;phone&gt;</code></span>
                <span className={commerceSettings.is_catalog_visible ? "text-emerald-700 font-medium" : "text-slate-500 font-medium"}>
                  {commerceSettings.is_catalog_visible ? "✓ Active" : "Disabled"}
                </span>
              </div>
            </div>

            {/* Setting 2: In-Chat Shopping Cart */}
            <div
              className={`p-4 rounded-xl border transition-all ${
                commerceSettings.is_cart_enabled
                  ? "border-emerald-200 bg-emerald-50/30"
                  : "border-slate-200 bg-slate-50/40"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold text-slate-800">
                      In-Chat Shopping Cart
                    </span>
                    {commerceSettings.is_cart_enabled ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-800">
                        Cart Enabled
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-700">
                        Inquiries Only
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 leading-normal">
                    Allows customers to add items to a cart. When off, shows &quot;Message Business&quot; for inquiries.
                  </p>
                </div>

                {/* Switch Button */}
                <button
                  type="button"
                  onClick={handleToggleCart}
                  disabled={isUpdating === "cart_enabled"}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden focus:ring-2 focus:ring-[#008069] focus:ring-offset-2 ${
                    commerceSettings.is_cart_enabled ? "bg-[#008069]" : "bg-slate-300"
                  } ${isUpdating === "cart_enabled" ? "opacity-60 cursor-not-allowed" : ""}`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                      commerceSettings.is_cart_enabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Behavior Note */}
              <div className="mt-3 pt-2.5 border-t border-slate-200/60 text-[11px] text-slate-500 flex items-center justify-between">
                <span>Order mode:</span>
                <span className={commerceSettings.is_cart_enabled ? "text-emerald-700 font-medium" : "text-slate-600 font-medium"}>
                  {commerceSettings.is_cart_enabled ? "✓ Cart orders enabled" : "○ Direct text inquiries"}
                </span>
              </div>
            </div>
          </div>

          {/* Right Column: Live WhatsApp Mobile Simulator */}
          <div className="lg:col-span-5 flex flex-col items-center">
            {/* View Tab Selector */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-3 text-xs font-medium w-full max-w-[280px]">
              <button
                type="button"
                onClick={() => setSimulatorView("chat")}
                className={`flex-1 py-1 px-2.5 rounded-md text-center transition-all cursor-pointer ${
                  simulatorView === "chat"
                    ? "bg-white text-slate-800 shadow-2xs font-semibold"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Chat View
              </button>
              <button
                type="button"
                onClick={() => setSimulatorView("profile")}
                className={`flex-1 py-1 px-2.5 rounded-md text-center transition-all cursor-pointer ${
                  simulatorView === "profile"
                    ? "bg-white text-slate-800 shadow-2xs font-semibold"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Profile View
              </button>
            </div>

            {/* Simulated Mobile Device Preview Frame */}
            <div className="w-full max-w-[280px] bg-slate-700/80 rounded-xl p-2 shadow-md border-2 border-slate-600/70">
              {/* Screen Content */}
              <div className="bg-[#efeae2] rounded-lg overflow-hidden flex flex-col h-[420px] text-slate-800 relative">
                {/* Simulated Phone Top Speaker & Notch */}
                <div className="w-full bg-[#008069] pt-2 pb-1 px-4 flex justify-between items-center text-[10px] text-white/80 select-none">
                  <span>9:41</span>
                  <div className="w-14 h-2.5 bg-emerald-950/25 rounded-full mx-auto" />
                  <span>5G 100%</span>
                </div>

                {simulatorView === "chat" ? (
                  <>
                    {/* WhatsApp Chat Header */}
                    <div className="bg-[#008069] px-3 py-2 flex items-center justify-between text-white shadow-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs">‹</span>
                        <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center font-bold text-xs shrink-0">
                          🏢
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate leading-tight">Your Business</p>
                          <p className="text-[9px] text-white/80 leading-tight">online</p>
                        </div>
                      </div>

                      {/* Header Action Icons */}
                      <div className="flex items-center gap-2 text-white">
                        {/* Storefront Shopping Bag Icon - Reactive */}
                        {commerceSettings.is_catalog_visible && (
                          <div
                            title="Catalog Storefront"
                            className="p-1 rounded-full bg-white/15 animate-in fade-in duration-200"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
                            </svg>
                          </div>
                        )}

                        {/* Shopping Cart Icon - Reactive */}
                        {commerceSettings.is_cart_enabled && (
                          <div
                            title="Shopping Cart"
                            className="p-1 rounded-full bg-white/15 relative animate-in fade-in duration-200"
                          >
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                            </svg>
                            <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 text-white rounded-full text-[8px] font-bold flex items-center justify-center">
                              2
                            </span>
                          </div>
                        )}

                        <span className="text-xs">⋮</span>
                      </div>
                    </div>

                    {/* Chat Bubble Area with Product Card */}
                    <div className="p-3 flex-1 overflow-y-auto space-y-2.5">
                      <div className="text-center">
                        <span className="px-2 py-0.5 rounded-md bg-white/70 text-[9px] text-slate-500 shadow-2xs">
                          TODAY
                        </span>
                      </div>

                      {/* Product Card Message */}
                      <div className="bg-white rounded-xl shadow-xs overflow-hidden max-w-[210px] mx-auto border border-slate-200/60">
                        {/* Product Image Mock */}
                        <div className="h-20 bg-gradient-to-tr from-slate-200 to-slate-100 flex items-center justify-center text-2xl">
                          🎧
                        </div>
                        <div className="p-2 space-y-1">
                          <p className="text-[11px] font-bold text-slate-800 truncate">
                            Pro Wireless Headphones
                          </p>
                          <p className="text-[10px] text-slate-500 line-clamp-1">
                            Bluetooth 5.3 ANC, 40h battery
                          </p>
                          <p className="text-xs font-bold text-[#008069]">$129.99</p>
                        </div>

                        {/* Interactive CTA Button based on is_cart_enabled */}
                        <div className="p-1.5 pt-0">
                          {commerceSettings.is_cart_enabled ? (
                            <button
                              type="button"
                              className="w-full py-1 rounded-lg bg-[#008069] text-white text-[10px] font-semibold flex items-center justify-center gap-1 shadow-2xs"
                            >
                              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5" />
                              </svg>
                              Add to Cart
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="w-full py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[10px] font-semibold flex items-center justify-center gap-1 border border-slate-200"
                            >
                              <svg className="w-3 h-3 text-[#008069]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                              </svg>
                              Message Business
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* WhatsApp Business Profile View */}
                    <div className="bg-[#008069] p-3 text-white flex items-center gap-2">
                      <span className="text-xs">‹</span>
                      <span className="text-xs font-semibold">Business Info</span>
                    </div>

                    <div className="p-3 space-y-3 flex-1 overflow-y-auto bg-slate-50">
                      {/* Avatar & Info */}
                      <div className="bg-white p-3 rounded-lg border border-slate-200/80 text-center space-y-1">
                        <div className="w-12 h-12 rounded-full bg-slate-200 mx-auto flex items-center justify-center text-xl">
                          🏢
                        </div>
                        <h4 className="text-xs font-bold text-slate-800">Your Business</h4>
                        <p className="text-[10px] text-slate-500">Official WhatsApp Business Account</p>
                      </div>

                      {/* Catalog Section in Profile - Reactive */}
                      {commerceSettings.is_catalog_visible ? (
                        <div className="bg-white p-3 rounded-lg border border-emerald-200 space-y-2 animate-in fade-in duration-200">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                              <span>🛍️</span> Catalog ({activeCatalogName || "Active"})
                            </span>
                            <span className="text-[9px] text-[#008069] font-semibold">See All</span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5">
                            <div className="h-12 rounded-md bg-slate-100 flex items-center justify-center text-xs">
                              🎧
                            </div>
                            <div className="h-12 rounded-md bg-slate-100 flex items-center justify-center text-xs">
                              ⌚
                            </div>
                            <div className="h-12 rounded-md bg-slate-100 flex items-center justify-center text-xs">
                              📱
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="bg-white/60 p-3 rounded-xl border border-dashed border-slate-300 text-center space-y-1">
                          <p className="text-[10px] text-slate-400 font-medium">
                            Catalog is hidden from public profile
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
            <p className="text-[10px] text-slate-400 mt-2 text-center">
              Live customer preview
            </p>
          </div>
        </div>
      </div>

      {/* Guard Modal: Warns when attempting to enable catalog visibility with no active catalog */}
      {showGuardModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/40 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">
                    Connect Catalog First
                  </h3>
                  <p className="text-xs text-slate-500">
                    No active catalog is linked.
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Link a product catalog before enabling storefront visibility.
              </p>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowGuardModal(false)}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                {onOpenManageModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowGuardModal(false);
                      onOpenManageModal();
                    }}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-white bg-[#008069] hover:bg-[#006e5a] transition-colors shadow-2xs cursor-pointer"
                  >
                    Manage Catalogs
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
