"use client";

import React, { useEffect } from "react";
import { InvoiceDocument, type InvoiceDocumentProps } from "./InvoiceDocument";

export interface InvoiceModalProps extends Omit<InvoiceDocumentProps, "showActions"> {
  isOpen: boolean;
  onClose: () => void;
}

export function InvoiceModal({
  isOpen,
  onClose,
  invoice,
  customer,
  plan,
  subscription,
}: InvoiceModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !invoice) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Invoice Details"
      className="fixed inset-0 z-50 overflow-y-auto bg-emerald-950/40 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
    >
      <div
        className="fixed inset-0 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      <div className="relative bg-white rounded-xl shadow-xl w-full max-w-2xl overflow-hidden z-10 border border-slate-200">
        {/* Modal Sticky Header */}
        <div className="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs font-bold text-slate-700 tracking-wide uppercase">
              Invoice Details &bull; {invoice.providerInvoiceId}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            aria-label="Close invoice modal"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Invoice View */}
        <div className="max-h-[85vh] overflow-y-auto p-2 sm:p-6 bg-slate-50/50">
          <InvoiceDocument
            invoice={invoice}
            customer={customer}
            plan={plan}
            subscription={subscription}
            showActions={true}
          />
        </div>

        {/* Modal Footer Controls */}
        <div className="bg-slate-50 border-t border-slate-200 px-5 py-3 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-white text-slate-700 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
