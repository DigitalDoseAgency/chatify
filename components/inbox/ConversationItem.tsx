"use client";

import React from "react";
import {
  ConversationItemData,
  formatDisplayPhoneNumber,
  formatRelativeTime,
  getAvatarColor,
} from "./types";
import { UserIcon, TrashIcon } from "./icons";

interface ConversationItemProps {
  conversation: ConversationItemData;
  isSelected: boolean;
  onSelect: (conv: ConversationItemData) => void;
  onDelete?: (conv: ConversationItemData) => void;
}

function getDisplaySnippet(conversation: ConversationItemData): string {
  if (!conversation.message) return "No messages yet — start chat";
  if (
    conversation.whatsappMessageType === "unsupported" ||
    conversation.message.startsWith("⚠️ [Unsupported message") ||
    conversation.message.startsWith("[Unsupported message")
  ) {
    return "Unsupported message";
  }
  return conversation.message;
}

export const ConversationItem: React.FC<ConversationItemProps> = ({
  conversation,
  isSelected,
  onSelect,
  onDelete,
}) => {
  const hasContactName = Boolean(conversation.contactName && conversation.contactName.trim());
  const contactName = conversation.contactName?.trim();
  const formattedPhone = formatDisplayPhoneNumber(conversation.customerPhoneNumber);
  const hasUnread = conversation.unreadCount > 0;

  // Primary title: Contact Name if available, otherwise formatted phone
  const primaryTitle = hasContactName ? contactName : formattedPhone;

  // Initials for avatar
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

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(conversation)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(conversation);
        }
      }}
      className={`group relative w-full text-left px-3.5 py-3 flex items-center gap-3 transition-colors border-b border-slate-100/80 cursor-pointer select-none outline-none focus-visible:bg-slate-100/90 ${
        isSelected
          ? "bg-slate-100/80 before:absolute before:left-0 before:top-0 before:bottom-0 before:w-1 before:bg-emerald-600"
          : "hover:bg-slate-50/90 bg-white"
      }`}
    >
      {/* Avatar */}
      <div
        className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs shrink-0 border transition-all ${
          isSelected ? "ring-2 ring-emerald-600/20 shadow-xs" : ""
        } ${avatarColor.bg} ${avatarColor.text} ${avatarColor.border}`}
      >
        {hasContactName && initials ? (
          initials
        ) : (
          <UserIcon className="w-5 h-5 opacity-70" />
        )}
      </div>

      {/* Info Column */}
      <div className="flex-1 min-w-0">
        {/* Row 1: Title + Timestamp & Action */}
        <div className="flex items-center justify-between gap-1.5 mb-1">
          <span
            className={`text-sm truncate leading-tight ${
              hasUnread
                ? "text-slate-950 font-bold"
                : isSelected
                ? "text-slate-900 font-bold"
                : "text-slate-800 font-semibold"
            }`}
          >
            {primaryTitle}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`text-[11px] font-medium transition-opacity ${
                hasUnread ? "text-emerald-700 font-bold" : "text-slate-400"
              }`}
            >
              {conversation.message ? formatRelativeTime(conversation.lastMessageAt) : "Contact"}
            </span>

            {onDelete && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(conversation);
                }}
                title="Delete chat"
                aria-label={`Delete chat with ${primaryTitle}`}
                className="opacity-70 md:opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 -mr-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-all cursor-pointer"
              >
                <TrashIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Message Snippet + Unread Pill or Category */}
        <div className="flex items-center justify-between gap-2">
          <p
            className={`text-xs truncate leading-tight ${
              hasUnread
                ? "text-slate-800 font-medium"
                : conversation.message
                ? "text-slate-500 font-normal"
                : "text-emerald-600 font-medium"
            }`}
          >
            {getDisplaySnippet(conversation)}
          </p>

          <div className="shrink-0 flex items-center gap-1.5">
            {conversation.referralSourceId && (
              <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 rounded-md tracking-tight flex items-center gap-1">
                <span className="w-1 h-1 rounded-full bg-slate-500" />
                Ad
              </span>
            )}
            {conversation.contactCategory && !hasUnread && (
              <span className="px-1.5 py-0.5 text-[9px] font-semibold bg-slate-100 text-slate-600 rounded">
                {conversation.contactCategory}
              </span>
            )}
            {hasUnread && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold shadow-xs">
                {conversation.unreadCount > 99 ? "99+" : conversation.unreadCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
