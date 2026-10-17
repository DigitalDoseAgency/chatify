"use client";

import React, { useState } from "react";
import SelectAdAccountModal from "./SelectAdAccountModal";

interface MetaAdsConfigCardProps {
  initialAdAccountId?: string | null;
  initialFacebookPageId?: string | null;
  initialMetaDatasetId?: string | null;
  initialMetaAdsAccessToken?: string | null;
  isConnected: boolean;
}

interface VerificationResult {
  success: boolean;
  saved?: boolean;
  permissions?: {
    ads_management: boolean;
    pages_manage_ads: boolean;
    whatsapp_business_management: boolean;
    whatsapp_business_messaging: boolean;
    whatsapp_business_manage_events: boolean;
    allGranted: boolean;
    isDedicatedToken?: boolean;
    error?: string | null;
  };
  page?: {
    checked: boolean;
    valid: boolean;
    name: string;
    whatsappLinked: boolean;
    error: string | null;
  };
  adAccount?: {
    checked: boolean;
    valid: boolean;
    name: string;
    currency: string;
    accountStatus: number;
    error: string | null;
  };
  dataset?: {
    checked: boolean;
    valid: boolean;
    error: string | null;
  };
  error?: string;
}

export default function MetaAdsConfigCard({
  initialAdAccountId,
  initialFacebookPageId,
  initialMetaDatasetId,
  initialMetaAdsAccessToken,
  isConnected,
}: MetaAdsConfigCardProps) {
  const [adAccountId, setAdAccountId] = useState(initialAdAccountId || "");
  const [facebookPageId, setFacebookPageId] = useState(initialFacebookPageId || "");
  const [metaDatasetId, setMetaDatasetId] = useState(initialMetaDatasetId || "");
  const [metaAdsAccessToken, setMetaAdsAccessToken] = useState(initialMetaAdsAccessToken || "");
  const [showToken, setShowToken] = useState(false);
  const [isSelectModalOpen, setIsSelectModalOpen] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error" | "info";
    text: string;
  } | null>(null);
  const [verificationResult, setVerificationResult] = useState<VerificationResult | null>(null);

  const handleSaveAndVerify = async (save: boolean) => {
    if (!isConnected) {
      setStatusMessage({
        type: "error",
        text: "Please connect your WhatsApp Business account first before configuring ads.",
      });
      return;
    }

    setIsLoading(true);
    setStatusMessage(null);

    try {
      const res = await fetch("/api/whatsapp/ads/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adAccountId: adAccountId.trim(),
          facebookPageId: facebookPageId.trim(),
          metaDatasetId: metaDatasetId.trim(),
          metaAdsAccessToken: metaAdsAccessToken.trim(),
          save,
        }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        setStatusMessage({
          type: "error",
          text: data.error || "Failed to verify Meta Ads configuration.",
        });
        setVerificationResult(null);
      } else {
        setVerificationResult(data);
        setStatusMessage({
          type: "success",
          text: save
            ? "Meta Ads settings saved and verified successfully!"
            : "Diagnostic verification completed.",
        });
      }
    } catch (err: unknown) {
      setStatusMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Network error during verification.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-2xl bg-indigo-50 border border-indigo-200/80 text-indigo-600 flex items-center justify-center font-bold">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m3 11 18-5v12L3 14v-3z" />
                <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
              </svg>
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Meta Ads & Conversions API (CAPI)
              </h2>
              <p className="text-xs text-slate-500">
                Link your Meta Ad Account and Facebook Page to create Click to WhatsApp ads and enable 72-hour zero-fee conversation attribution.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            72h Free Window Ready
          </span>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-4 rounded-2xl text-xs font-medium border flex items-center justify-between gap-2 ${
            statusMessage.type === "success"
              ? "bg-emerald-50/80 text-emerald-800 border-emerald-200"
              : statusMessage.type === "error"
              ? "bg-red-50/80 text-red-800 border-red-200"
              : "bg-blue-50/80 text-blue-800 border-blue-200"
          }`}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-slate-400 hover:text-slate-600 font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* Form Fields */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Ad Account ID */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-slate-700">
              Meta Ad Account ID
            </label>
            {isConnected && (
              <button
                type="button"
                onClick={() => setIsSelectModalOpen(true)}
                className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 hover:underline transition-colors cursor-pointer"
              >
                Select from Meta &rarr;
              </button>
            )}
          </div>
          <input
            type="text"
            placeholder="act_1234567890"
            value={adAccountId}
            onChange={(e) => setAdAccountId(e.target.value)}
            disabled={isLoading || !isConnected}
            className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all disabled:opacity-50"
          />
          <p className="text-[11px] text-slate-400">
            From Meta Ads Manager or click <strong>Select from Meta</strong>.
          </p>
        </div>

        {/* Facebook Page ID */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Facebook Page ID
          </label>
          <input
            type="text"
            placeholder="104928374650192"
            value={facebookPageId}
            onChange={(e) => setFacebookPageId(e.target.value)}
            disabled={isLoading || !isConnected}
            className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all disabled:opacity-50"
          />
          <p className="text-[11px] text-slate-400">
            Page connected to your WhatsApp Business phone number.
          </p>
        </div>

        {/* Meta Dataset / Pixel ID */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            Meta Dataset / Pixel ID (CAPI)
          </label>
          <input
            type="text"
            placeholder="987654321012345"
            value={metaDatasetId}
            onChange={(e) => setMetaDatasetId(e.target.value)}
            disabled={isLoading || !isConnected}
            className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all disabled:opacity-50"
          />
          <p className="text-[11px] text-slate-400">
            Events Manager Dataset ID for closed-loop conversion feedback.
          </p>
        </div>

        {/* Meta Ads Access Token (Dedicated Marketing API / System User Token) */}
        <div className="col-span-1 md:col-span-3 space-y-1.5 pt-1">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-semibold text-slate-700">
              Meta Ads Marketing Access Token (System User Token)
            </label>
            <button
              type="button"
              onClick={() => setShowToken(!showToken)}
              className="text-[11px] text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
            >
              {showToken ? "Hide Token" : "Show Token"}
            </button>
          </div>
          <div className="relative">
            <input
              type={showToken ? "text" : "password"}
              placeholder="EAAG... (Leave empty to use primary WhatsApp token)"
              value={metaAdsAccessToken}
              onChange={(e) => setMetaAdsAccessToken(e.target.value)}
              disabled={isLoading || !isConnected}
              className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all disabled:opacity-50"
            />
          </div>
          <p className="text-[11px] text-slate-500">
            WhatsApp Embedded Signup tokens do not include <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700 font-semibold">ads_management</code>. Provide a Meta System User Token or Marketing Token generated in Business Manager with <code className="bg-slate-100 px-1 py-0.5 rounded text-slate-700 font-semibold">ads_management</code> to publish ads and upload images.
          </p>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={() => handleSaveAndVerify(false)}
          disabled={isLoading || !isConnected}
          className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-xs hover:bg-slate-50 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {isLoading ? "Checking..." : "Test Connectivity"}
        </button>

        <button
          type="button"
          onClick={() => handleSaveAndVerify(true)}
          disabled={isLoading || !isConnected}
          className="px-5 py-2.5 rounded-xl bg-[#075e54] text-white font-semibold text-xs hover:bg-[#064e46] active:scale-[0.98] transition-all shadow-xs disabled:opacity-50 flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <svg
                className="animate-spin h-3.5 w-3.5 text-white"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              Saving & Verifying...
            </>
          ) : (
            "Save & Verify Settings"
          )}
        </button>
      </div>

      {/* Live Diagnostic Verification Feedback Card */}
      {verificationResult && (
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Diagnostic Health Check
            </h3>
            <span className="text-[11px] text-slate-400 font-medium">Meta Cloud Sync</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            {/* Permissions */}
            <div className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1.5">
              <span className="font-semibold text-slate-500 block text-[11px]">
                API Permissions
              </span>
              <div className="space-y-1 text-[11px]">
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">ads_management:</span>
                  <span
                    className={
                      verificationResult.permissions?.ads_management
                        ? "text-emerald-600 font-bold"
                        : "text-amber-600 font-bold"
                    }
                  >
                    {verificationResult.permissions?.ads_management ? "✓ Granted" : "⚠ Missing"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">pages_manage_ads:</span>
                  <span
                    className={
                      verificationResult.permissions?.pages_manage_ads
                        ? "text-emerald-600 font-bold"
                        : "text-amber-600 font-bold"
                    }
                  >
                    {verificationResult.permissions?.pages_manage_ads ? "✓ Granted" : "⚠ Missing"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">manage_events (CAPI):</span>
                  <span
                    className={
                      verificationResult.permissions?.whatsapp_business_manage_events
                        ? "text-emerald-600 font-bold"
                        : "text-slate-400 font-medium"
                    }
                  >
                    {verificationResult.permissions?.whatsapp_business_manage_events
                      ? "✓ Granted"
                      : "Optional"}
                  </span>
                </div>
              </div>
            </div>

            {/* Facebook Page Linkage */}
            <div className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1.5">
              <span className="font-semibold text-slate-500 block text-[11px]">
                Facebook Page
              </span>
              {!verificationResult.page?.checked ? (
                <span className="text-slate-400 text-[11px]">Not configured</span>
              ) : verificationResult.page.valid ? (
                <div className="space-y-1 text-[11px]">
                  <span className="text-slate-800 font-bold truncate block">
                    {verificationResult.page.name || "Connected"}
                  </span>
                  <div className="flex items-center gap-1 text-emerald-600 font-semibold">
                    <span>✓</span>
                    <span>
                      {verificationResult.page.whatsappLinked
                        ? "WhatsApp Linked"
                        : "Page Verified"}
                    </span>
                  </div>
                </div>
              ) : (
                <span className="text-red-600 font-semibold text-[11px] block">
                  {verificationResult.page.error || "Invalid Page"}
                </span>
              )}
            </div>

            {/* Ad Account */}
            <div className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1.5">
              <span className="font-semibold text-slate-500 block text-[11px]">
                Ad Account
              </span>
              {!verificationResult.adAccount?.checked ? (
                <span className="text-slate-400 text-[11px]">Not configured</span>
              ) : verificationResult.adAccount.valid ? (
                <div className="space-y-1 text-[11px]">
                  <span className="text-slate-800 font-bold truncate block">
                    {verificationResult.adAccount.name || "Valid Account"}
                  </span>
                  <span className="text-emerald-600 font-semibold block">
                    ✓ Active ({verificationResult.adAccount.currency})
                  </span>
                </div>
              ) : (
                <span className="text-red-600 font-semibold text-[11px] block">
                  {verificationResult.adAccount.error || "Invalid Account"}
                </span>
              )}
            </div>

            {/* Dataset / CAPI */}
            <div className="p-3 rounded-xl bg-white border border-slate-200/80 space-y-1.5">
              <span className="font-semibold text-slate-500 block text-[11px]">
                Conversions Dataset
              </span>
              {!verificationResult.dataset?.checked ? (
                <span className="text-slate-400 text-[11px]">Not configured</span>
              ) : verificationResult.dataset.valid ? (
                <div className="space-y-1 text-[11px]">
                  <span className="text-emerald-600 font-semibold block">
                    ✓ Dataset Ready
                  </span>
                  <span className="text-slate-400 block">CAPI Tracking Active</span>
                </div>
              ) : (
                <span className="text-red-600 font-semibold text-[11px] block">
                  {verificationResult.dataset.error || "Invalid Dataset"}
                </span>
              )}
            </div>
          </div>

          {/* Token Status & Actionable Banner */}
          <div className="pt-1 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] text-slate-500 px-1">
              <span>
                Active Token Source:{" "}
                <strong className="text-slate-700">
                  {verificationResult.permissions?.isDedicatedToken
                    ? "Dedicated Meta Marketing Token"
                    : "Primary WhatsApp Token (Fallback)"}
                </strong>
              </span>
              {verificationResult.permissions?.error && (
                <span className="text-red-600 font-semibold">
                  {verificationResult.permissions.error}
                </span>
              )}
            </div>

            {!verificationResult.permissions?.ads_management && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2.5">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-4 h-4 text-amber-600 mt-0.5 shrink-0"
                >
                  <path
                    fillRule="evenodd"
                    d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495zM10 5a.75.75 0 01.75.75v3.5a.75.75 0 01-1.5 0v-3.5A.75.75 0 0110 5zm0 9a1 1 0 100-2 1 1 0 000 2z"
                    clipRule="evenodd"
                  />
                </svg>
                <div className="space-y-0.5">
                  <p className="font-bold">Missing ads_management permission</p>
                  <p className="text-[11px] text-amber-700 leading-relaxed">
                    WhatsApp Embedded Signup tokens cannot upload images or publish ads to Meta Ad Accounts. Paste a Meta System User Token with <code className="font-semibold bg-amber-100 px-1 py-0.5 rounded text-amber-900">ads_management</code> in the field above to publish ads.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Select Ad Account Modal */}
      <SelectAdAccountModal
        isOpen={isSelectModalOpen}
        onClose={() => setIsSelectModalOpen(false)}
        currentAdAccountId={adAccountId}
        onSelected={(newAdAccountId) => {
          setAdAccountId(newAdAccountId);
          setStatusMessage({
            type: "success",
            text: `Meta Ad Account ${newAdAccountId} selected and saved.`,
          });
        }}
      />
    </div>
  );
}
