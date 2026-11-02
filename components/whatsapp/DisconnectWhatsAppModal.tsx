"use client";

import React, { useState, useTransition } from "react";
import { disconnectWhatsAppAction } from "@/lib/meta/actions";

interface DisconnectWhatsAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  onDisconnected?: () => void;
}

export default function DisconnectWhatsAppModal({
  isOpen,
  onClose,
  onDisconnected,
}: DisconnectWhatsAppModalProps) {
  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDisconnect = () => {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const res = await fetch("/api/whatsapp/disconnect", {
          method: "POST",
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
          // Fallback to server action
          await disconnectWhatsAppAction();
        }

        if (onDisconnected) {
          onDisconnected();
        }
        onClose();
      } catch (err: unknown) {
        // Attempt server action fallback
        try {
          await disconnectWhatsAppAction();
          if (onDisconnected) {
            onDisconnected();
          }
          onClose();
        } catch (subErr: unknown) {
          setErrorMessage(
            subErr instanceof Error
              ? subErr.message
              : "Failed to disconnect account. Please try again."
          );
        }
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-md rounded-3xl bg-white border border-slate-200 shadow-2xl p-6 sm:p-7 space-y-5 animate-in zoom-in-95 duration-200"
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 border border-rose-100 flex items-center justify-center shrink-0 shadow-xs">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-6 h-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </div>

          <div className="space-y-1">
            <h3 className="text-base font-bold text-slate-900 tracking-tight">
              Disconnect WhatsApp?
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              This will pause live messaging and incoming webhook flows. Your WhatsApp Business Account and phone number mappings will be preserved so you can reconnect anytime with one click.
            </p>
          </div>
        </div>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-[11px] text-emerald-950 space-y-1 leading-relaxed">
          <span className="font-bold block text-emerald-900">
            Reconnection Guarantee:
          </span>
          Your business assets and Meta configurations remain saved. You can restore your live connection seamlessly whenever you are ready.
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleDisconnect}
            disabled={isPending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-600/25 transition-all cursor-pointer disabled:opacity-50"
          >
            {isPending ? (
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
                <span>Disconnecting...</span>
              </>
            ) : (
              <span>Disconnect Account</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
