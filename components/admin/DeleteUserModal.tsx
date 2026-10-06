"use client";

import React, { useState, useEffect } from "react";
import { getInitials } from "./AdminShell";

export interface DeleteUserTarget {
  id: string;
  username: string;
  email: string;
  role: string;
  totalContacts?: number;
  totalCampaigns?: number;
}

interface DeleteUserModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: DeleteUserTarget | null;
  onConfirm: (userId: string) => Promise<boolean>;
}

export function DeleteUserModal({
  isOpen,
  onClose,
  user,
  onConfirm,
}: DeleteUserModalProps) {
  const [confirmInput, setConfirmInput] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset state when opening or changing target
  useEffect(() => {
    if (isOpen) {
      setConfirmInput("");
      setIsDeleting(false);
      setError(null);
    }
  }, [isOpen, user]);

  // Handle ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }
  }, [isOpen, isDeleting, onClose]);

  if (!isOpen || !user) return null;

  const expectedConfirmText = user.username || "DELETE";
  const isConfirmed =
    confirmInput.trim().toLowerCase() === expectedConfirmText.trim().toLowerCase() ||
    confirmInput.trim().toUpperCase() === "DELETE";

  const handleDelete = async () => {
    if (!isConfirmed || isDeleting) return;

    setIsDeleting(true);
    setError(null);

    try {
      const success = await onConfirm(user.id);
      if (success) {
        onClose();
      } else {
        setError("Failed to delete user account. Please check logs and try again.");
      }
    } catch (err: any) {
      setError(err?.message || "An unexpected error occurred during cascade deletion.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-red-100 overflow-hidden transform transition-all animate-in zoom-in-95 duration-150"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        {/* Header with Danger Accent */}
        <div className="p-6 pb-4 border-b border-slate-100 bg-red-50/50">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-red-100 border border-red-200 flex items-center justify-center text-red-600 shrink-0 shadow-xs">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-6 h-6"
              >
                <path d="M3 6h18" />
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                <line x1="10" y1="11" x2="10" y2="17" />
                <line x1="14" y1="11" x2="14" y2="17" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <h3 id="modal-title" className="text-lg font-bold text-slate-900 leading-tight">
                Delete User & Cascade All Data
              </h3>
              <p className="text-xs text-red-700 mt-1 font-medium">
                This action is permanent and cannot be undone.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
              aria-label="Close dialog"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-4">
          {/* Target User Info Summary */}
          <div className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-xs shrink-0 tracking-wider">
                {getInitials(user.username || user.email)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-900 text-sm truncate">
                    {user.username}
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                    {user.role}
                  </span>
                </div>
                <span className="text-xs text-slate-500 truncate block">
                  {user.email}
                </span>
              </div>
            </div>

            {/* Quick stats */}
            {(user.totalContacts !== undefined || user.totalCampaigns !== undefined) && (
              <div className="text-right text-[11px] text-slate-500 font-mono shrink-0">
                <div>{(user.totalContacts || 0).toLocaleString()} contacts</div>
                <div>{(user.totalCampaigns || 0).toLocaleString()} campaigns</div>
              </div>
            )}
          </div>

          {/* Cascade Deletion Scope List */}
          <div className="rounded-xl border border-amber-200/70 bg-amber-50/50 p-3.5 text-xs text-amber-900 space-y-2">
            <div className="font-semibold flex items-center gap-1.5 text-amber-950">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-amber-600">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span>Cascade Deletion Scope</span>
            </div>
            <p className="text-[11px] text-amber-800">
              Deleting this user will permanently remove all associated tenant resources from the database:
            </p>
            <ul className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] list-disc list-inside text-amber-900/90 pl-1 font-medium">
              <li>WABA credentials & tokens</li>
              <li>Customer contact records</li>
              <li>Conversations & messages</li>
              <li>Broadcast campaigns</li>
              <li>Chatbot flows & sessions</li>
              <li>Uploaded media assets</li>
              <li>Catalogs & products</li>
              <li>WhatsApp orders</li>
              <li>Assigned support tickets</li>
              <li>Team agent accounts</li>
            </ul>
          </div>

          {/* Confirmation Input Field */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              To confirm, type <span className="font-mono text-red-600 font-bold">{expectedConfirmText}</span> or <span className="font-mono text-red-600 font-bold">DELETE</span>:
            </label>
            <input
              type="text"
              value={confirmInput}
              onChange={(e) => setConfirmInput(e.target.value)}
              placeholder={`Type "${expectedConfirmText}" to confirm`}
              disabled={isDeleting}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-red-500/20 focus:border-red-500 font-mono transition"
              autoFocus
            />
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
        </div>

        {/* Modal Actions */}
        <div className="p-4 px-6 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium text-xs transition cursor-pointer shadow-2xs disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={handleDelete}
            disabled={!isConfirmed || isDeleting}
            className={`px-4 py-2 rounded-lg font-semibold text-xs transition cursor-pointer shadow-sm inline-flex items-center gap-2 ${
              isConfirmed && !isDeleting
                ? "bg-red-600 hover:bg-red-700 text-white"
                : "bg-red-300 text-white/90 cursor-not-allowed"
            }`}
          >
            {isDeleting ? (
              <>
                <svg className="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Deleting with cascade...</span>
              </>
            ) : (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                  <path d="M3 6h18" />
                  <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                  <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                </svg>
                <span>Delete Account & All Data</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
