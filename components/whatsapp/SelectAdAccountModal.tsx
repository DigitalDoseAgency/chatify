"use client";

import React, { useState, useEffect, useTransition } from "react";
import { type MetaAdAccountItem } from "@/lib/meta/ad-accounts";

interface SelectAdAccountModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAdAccountId?: string | null;
  onSelected?: (adAccountId: string) => void;
}

export default function SelectAdAccountModal({
  isOpen,
  onClose,
  currentAdAccountId,
  onSelected,
}: SelectAdAccountModalProps) {
  const [adAccounts, setAdAccounts] = useState<MetaAdAccountItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>(currentAdAccountId || "");
  const [customId, setCustomId] = useState<string>("");
  const [useCustomId, setUseCustomId] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSaving, startSaveTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Load ad accounts whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    async function loadAccounts() {
      try {
        const res = await fetch("/api/whatsapp/ads/accounts");
        const data = await res.json();

        if (!isMounted) return;

        if (res.ok && data.success) {
          const list: MetaAdAccountItem[] = data.adAccounts || [];
          setAdAccounts(list);

          // If user currently has an account, pre-select it
          const existing = currentAdAccountId || data.currentAdAccountId;
          if (existing) {
            const found = list.find(
              (acc) =>
                acc.id.toLowerCase() === existing.toLowerCase() ||
                acc.accountId === existing
            );
            if (found) {
              setSelectedId(found.id);
            } else {
              setSelectedId(existing);
              setCustomId(existing);
            }
          } else if (list.length > 0) {
            // Default to first active account
            const firstActive = list.find((a) => a.isActive) || list[0];
            setSelectedId(firstActive.id);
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

    loadAccounts();

    return () => {
      isMounted = false;
    };
  }, [isOpen, currentAdAccountId]);

  if (!isOpen) return null;

  const effectiveSelectedId = useCustomId ? customId.trim() : selectedId;

  const handleConfirm = () => {
    if (!effectiveSelectedId) {
      setErrorMessage("Please select or enter an Ad Account ID.");
      return;
    }

    setErrorMessage(null);

    startSaveTransition(async () => {
      try {
        const res = await fetch("/api/whatsapp/ads/accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ adAccountId: effectiveSelectedId }),
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          setErrorMessage(data.error || "Failed to save selected Ad Account.");
          return;
        }

        setSuccessMessage(data.message || "Ad Account connected successfully!");
        if (onSelected) {
          onSelected(data.adAccountId || effectiveSelectedId);
        }

        // Close after brief success feedback
        setTimeout(() => {
          onClose();
        }, 900);
      } catch (err: unknown) {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to connect Ad Account."
        );
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-xl rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="p-6 pb-4 border-b border-slate-100 flex items-start justify-between gap-4 bg-gradient-to-b from-slate-50/80 to-white">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20 shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-6 h-6"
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
              <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                Select Meta Ad Account
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Choose the Meta Ad Account to link with your WhatsApp Business profile.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            title="Close"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Feedback Alerts */}
        {errorMessage && (
          <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            <span className="flex-1 leading-relaxed">{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mx-6 mt-4 p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2.5 font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="flex-1">{successMessage}</span>
          </div>
        )}

        {/* Content Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          {isLoading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-400">
              <svg
                className="h-7 w-7 animate-spin text-emerald-600"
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
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
              </svg>
              <span className="text-xs font-medium text-slate-600">
                Fetching accessible Ad Accounts from Meta...
              </span>
            </div>
          ) : adAccounts.length === 0 && !useCustomId ? (
            <div className="py-8 px-4 text-center rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
              <div className="w-10 h-10 rounded-full bg-slate-200 text-slate-500 mx-auto flex items-center justify-center">
                !
              </div>
              <div className="space-y-1">
                <p className="text-xs font-bold text-slate-800">
                  No Ad Accounts Found via Meta API
                </p>
                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                  Your connected Facebook user doesn&apos;t currently manage any active Ad Accounts, or your token requires ad permissions.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setUseCustomId(true)}
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 underline cursor-pointer"
              >
                Enter Ad Account ID Manually
              </button>
            </div>
          ) : !useCustomId ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500">
                  Available Ad Accounts ({adAccounts.length})
                </label>
                <span className="text-[11px] text-slate-400 font-medium">Single account selection</span>
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-0.5">
                {adAccounts.map((account) => {
                  const isSelected = selectedId === account.id;
                  const hasLinkedWabas = account.linkedWabas && account.linkedWabas.length > 0;

                  return (
                    <div
                      key={account.id}
                      onClick={() => setSelectedId(account.id)}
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
                              {account.name}
                            </span>
                            {account.isActive ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100/90 text-emerald-800 border border-emerald-200/60">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                                Active
                              </span>
                            ) : account.accountStatus === 2 ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-800 border border-red-200">
                                Disabled
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                {account.statusLabel}
                              </span>
                            )}
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-semibold">
                              {account.currency}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-slate-500 flex-wrap">
                            <span className="font-mono text-slate-600">{account.id}</span>
                            {account.timezoneName && (
                              <>
                                <span>•</span>
                                <span className="text-slate-400 truncate max-w-[140px]">{account.timezoneName}</span>
                              </>
                            )}
                            {account.businessName && (
                              <>
                                <span>•</span>
                                <span className="text-slate-500 truncate max-w-[140px]">Biz: {account.businessName}</span>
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
                          {account.linkedWabas.map((waba) => (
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

              <div className="pt-2 text-right">
                <button
                  type="button"
                  onClick={() => setUseCustomId(true)}
                  className="text-[11px] font-semibold text-slate-500 hover:text-emerald-700 transition-colors cursor-pointer"
                >
                  Need to enter a custom Ad Account ID? Click here &rarr;
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-slate-700">
                  Custom Ad Account ID
                </label>
                {adAccounts.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setUseCustomId(false)}
                    className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                  >
                    &larr; Choose from Meta list
                  </button>
                )}
              </div>
              <input
                type="text"
                placeholder="act_1234567890"
                value={customId}
                onChange={(e) => setCustomId(e.target.value)}
                className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
              <p className="text-[11px] text-slate-500">
                You can copy this ID directly from your Meta Ads Manager URL (starts with <code>act_</code>).
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3 bg-slate-50/50">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200/60 transition-colors cursor-pointer disabled:opacity-50"
          >
            Skip for now
          </button>

          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSaving || !effectiveSelectedId}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/25 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <>
                <svg
                  className="h-4 w-4 animate-spin text-white"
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
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  />
                </svg>
                <span>Saving Ad Account...</span>
              </>
            ) : (
              <span>Confirm & Connect Ad Account</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
