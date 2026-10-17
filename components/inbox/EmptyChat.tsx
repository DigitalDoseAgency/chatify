"use client";

import React from "react";
import { LockClosedIcon } from "./icons";

interface EmptyChatProps {
  initialPhone?: string | null;
}

export const EmptyChat: React.FC<EmptyChatProps> = ({ initialPhone }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-[#f8fafc] select-none">
      <div className="max-w-sm mx-auto flex flex-col items-center">
        {/* Minimalist Chat Icon */}
        <div className="w-14 h-14 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-center text-slate-400 mb-4">
          <svg
            className="w-7 h-7 text-emerald-600"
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

        <h3 className="text-base font-semibold text-slate-900 tracking-tight">
          {initialPhone ? "No Conversation Found" : "Select a Conversation"}
        </h3>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed max-w-xs">
          {initialPhone ? (
            <>
              No previous conversation found for{" "}
              <span className="font-mono font-medium text-slate-800">{initialPhone}</span>
              . Choose another chat from the left or send an approved template to start.
            </>
          ) : (
            "Choose a customer from the left list to view their message history, reply in real time, or send templates."
          )}
        </p>

        {/* Security & Status Badge */}
        <div className="mt-8 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100/80 border border-slate-200 text-[11px] text-slate-500">
          <LockClosedIcon className="w-3.5 h-3.5 text-slate-400" />
          <span>Official WhatsApp Cloud • End-to-End Encrypted</span>
        </div>
      </div>
    </div>
  );
};

