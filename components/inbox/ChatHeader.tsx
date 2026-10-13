"use client";

import React, { useState } from "react";
import {
  ConversationItemData,
  CustomerServiceWindowState,
  formatDisplayPhoneNumber,
  getAvatarColor,
} from "./types";
import {
  ChevronLeftIcon,
  UserIcon,
  LockClosedIcon,
  CheckIcon,
  DocumentDuplicateIcon,
  ArrowPathIcon,
  UserCircleIcon,
  TrashIcon,
} from "./icons";

interface ChatHeaderProps {
  conversation: ConversationItemData;
  serviceWindow?: CustomerServiceWindowState;
  onBack?: () => void;
  onRefreshMessages?: () => void;
  loadingMessages?: boolean;
  onOpenProfile?: () => void;
  isProfileOpen?: boolean;
  onDeleteChat?: () => void;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  conversation,
  serviceWindow,
  onBack,
  onRefreshMessages,
  loadingMessages = false,
  onOpenProfile,
  isProfileOpen = false,
  onDeleteChat,
}) => {
  const [copied, setCopied] = useState(false);

  const isWindowActive = serviceWindow?.isActive ?? true;
  const hoursLeft = serviceWindow?.hoursRemaining ?? 24;

  const hasContactName = Boolean(conversation.contactName && conversation.contactName.trim());
  const contactName = conversation.contactName?.trim();
  const formattedPhone = formatDisplayPhoneNumber(conversation.customerPhoneNumber);

  const primaryTitle = hasContactName ? contactName : formattedPhone;
  const initials = hasContactName
    ? contactName!
        .split(" ")
        .filter(Boolean)
        .map((p) => p[0])
        .slice(0, 2)
        .join("")
        .toUpperCase()
    : "";

  const avatarColor = getAvatarColor(contactName || conversation.customerPhoneNumber);

  const handleCopyPhone = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (conversation.customerPhoneNumber) {
      navigator.clipboard.writeText(conversation.customerPhoneNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="h-16 px-4 sm:px-5 border-b border-slate-200/80 bg-white flex items-center justify-between shrink-0 shadow-2xs z-10">
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {/* Mobile Back Button */}
        {onBack && (
          <button
            onClick={onBack}
            className="md:hidden p-1.5 -ml-1 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
            title="Back to chats"
          >
            <ChevronLeftIcon className="w-5 h-5" />
          </button>
        )}

        {/* Contact Info Header Button (Click to open profile) */}
        <button
          type="button"
          onClick={onOpenProfile}
          title="Click to view contact profile"
          className="flex items-center gap-3 min-w-0 text-left p-1.5 -ml-1 rounded-xl hover:bg-slate-100/80 active:bg-slate-200/70 transition-all cursor-pointer group"
        >
          {/* Contact Avatar */}
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs shrink-0 border transition-all group-hover:shadow-xs group-hover:scale-105 ${avatarColor.bg} ${avatarColor.text} ${avatarColor.border}`}
          >
            {hasContactName && initials ? (
              initials
            ) : (
              <UserIcon className="w-5 h-5 opacity-70" />
            )}
          </div>

          {/* Name & Subtitle */}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 group-hover:text-emerald-700 transition-colors truncate leading-tight">
                {primaryTitle}
              </h2>
              {conversation.contactCategory && (
                <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 rounded-full">
                  {conversation.contactCategory}
                </span>
              )}
              {conversation.referralHeadline && (
                <span
                  title={`Ad Lead: ${conversation.referralHeadline}`}
                  className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80 rounded-full max-w-[160px] truncate"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                  {conversation.referralHeadline}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
              {hasContactName && (
                <span className="font-mono text-slate-500 text-[11px] truncate">
                  {formattedPhone}
                </span>
              )}
              {conversation.contactCompany && (
                <span className="text-slate-400 truncate text-[11px]">
                  {hasContactName ? `• ${conversation.contactCompany}` : conversation.contactCompany}
                </span>
              )}
            </div>
          </div>
        </button>
      </div>

      {/* Right Actions: 72h / 24h Window Badge & Utilities */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Check 72h Free Conversation Window first */}
        {(() => {
          const freeExpiresTime = conversation.freeWindowExpiresAt
            ? new Date(conversation.freeWindowExpiresAt).getTime()
            : 0;
          const now = Date.now();
          const isFreeWindowValid = Boolean(
            conversation.isFreeWindowActive && freeExpiresTime > now
          );
          const freeHoursLeft = isFreeWindowValid
            ? Math.max(1, Math.round((freeExpiresTime - now) / (1000 * 60 * 60)))
            : 0;

          if (isFreeWindowValid) {
            return (
              <div
                title={`72-Hour CTWA Free Conversation Window is active (~${freeHoursLeft}h remaining). Free-form messages & templates have $0 Meta conversation fee.`}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-purple-50 border border-purple-200/80 text-purple-700 text-xs rounded-full font-medium shadow-2xs"
              >
                <span className="w-2 h-2 rounded-full bg-purple-500 animate-pulse" />
                <span className="hidden sm:inline font-semibold">72h Free Window:</span>
                <span>~{freeHoursLeft}h ($0 Fee)</span>
              </div>
            );
          }

          if (isWindowActive) {
            return (
              <div
                title={`Customer service window is active (~${hoursLeft}h left). Free-form messaging is allowed.`}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-xs rounded-full font-medium shadow-2xs"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="hidden sm:inline font-semibold">24h Window:</span>
                <span>~{hoursLeft}h left</span>
              </div>
            );
          }

          return (
            <div
              title="24h customer window expired. WhatsApp policy requires an approved template message to re-engage."
              className="flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 text-xs rounded-full font-medium shadow-2xs"
            >
              <LockClosedIcon className="w-3.5 h-3.5 text-amber-600" />
              <span className="font-semibold">Template Required</span>
            </div>
          );
        })()}

        {/* Copy Phone Number */}
        <button
          type="button"
          onClick={handleCopyPhone}
          title={copied ? "Copied!" : "Copy phone number"}
          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer relative"
        >
          {copied ? (
            <CheckIcon className="w-4 h-4 text-emerald-600" />
          ) : (
            <DocumentDuplicateIcon className="w-4 h-4" />
          )}
        </button>

        {/* Refresh Messages */}
        {onRefreshMessages && (
          <button
            type="button"
            onClick={onRefreshMessages}
            disabled={loadingMessages}
            title="Refresh messages"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            <ArrowPathIcon
              className={`w-4 h-4 ${loadingMessages ? "animate-spin text-emerald-600" : ""}`}
            />
          </button>
        )}

        {/* Delete Chat Button */}
        {onDeleteChat && (
          <button
            type="button"
            onClick={onDeleteChat}
            title="Delete chat from database"
            aria-label="Delete chat"
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer group"
          >
            <TrashIcon className="w-4 h-4 group-hover:scale-105 transition-transform" />
          </button>
        )}

        {/* User Profile Toggle Button */}
        {onOpenProfile && (
          <button
            type="button"
            onClick={onOpenProfile}
            title={isProfileOpen ? "Close contact profile" : "View contact profile"}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isProfileOpen
                ? "bg-emerald-100 text-emerald-800 shadow-2xs"
                : "text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            }`}
          >
            <UserCircleIcon className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
};
