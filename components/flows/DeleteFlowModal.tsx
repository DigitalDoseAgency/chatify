"use client";

import React, { useEffect } from "react";
import { type FlowSummary } from "@/lib/types/flows";

interface DeleteFlowModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  flow: FlowSummary | null;
  isDeleting: boolean;
}

export default function DeleteFlowModal({
  isOpen,
  onClose,
  onConfirm,
  flow,
  isDeleting,
}: DeleteFlowModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isDeleting) onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose, isDeleting]);

  if (!isOpen || !flow) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-xl shadow-xl border border-slate-200 p-6 overflow-hidden space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Warning Icon Badge */}
        <div className="w-11 h-11 rounded-lg bg-red-50 border border-red-200 text-red-600 flex items-center justify-center mx-auto shadow-xs">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-5 h-5"
          >
            <path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            <line x1="10" y1="11" x2="10" y2="17" />
            <line x1="14" y1="11" x2="14" y2="17" />
          </svg>
        </div>

        {/* Content */}
        <div className="text-center space-y-1.5">
          <h3 className="text-base font-bold text-slate-800 tracking-tight">
            Delete Automation Flow
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to permanently delete flow{" "}
            <span className="font-semibold text-slate-800 bg-slate-100 px-1.5 py-0.5 rounded">
              {flow.name}
            </span>
            ?
          </p>
        </div>

        {/* Flow Quick Summary Card */}
        <div className="p-3.5 bg-slate-50 rounded-lg border border-slate-200 text-xs space-y-1.5">
          <div className="flex items-center justify-between text-slate-600">
            <span className="font-semibold">Status:</span>
            <span
              className={`font-bold capitalize ${
                flow.status === "active" ? "text-emerald-700" : "text-slate-500"
              }`}
            >
              {flow.status}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span className="font-semibold">Configured Nodes:</span>
            <span className="font-semibold text-slate-800">
              {flow.nodeCount} {flow.nodeCount === 1 ? "Node" : "Nodes"}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-600">
            <span className="font-semibold">Trigger Keywords:</span>
            <span className="font-semibold text-slate-800">
              {flow.triggers && flow.triggers.length > 0
                ? flow.triggers.join(", ")
                : "None"}
            </span>
          </div>
        </div>

        {/* Danger Alert Notice */}
        <div className="p-3 bg-red-50/80 rounded-lg border border-red-200 text-[11px] text-red-700 leading-normal flex items-start gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-4 h-4 text-red-600 shrink-0 mt-0.5"
          >
            <path
              fillRule="evenodd"
              d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
              clipRule="evenodd"
            />
          </svg>
          <div>
            <strong>Permanent Action:</strong> All configured nodes, branching connections, and triggers will be permanently deleted. Incoming WhatsApp messages will no longer route to this bot flow.
          </div>
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            className="w-full py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors cursor-pointer shadow-2xs hover:border-slate-300"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 shadow-sm transition-all cursor-pointer disabled:opacity-50"
          >
            {isDeleting ? (
              <>
                <svg
                  className="animate-spin -ml-1 mr-1 h-3.5 w-3.5 text-white"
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
                <span>Deleting...</span>
              </>
            ) : (
              <span>Delete Flow</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
