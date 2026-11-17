"use client";

import React, {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { MessageItemData } from "./types";
import { MessageBubble } from "./MessageBubble";

interface MessageListProps {
  conversationId?: number | string;
  messages: MessageItemData[];
  loadingMessages?: boolean;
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
  conversationId,
  messages,
  loadingMessages = false,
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

  // Track conversation and scroll state
  const prevConvIdRef = useRef<number | string | undefined>(conversationId);
  const prevMessagesRef = useRef<MessageItemData[]>(messages);
  const isNearBottomRef = useRef(true);
  const isInitialScrollDoneRef = useRef(false);
  const prevScrollHeightRef = useRef(0);
  const prevScrollTopRef = useRef(0);
  const isLoadingOlderRef = useRef(false);

  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);

  // Scroll to bottom immediately (used on open / switch conversation)
  const scrollToBottomInstant = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    container.scrollTop = container.scrollHeight;
    bottomRef.current?.scrollIntoView({ behavior: "auto" });
    isNearBottomRef.current = true;
    setShowScrollBottomBtn(false);
  }, []);

  // Smooth scroll to bottom (used on new outbound/inbound messages while near bottom)
  const scrollToBottomSmooth = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    isNearBottomRef.current = true;
    setShowScrollBottomBtn(false);
  }, []);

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

  // Scroll event handler: track distance from bottom and floating button visibility
  const handleScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    isNearBottomRef.current = distanceFromBottom < 120;
    setShowScrollBottomBtn(distanceFromBottom > 240);
  }, []);

  // Reset scroll state whenever conversationId changes
  useEffect(() => {
    if (prevConvIdRef.current !== conversationId) {
      prevConvIdRef.current = conversationId;
      isInitialScrollDoneRef.current = false;
      isNearBottomRef.current = true;
      setShowScrollBottomBtn(false);
    }
  }, [conversationId]);

  // Handle message updates (initial open, load older pagination, or new message appended)
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prevMessages = prevMessagesRef.current;
    const currMessages = messages;

    // 1. Detect if older messages were prepended
    const wasPrependingOlder =
      isLoadingOlderRef.current ||
      (prevMessages.length > 0 &&
        currMessages.length > prevMessages.length &&
        prevMessages[0]?.id !== currMessages[0]?.id &&
        prevMessages[prevMessages.length - 1]?.id ===
          currMessages[currMessages.length - 1]?.id);

    if (wasPrependingOlder) {
      isLoadingOlderRef.current = false;
      if (prevScrollHeightRef.current > 0) {
        const heightDiff = container.scrollHeight - prevScrollHeightRef.current;
        container.scrollTop = prevScrollTopRef.current + heightDiff;
      }
      prevMessagesRef.current = currMessages;
      return;
    }

    // 2. Check if this is initial load for a conversation or first time messages appear
    const isConvChange = prevConvIdRef.current !== conversationId;
    const isFirstMessagesLoad = !isInitialScrollDoneRef.current && currMessages.length > 0;

    if (isConvChange || isFirstMessagesLoad) {
      isInitialScrollDoneRef.current = true;
      prevConvIdRef.current = conversationId;

      // Immediately display from the last message (bottom of chat)
      scrollToBottomInstant();

      // Additional passes to account for asynchronously rendered bubbles, media, and fonts
      const raf = requestAnimationFrame(() => {
        scrollToBottomInstant();
      });
      const t1 = setTimeout(() => scrollToBottomInstant(), 50);
      const t2 = setTimeout(() => scrollToBottomInstant(), 150);
      const t3 = setTimeout(() => scrollToBottomInstant(), 300);

      prevMessagesRef.current = currMessages;
      return () => {
        cancelAnimationFrame(raf);
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }

    // 3. New message arrived at the bottom
    if (currMessages.length > prevMessages.length) {
      const lastMsg = currMessages[currMessages.length - 1];
      const isOutbound = lastMsg?.direction === "outbound";

      // If sent by user/agent or user is already viewing the bottom, scroll smoothly down
      if (isOutbound || isNearBottomRef.current) {
        scrollToBottomSmooth();
      }
    }

    prevMessagesRef.current = currMessages;
  }, [messages, conversationId, scrollToBottomInstant, scrollToBottomSmooth]);

  // ResizeObserver: keeps view anchored to the bottom as media/images/stickers finish loading
  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;

    const ro = new ResizeObserver(() => {
      if (isNearBottomRef.current) {
        container.scrollTop = container.scrollHeight;
      }
    });

    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // Initial scroll on mount
  useEffect(() => {
    scrollToBottomInstant();
  }, [scrollToBottomInstant]);

  // Load older messages trigger handler with scroll anchor preservation
  const handleLoadOlderClick = () => {
    const container = containerRef.current;
    if (container) {
      prevScrollHeightRef.current = container.scrollHeight;
      prevScrollTopRef.current = container.scrollTop;
      isLoadingOlderRef.current = true;
    }
    onLoadOlder?.();
  };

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
    <div className="flex-1 relative min-h-0 flex flex-col">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-3 bg-[#f8fafc]"
      >
        {/* Load Older Messages Trigger */}
        {hasMoreOlder && (
          <div className="flex justify-center pb-2">
            <button
              onClick={handleLoadOlderClick}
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

        {/* Message Content, Skeletons, or Empty State */}
        {loadingMessages && messages.length === 0 ? (
          <div className="flex-1 flex flex-col justify-end space-y-3 py-6 px-2 animate-pulse min-h-[300px]">
            <div className="flex justify-start">
              <div className="w-48 h-10 bg-slate-200/70 rounded-2xl rounded-tl-xs" />
            </div>
            <div className="flex justify-end">
              <div className="w-56 h-12 bg-emerald-100/70 rounded-2xl rounded-tr-xs" />
            </div>
            <div className="flex justify-start">
              <div className="w-64 h-14 bg-slate-200/70 rounded-2xl rounded-tl-xs" />
            </div>
            <div className="flex justify-end">
              <div className="w-40 h-10 bg-emerald-100/70 rounded-2xl rounded-tr-xs" />
            </div>
          </div>
        ) : messages.length === 0 ? (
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

      {/* Floating Scroll to Bottom Button */}
      {showScrollBottomBtn && messages.length > 0 && (
        <button
          type="button"
          onClick={scrollToBottomSmooth}
          className="absolute bottom-4 right-6 p-2.5 rounded-full bg-white border border-slate-200/90 text-slate-600 shadow-md hover:bg-slate-50 hover:text-emerald-600 hover:border-emerald-200 transition-all cursor-pointer z-10 flex items-center justify-center animate-in fade-in zoom-in-95 duration-150"
          title="Scroll to latest message"
          aria-label="Scroll to latest message"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
          </svg>
        </button>
      )}
    </div>
  );
};
