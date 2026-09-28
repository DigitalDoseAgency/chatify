"use client";

import React from "react";
import { LightningIcon, DocumentTextIcon, LockClosedIcon } from "./icons";

interface EmptyChatProps {
  initialPhone?: string | null;
}

export const EmptyChat: React.FC<EmptyChatProps> = ({ initialPhone }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#f8fafc] select-none">
      <div className="max-w-md mx-auto flex flex-col items-center">
        {/* Sleek Brand Icon */}
        <div className="relative mb-6">
          <div className="absolute -inset-2 bg-emerald-500/10 rounded-full blur-xl" />
          <div className="relative w-16 h-16 rounded-3xl bg-white border border-slate-200/80 shadow-sm flex items-center justify-center text-emerald-600">
            <svg
              className="w-8 h-8"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.75}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
          </div>
        </div>

        <h3 className="text-lg font-bold text-slate-900 tracking-tight">
          {initialPhone ? "No Conversation Yet" : "WhatsApp Live Inbox"}
        </h3>
        <p className="text-xs text-slate-500 max-w-sm mt-1.5 leading-relaxed">
          {initialPhone ? (
            <>
              No existing chat found for{" "}
              <strong className="font-mono text-slate-800">{initialPhone}</strong>
              . Select an existing conversation from the left or broadcast a campaign template to begin.
            </>
          ) : (
            "Select a customer conversation from the left to view history, reply in real time, or send approved WhatsApp templates."
          )}
        </p>

        {/* Feature Highlights */}
        <div className="mt-8 grid grid-cols-2 gap-3 w-full text-left">
          <div className="p-3 rounded-2xl bg-white border border-slate-200/70 shadow-2xs">
            <div className="text-emerald-600 font-semibold text-xs flex items-center gap-1.5">
              <LightningIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Live Two-Way</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Real-time inbound and outbound messaging via official webhooks.
            </p>
          </div>

          <div className="p-3 rounded-2xl bg-white border border-slate-200/70 shadow-2xs">
            <div className="text-emerald-600 font-semibold text-xs flex items-center gap-1.5">
              <DocumentTextIcon className="w-3.5 h-3.5 shrink-0" />
              <span>Templates</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Re-engage customers outside 24h with approved Meta templates.
            </p>
          </div>
        </div>

        {/* Encryption & API Badge */}
        <div className="mt-8 flex items-center gap-2 text-[11px] text-slate-400">
          <LockClosedIcon className="w-3.5 h-3.5 text-slate-400" />
          <span>Meta WhatsApp Cloud API • End-to-End Encrypted</span>
        </div>
      </div>
    </div>
  );
};
