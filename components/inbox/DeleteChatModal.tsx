"use client";

import React, { useEffect } from "react";
import { ConversationItemData, formatDisplayPhoneNumber } from "./types";
import { TrashIcon } from "./icons";

// Supported deletion contract:
// 1. Whole conversation deletion (Delete Entire Chat)
// 2. Selected messages deletion (Select Messages to Delete)
interface DeleteChatModalProps {
  isOpen: boolean;
  conversation: ConversationItemData;
  onClose: () => void;
  onConfirmDeleteEntireChat?: () => void;
  onConfirmDelete?: () => void; // backwards compatibility
  onStartSelectionMode?: () => void;
  onConfirmDeleteSelectedMessages?: () => void;
  selectedMessageCount?: number;
  isDeleting: boolean;
  error?: string | null;
  messageCount?: number;
  initialStep?: "choose" | "confirm-entire";
}

export const DeleteChatModal: React.FC<DeleteChatModalProps> = ({
  isOpen,
  conversation,
  onClose,
  onConfirmDeleteEntireChat,
  onConfirmDelete,
  onStartSelectionMode: _onStartSelectionMode,
  onConfirmDeleteSelectedMessages,
  selectedMessageCount = 0,
  isDeleting,
  error,
}) => {
  const isSelectedMessagesMode = selectedMessageCount > 0;
  const handleEntireDeleteAction = onConfirmDeleteEntireChat || onConfirmDelete;

  const handleDelete = () => {
    if (isSelectedMessagesMode && onConfirmDeleteSelectedMessages) {
      onConfirmDeleteSelectedMessages();
    } else if (handleEntireDeleteAction) {
      handleEntireDeleteAction();
    }
  };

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
        className="relative w-full max-w-[420px] bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6">
          {/* Header & Body */}
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-full bg-red-50 border border-red-100 text-red-600 flex items-center justify-center shrink-0">
              <TrashIcon className="w-5 h-5" />
            </div>

            <div className="flex-1 min-w-0 pt-0.5">
              <h3 id="delete-chat-title" className="text-base font-semibold text-slate-900 tracking-tight">
                {isSelectedMessagesMode ? "Delete Messages" : "Delete Chat"}
              </h3>

              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                {isSelectedMessagesMode ? (
                  <>
                    Are you sure you want to delete the{" "}
                    <span className="font-semibold text-slate-900">
                      {selectedMessageCount} selected message{selectedMessageCount === 1 ? "" : "s"}
                    </span>
                    ? This action cannot be undone.
                  </>
                ) : (
                  <>
                    Are you sure you want to delete the chat with{" "}
                    <span className="font-semibold text-slate-900">
                      {primaryTitle}
                    </span>
                    {contactName && formattedPhone ? (
                      <span className="text-slate-500 font-mono text-xs"> ({formattedPhone})</span>
                    ) : null}
                    ? This action cannot be undone.
                  </>
                )}
              </p>
            </div>
          </div>

          {/* Error Notice */}
          {error && (
            <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 font-medium">
              {error}
            </div>
          )}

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
              onClick={handleDelete}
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
};
