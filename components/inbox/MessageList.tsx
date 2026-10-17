"use client";

import React, { useEffect, useRef } from "react";
import { MessageItemData } from "./types";
import { MessageBubble } from "./MessageBubble";

interface MessageListProps {
  messages: MessageItemData[];
  loadingOlder?: boolean;
  hasMoreOlder?: boolean;
  onLoadOlder?: () => void;
  onRetryMessage?: (msg: MessageItemData) => void;
  onReplyMessage?: (msg: MessageItemData) => void;
  onScrollToMessage?: (messageId: string) => void;
  isSelectionMode?: boolean;
  selectedMessageIds?: string[];
  onToggleSelectMessage?: (messageId: string) => void;
}

function formatDateHeader(dateVal: string | Date): string {
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "";
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday =
      d.getDate() === yesterday.getDate() &&
      d.getMonth() === yesterday.getMonth() &&
      d.getFullYear() === yesterday.getFullYear();

    if (isToday) return "Today";
    if (isYesterday) return "Yesterday";

    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export const MessageList: React.FC<MessageListProps> = ({
  messages,
  loadingOlder = false,
  hasMoreOlder = false,
  onLoadOlder,
  onRetryMessage,
  onReplyMessage,
  onScrollToMessage,
  isSelectionMode = false,
  selectedMessageIds = [],
  onToggleSelectMessage,
}) => {
  const bottomRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const prevMessagesLengthRef = useRef(messages.length);

  // Smooth scroll to message with emerald highlight pulse
  const handleScrollToMessage = (targetId: string) => {
    if (!targetId) return;
    if (onScrollToMessage) {
      onScrollToMessage(targetId);
      return;
    }
    let el = document.getElementById(`msg-${targetId}`);
    if (!el) {
      el = document.querySelector(`[data-meta-id="${targetId}"]`) as HTMLElement;
    }
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-emerald-500", "ring-offset-2", "bg-emerald-50/50");
      setTimeout(() => {
        el?.classList.remove("ring-2", "ring-emerald-500", "ring-offset-2", "bg-emerald-50/50");
      }, 2000);
    }
  };

  // Auto-scroll to bottom on new messages (unless user is viewing older messages)
  useEffect(() => {
    if (messages.length > prevMessagesLengthRef.current) {
      const container = containerRef.current;
      if (container) {
        const isNearBottom =
          container.scrollHeight - container.scrollTop - container.clientHeight < 180;
        // If near bottom or sending own message, scroll down
        if (isNearBottom || messages[messages.length - 1]?.direction === "outbound") {
          bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }
      }
    }
    prevMessagesLengthRef.current = messages.length;
  }, [messages]);

  // Initial scroll to bottom on mount
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
  }, []);

  // Group messages by date with duplicate protection
  const grouped: { date: string; items: MessageItemData[] }[] = [];
  const seenIds = new Set<string>();

  messages.forEach((msg) => {
    if (seenIds.has(msg.id)) return;
    seenIds.add(msg.id);

    const dateKey = formatDateHeader(msg.createdAt) || "Earlier";
    const lastGroup = grouped[grouped.length - 1];
    if (lastGroup && lastGroup.date === dateKey) {
      lastGroup.items.push(msg);
    } else {
      grouped.push({ date: dateKey, items: [msg] });
    }
  });

  return (
    <div
      ref={containerRef}
      className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3 bg-[#f8fafc]"
    >
      {/* Load Older Messages Trigger */}
      {hasMoreOlder && (
        <div className="flex justify-center pb-2">
          <button
            onClick={onLoadOlder}
            disabled={loadingOlder}
            className="px-3.5 py-1 bg-white border border-slate-200/80 text-xs font-semibold text-slate-600 rounded-full shadow-2xs hover:bg-slate-50 disabled:opacity-50 cursor-pointer transition-all flex items-center gap-1.5"
          >
            {loadingOlder ? (
              <>
                <svg className="w-3.5 h-3.5 animate-spin text-emerald-600" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                </svg>
                <span>Loading earlier messages...</span>
              </>
            ) : (
              <>
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 10l7-7m0 0l7 7m-7-7v18" />
                </svg>
                <span>Load earlier messages</span>
              </>
            )}
          </button>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-full text-center text-slate-400 py-16">
          <div className="w-12 h-12 rounded-2xl bg-white border border-slate-200/80 shadow-2xs flex items-center justify-center mb-3 text-slate-400">
            <svg
              className="w-6 h-6 text-emerald-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
          </div>
          <p className="text-sm font-semibold text-slate-700">No messages in this chat yet</p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs">
            Start the conversation with free-form text or send an approved WhatsApp template below.
          </p>
        </div>
      ) : (
        grouped.map((group, groupIdx) => (
          <div key={`${group.date}-${groupIdx}`} className="space-y-1">
            {/* Centered date divider */}
            <div className="flex justify-center my-3">
              <span className="bg-white/90 backdrop-blur-xs text-slate-500 text-[10px] font-semibold px-3 py-0.5 rounded-full shadow-2xs border border-slate-200/70 tracking-wide uppercase">
                {group.date}
              </span>
            </div>

            {/* Message bubbles in this group */}
            {group.items.map((msg) => (
              <MessageBubble
                key={msg.id}
                message={msg}
                onRetry={onRetryMessage}
                onReply={onReplyMessage}
                onScrollToMessage={handleScrollToMessage}
                isSelectionMode={isSelectionMode}
                isSelected={selectedMessageIds.includes(msg.id)}
                onToggleSelect={onToggleSelectMessage}
              />
            ))}
          </div>
        ))
      )}

      <div ref={bottomRef} />
    </div>
  );
};
