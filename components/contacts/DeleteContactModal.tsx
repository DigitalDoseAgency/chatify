"use client";

import React, { useEffect } from "react";
import { type Contact } from "@/lib/db/schema";

export interface DeleteContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  contact?: Contact | null;
  count?: number; // for bulk delete
  isDeleting?: boolean;
}

export function DeleteContactModal({
  isOpen,
  onClose,
  onConfirm,
  contact,
  count = 0,
  isDeleting = false,
}: DeleteContactModalProps) {
  const isBulk = Boolean(count && count > 0);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen) return null;

  const contactLabel = contact
    ? contact.name
      ? `${contact.name}${contact.phoneNumber ? ` (${contact.phoneNumber})` : ""}`
      : contact.phoneNumber
    : "";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-contact-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={() => {
        if (!isDeleting) onClose();
      }}
    >
      <div
        className="relative w-full max-w-[420px] bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          {/* Header & Content */}
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-full bg-red-50 border border-red-100 text-red-600 flex items-center justify-center shrink-0">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.8}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>

            <div className="flex-1 min-w-0 pt-0.5">
              <h3
                id="delete-contact-title"
                className="text-base font-semibold text-slate-900 tracking-tight"
              >
                {isBulk
                  ? `Delete ${count} Contact${count === 1 ? "" : "s"}`
                  : "Delete Contact"}
              </h3>

              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                {isBulk ? (
                  <>
                    Are you sure you want to delete{" "}
                    <span className="font-semibold text-slate-900">
                      {count} selected contact{count === 1 ? "" : "s"}
                    </span>
                    ? This action cannot be undone.
                  </>
                ) : (
                  <>
                    Are you sure you want to delete the contact{" "}
                    <span className="font-semibold text-slate-900">
                      {contactLabel}
                    </span>
                    ? This action cannot be undone.
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Action Buttons: Cancel & Delete */}
          <div className="flex items-center justify-end gap-2.5 mt-6 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isDeleting}
              className="px-4 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 rounded-xl transition-colors shadow-2xs flex items-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isDeleting ? (
                <>
                  <svg
                    className="w-3.5 h-3.5 animate-spin text-white"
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
                      d="M4 12a8 8 0 018-8v8H4z"
                    />
                  </svg>
                  <span>Deleting...</span>
                </>
              ) : (
                "Delete"
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DeleteContactModal;
