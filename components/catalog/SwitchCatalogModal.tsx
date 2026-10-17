"use client";

import React, { useState } from "react";
import { type MetaCatalog } from "@/lib/meta/catalog";

interface SwitchCatalogModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetCatalog: MetaCatalog | null;
  currentCatalog: MetaCatalog | null;
  onSwitchConfirmed: (newCatalogId: string) => Promise<void>;
}

export function SwitchCatalogModal({
  isOpen,
  onClose,
  targetCatalog,
  currentCatalog,
  onSwitchConfirmed,
}: SwitchCatalogModalProps) {
  const [isSwitching, setIsSwitching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !targetCatalog) return null;

  async function handleConfirm() {
    if (!targetCatalog) return;
    setIsSwitching(true);
    setError(null);

    try {
      await onSwitchConfirmed(targetCatalog.id);
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to switch active catalog");
    } finally {
      setIsSwitching(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/40 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-xl bg-white shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="p-6 space-y-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-600 shrink-0">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Switch Active Storefront Catalog?
              </h2>
              <p className="text-xs text-slate-500">
                WhatsApp limits each business account to 1 active storefront catalog.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80 text-xs space-y-2">
            <div className="flex justify-between items-center text-slate-600">
              <span className="text-slate-500">Current Storefront:</span>
              <span className="font-semibold text-slate-800">
                {currentCatalog ? currentCatalog.name : "None connected"}
              </span>
            </div>
            <div className="flex justify-between items-center text-slate-600">
              <span className="text-slate-500">New Storefront:</span>
              <span className="font-semibold text-[#008069]">
                {targetCatalog.name}
              </span>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900 space-y-1">
            <p className="font-semibold">Important Considerations:</p>
            <ul className="list-disc list-inside space-y-0.5 text-[11px] text-amber-800">
              <li>Customers tapping your WhatsApp profile bag icon will immediately see the new catalog.</li>
              <li>Existing marketing templates or bot flows referencing old product IDs must be updated.</li>
              <li>Past order records in your dashboard will remain intact for fulfillment.</li>
            </ul>
          </div>

          {error && (
            <p className="text-xs text-rose-600 font-medium">{error}</p>
          )}

          <div className="flex gap-2 pt-2">
            <button
              onClick={onClose}
              disabled={isSwitching}
              className="flex-1 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={isSwitching}
              className="flex-1 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white bg-[#008069] hover:bg-[#006e5a] disabled:opacity-50 rounded-lg transition-colors shadow-2xs cursor-pointer"
            >
              {isSwitching ? "Switching..." : "Confirm & Switch"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
