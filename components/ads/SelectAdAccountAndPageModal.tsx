"use client";

import React, { useState, useEffect, useTransition } from "react";
import { type MetaAdAccountItem, type MetaPageItem } from "@/lib/meta/ad-accounts";

interface SelectAdAccountAndPageModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAdAccountId?: string | null;
  currentFacebookPageId?: string | null;
  onSaved?: (adAccountId: string, facebookPageId?: string | null) => void;
}

export default function SelectAdAccountAndPageModal({
  isOpen,
  onClose,
  currentAdAccountId,
  currentFacebookPageId,
  onSaved,
}: SelectAdAccountAndPageModalProps) {
  const [adAccounts, setAdAccounts] = useState<MetaAdAccountItem[]>([]);
  const [pages, setPages] = useState<MetaPageItem[]>([]);
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    currentAdAccountId || ""
  );
  const [selectedPageId, setSelectedPageId] = useState<string>(
    currentFacebookPageId || ""
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, startSaveTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    async function loadData() {
      try {
        const res = await fetch("/api/ads/accounts");
        const contentType = res.headers.get("content-type") || "";
        const data = contentType.includes("application/json")
          ? await res.json().catch(() => null)
          : null;

        if (!isMounted) return;

        if (res.ok && data?.success) {
          const accList: MetaAdAccountItem[] = data.adAccounts || [];
          const pageList: MetaPageItem[] = data.pages || [];
          setAdAccounts(accList);
          setPages(pageList);

          // Pre-select account
          const existingAcc = currentAdAccountId || data.currentAdAccountId;
          if (existingAcc) {
            setSelectedAccountId(existingAcc);
          } else if (accList.length > 0) {
            const firstActive = accList.find((a) => a.isActive) || accList[0];
            setSelectedAccountId(firstActive.id);
          }

          // Pre-select page
          const existingPage = currentFacebookPageId || data.currentFacebookPageId;
          if (existingPage) {
            setSelectedPageId(existingPage);
          } else if (pageList.length > 0) {
            setSelectedPageId(pageList[0].id);
          }
        } else {
          setErrorMessage(data.error || "Failed to load Meta Ad Accounts.");
        }
      } catch (err: unknown) {
        if (!isMounted) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Network error loading ad accounts."
        );
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    loadData();

    return () => {
      isMounted = false;
    };
  }, [isOpen, currentAdAccountId, currentFacebookPageId]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (!selectedAccountId) {
      setErrorMessage("Please select a Meta Ad Account.");
      return;
    }

    setErrorMessage(null);

    startSaveTransition(async () => {
      try {
        const res = await fetch("/api/ads/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            adAccountId: selectedAccountId,
            facebookPageId: selectedPageId || null,
          }),
        });

        const contentType = res.headers.get("content-type") || "";
        const data = contentType.includes("application/json")
          ? await res.json().catch(() => null)
          : null;

        if (res.ok && data?.success) {
          setSuccessMessage(
            `Ad Account ${data.adAccountId} connected successfully!`
          );
          if (onSaved) {
            onSaved(data.adAccountId, data.facebookPageId);
          }
          setTimeout(() => {
            onClose();
          }, 1000);
        } else {
          setErrorMessage(data?.error || `Failed to save Ad Account settings (Error ${res.status}).`);
        }
      } catch (err: unknown) {
        setErrorMessage(
          err instanceof Error ? err.message : "Network error saving settings."
        );
      }
    });
  };

  const getStatusBadge = (acc: MetaAdAccountItem) => {
    if (acc.isActive) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-100/90 text-emerald-800 border border-emerald-200/60">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
          Active
        </span>
      );
    }
    if (acc.accountStatus === 2) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-red-100 text-red-800 border border-red-200">
          Disabled
        </span>
      );
    }
    if (acc.accountStatus === 3 || acc.accountStatus === 8) {
      return (
        <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-800 border border-amber-200">
          {acc.statusLabel}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700 border border-slate-200">
        {acc.statusLabel}
      </span>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-xl border border-slate-200 space-y-5 max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100 shrink-0">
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
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
              </svg>
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                Select Meta Ad Account & Page
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose the Meta Ad Account and Facebook Page for your Click-to-WhatsApp campaigns.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Feedback alerts */}
        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center justify-between">
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-red-500 hover:text-red-700 font-bold ml-2"
            >
              ×
            </button>
          </div>
        )}

        {successMessage && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
            <span>✓</span>
            <span>{successMessage}</span>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400">
              <svg
                className="animate-spin h-7 w-7 text-emerald-600"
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
              <span className="text-xs font-medium text-slate-600">Fetching accounts from Meta Graph API...</span>
            </div>
          ) : adAccounts.length === 0 ? (
            <div className="py-8 text-center space-y-3 bg-slate-50 rounded-2xl p-6 border border-slate-200/60">
              <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto border border-amber-200">
                ⚠️
              </div>
              <h4 className="text-sm font-bold text-slate-800">
                No Meta Ad Accounts Found
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                We could not find any Meta Ad Accounts associated with this token.
                Please ensure your Facebook account has advertiser or admin permissions in Meta Business Manager.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Ad Accounts List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Available Ad Accounts ({adAccounts.length})
                  </label>
                  <span className="text-[11px] text-slate-400 font-medium">Single account selection</span>
                </div>

                <div className="space-y-2.5 max-h-60 overflow-y-auto pr-0.5">
                  {adAccounts.map((acc) => {
                    const isSelected = selectedAccountId === acc.id;
                    const hasLinkedWabas = acc.linkedWabas && acc.linkedWabas.length > 0;

                    return (
                      <div
                        key={acc.id}
                        onClick={() => setSelectedAccountId(acc.id)}
                        className={`p-4 rounded-2xl border transition-all cursor-pointer space-y-2.5 ${
                          isSelected
                            ? "bg-emerald-50/70 border-emerald-500 ring-2 ring-emerald-500/20 shadow-xs"
                            : "bg-white border-slate-200/90 hover:border-slate-300 hover:bg-slate-50/60"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {acc.name}
                              </span>
                              {getStatusBadge(acc)}
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">
                                {acc.currency}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 text-[11px] text-slate-500 flex-wrap">
                              <span className="font-mono text-slate-600">{acc.id}</span>
                              {acc.timezoneName && (
                                <>
                                  <span>•</span>
                                  <span className="text-slate-400">{acc.timezoneName}</span>
                                </>
                              )}
                              {acc.businessName && (
                                <>
                                  <span>•</span>
                                  <span className="text-slate-500">Biz: {acc.businessName}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <div className="pt-0.5">
                            <div
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                                isSelected
                                  ? "border-emerald-600 bg-emerald-600"
                                  : "border-slate-300 bg-white"
                              }`}
                            >
                              {isSelected && (
                                <span className="w-2 h-2 rounded-full bg-white" />
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Linked WABA info if returned by official Meta Graph API */}
                        {hasLinkedWabas && (
                          <div className="pt-2 border-t border-emerald-200/50 flex flex-col gap-1.5">
                            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              <span>Meta-Linked WhatsApp Business Account</span>
                            </div>
                            {acc.linkedWabas.map((waba) => (
                              <div
                                key={waba.id}
                                className="bg-white/80 rounded-xl p-2 border border-emerald-200/60 text-[11px] flex items-center justify-between gap-2"
                              >
                                <span className="font-semibold text-slate-800 truncate">
                                  {waba.name}
                                </span>
                                {waba.phoneNumbers.length > 0 && (
                                  <span className="font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0">
                                    {waba.phoneNumbers[0].displayPhoneNumber ||
                                      waba.phoneNumbers[0].verifiedName ||
                                      waba.phoneNumbers[0].id}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Facebook Pages List */}
              {pages.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-100">
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                    Linked Facebook Page
                  </label>
                  <select
                    value={selectedPageId}
                    onChange={(e) => setSelectedPageId(e.target.value)}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 text-slate-800 focus:bg-white focus:outline-hidden focus:border-emerald-500 font-medium cursor-pointer"
                  >
                    <option value="">-- Choose Facebook Page --</option>
                    {pages.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.id})
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-400">
                    Required by Meta as the identity header for your Click-to-WhatsApp ads.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving || isLoading || !selectedAccountId}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2"
          >
            {isSaving ? (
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
                <span>Saving...</span>
              </>
            ) : (
              "Save Selection"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

