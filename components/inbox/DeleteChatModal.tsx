"use client";

import React, { useEffect } from "react";
import { ConversationItemData, formatDisplayPhoneNumber } from "./types";
import { TrashIcon, XMarkIcon } from "./icons";

interface DeleteChatModalProps {
  isOpen: boolean;
  conversation: ConversationItemData;
  onClose: () => void;
  onConfirmDelete: () => void;
  isDeleting: boolean;
  error?: string | null;
  messageCount?: number;
}

export const DeleteChatModal: React.FC<DeleteChatModalProps> = ({
  isOpen,
  conversation,
  onClose,
  onConfirmDelete,
  isDeleting,
  error,
  messageCount,
}) => {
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

  const contactName = conversation.contactName?.trim();
  const formattedPhone = formatDisplayPhoneNumber(conversation.customerPhoneNumber);
  const primaryTitle = contactName || formattedPhone;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-chat-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isDeleting}
          className="absolute top-4 right-4 p-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          aria-label="Close modal"
        >
          <XMarkIcon className="w-5 h-5" />
        </button>

        <div className="p-6">
          {/* Header Icon */}
          <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-100 text-red-600 flex items-center justify-center mb-4 shadow-2xs">
            <TrashIcon className="w-6 h-6" />
          </div>

          {/* Heading */}
          <h3 id="delete-chat-title" className="text-lg font-bold text-slate-900 leading-snug">
            Delete Chat
          </h3>

          {/* Description */}
          <p className="text-sm text-slate-600 mt-2 leading-relaxed">
            Are you sure you want to delete the chat with{" "}
            <span className="font-semibold text-slate-900">{primaryTitle}</span>
            {contactName && formattedPhone ? ` (${formattedPhone})` : ""}?
          </p>

          <p className="text-xs text-slate-500 mt-2 bg-slate-50 p-3 rounded-xl border border-slate-100 leading-relaxed">
            All {messageCount && messageCount > 0 ? <strong className="text-slate-700">{messageCount} messages</strong> : "messages"} and conversation data will be <strong className="text-red-700 font-semibold">permanently deleted from the database</strong>. This action cannot be undone.
          </p>

          {/* Error Notice */}
          {error && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

          {/* Actions */}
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
              onClick={onConfirmDelete}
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
                  <span>Deleting from DB...</span>
                </>
              ) : (
                <>
                  <TrashIcon className="w-3.5 h-3.5" />
                  <span>Delete Chat</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
