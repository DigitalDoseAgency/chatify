"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { type SessionUser } from "@/lib/auth";
import { type BusinessCredential } from "@/lib/db/schema";
import {
  ConversationItemData,
  MessageItemData,
  CustomerServiceWindowState,
  MediaAttachment,
} from "./types";
import { ConversationList } from "./ConversationList";
import { ChatWindow } from "./ChatWindow";
import { EmptyChat } from "./EmptyChat";
import { UserProfileDrawer } from "./UserProfileDrawer";
import { TemplateSelectorModal } from "./TemplateSelectorModal";
import { DeleteChatModal } from "./DeleteChatModal";

import { useSocket } from "@/hooks/useSocket";

interface InboxPageProps {
  user: SessionUser;
  credential?: BusinessCredential | null;
  initialPhone?: string | null;
}

const STATUS_RANKS: Record<string, number> = {
  pending: 0,
  sent: 1,
  delivered: 2,
  read: 3,
};

function getHigherStatus(currentStatus: string, incomingStatus: string): string {
  if (incomingStatus === "failed") {
    const currentRank = STATUS_RANKS[currentStatus] ?? 0;
    return currentRank >= 2 ? currentStatus : "failed";
  }

  const currentRank = STATUS_RANKS[currentStatus] ?? 0;
  const newRank = STATUS_RANKS[incomingStatus] ?? 0;
  return newRank > currentRank ? incomingStatus : currentStatus;
}

export const InboxPage: React.FC<InboxPageProps> = ({
  user,
  credential,
  initialPhone,
}) => {
  const [conversations, setConversations] = useState<ConversationItemData[]>(
    [],
  );
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [messages, setMessages] = useState<MessageItemData[]>([]);
  const [serviceWindow, setServiceWindow] = useState<
    CustomerServiceWindowState | undefined
  >();
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<
    "all" | "unread" | "contacts"
  >("all");
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const [showConnectingBanner, setShowConnectingBanner] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [profileTemplateModalOpen, setProfileTemplateModalOpen] =
    useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [conversationToDelete, setConversationToDelete] =
    useState<ConversationItemData | null>(null);
  const [deleteModalInitialStep, setDeleteModalInitialStep] =
    useState<"choose" | "confirm-entire">("choose");
  const [isDeletingChat, setIsDeletingChat] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([]);
  const [activeTypingAgent, setActiveTypingAgent] = useState<{
    agentName: string;
    timeoutId?: NodeJS.Timeout;
  } | null>(null);

  useEffect(() => {
    setActiveTypingAgent(null);
    setIsSelectionMode(false);
    setSelectedMessageIds([]);
  }, [selectedId]);

  // Reference for active conversation in socket callbacks
  const selectedIdRef = useRef(selectedId);

  selectedIdRef.current = selectedId;

  // Cache recent status receipts to prevent race conditions with in-flight send requests
  const recentStatusesRef = useRef<
    Map<
      string,
      {
        status: string;
        errorCode?: string | null;
        errorMessage?: string | null;
        timestamp: number;
      }
    >
  >(new Map());

  // Track pending read if message arrives while document/tab is hidden
  const pendingReadConversationIdRef = useRef<number | null>(null);

  // Helper: Mark conversation as read with browser tab visibility check
  const markConversationAsRead = useCallback((convId: number) => {
    const isVisible =
      typeof document !== "undefined" && document.visibilityState === "visible";
    if (isVisible) {
      pendingReadConversationIdRef.current = null;
      fetch(`/api/conversations/${convId}/read`, { method: "POST" });
      setConversations((prev) =>
        prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
      );
    } else {
      pendingReadConversationIdRef.current = convId;
    }
  }, []);

  // Flush pending read as soon as window or tab becomes focused and visible
  useEffect(() => {
    const handleVisibilityOrFocus = () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "visible" &&
        pendingReadConversationIdRef.current !== null
      ) {
        const convId = pendingReadConversationIdRef.current;
        pendingReadConversationIdRef.current = null;
        fetch(`/api/conversations/${convId}/read`, { method: "POST" });
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
        );
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
    };
  }, []);

  // 2. Fetch Messages for selected conversation
  const fetchMessages = useCallback(async (convId: number) => {
    setLoadingMessages(true);
    const start = Date.now();
    try {
      const res = await fetch(`/api/conversations/${convId}/messages?limit=50&t=${Date.now()}`, {
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
        },
      });
      const json = await res.json();
      if (json.success && json.data) {
        if (selectedIdRef.current !== null && selectedIdRef.current !== convId) {
          return;
        }
        const rawMsgs: MessageItemData[] = json.data.messages || [];
        // Deduplicate messages by id
        const seen = new Set<string>();
        const uniqueMsgs = rawMsgs.filter((m) => {
          if (seen.has(m.id)) return false;
          seen.add(m.id);
          return true;
        });

        setMessages(uniqueMsgs);
        setServiceWindow(json.data.customerServiceWindow);
        setHasMoreOlder(uniqueMsgs.length >= 50);

        // Mark as read immediately on open (with visibility check)
        markConversationAsRead(convId);
      }
    } catch (err) {
      console.error("[Inbox]: Error fetching messages:", err);
    } finally {
      const elapsed = Date.now() - start;
      if (elapsed < 300) {
        await new Promise((r) => setTimeout(r, 300 - elapsed));
      }
      setLoadingMessages(false);
    }
  }, [markConversationAsRead]);

  // 1. Fetch Conversations List (contacts & active threads)
  const fetchConversations = useCallback(async () => {
    setLoadingConversations(true);
    try {
      const res = await fetch(`/api/conversations?t=${Date.now()}`, {
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
        },
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setConversations(json.data);

        // 1. Auto-select by phone if opened via contacts "Open Chat" link
        if (initialPhone) {
          const cleanInit = initialPhone.replace(/\D/g, "");
          const matched = json.data.find((c: ConversationItemData) => {
            const cleanPhone = c.customerPhoneNumber.replace(/\D/g, "");
            return (
              cleanPhone.includes(cleanInit) || cleanInit.includes(cleanPhone)
            );
          });
          if (matched) {
            setSelectedId(matched.id);
            setMessages([]);
            setMobileShowChat(true);
            fetchMessages(matched.id);
            return;
          }
        }
        // By default, no chat is auto-selected; EmptyChat is displayed until user chooses a conversation
      }
    } catch (err) {
      console.error("[Inbox]: Error fetching conversations:", err);
    } finally {
      setLoadingConversations(false);
    }
  }, [initialPhone, fetchMessages]);

  // Dedicated manual refresh handler with minimum visual spin feedback
  const handleRefreshConversations = async () => {
    if (loadingConversations) return;
    setLoadingConversations(true);
    const start = Date.now();
    try {
      const res = await fetch(`/api/conversations?t=${Date.now()}`, {
        cache: "no-store",
        headers: {
          "Cache-Control": "no-cache, no-store, must-revalidate",
          Pragma: "no-cache",
        },
      });
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setConversations(json.data);
      }
      // If a chat is active, also refresh its messages & service window
      if (selectedIdRef.current) {
        await fetchMessages(selectedIdRef.current);
      }
    } catch (err) {
      console.error("[Inbox]: Error refreshing conversations:", err);
    } finally {
      const elapsed = Date.now() - start;
      if (elapsed < 500) {
        await new Promise((r) => setTimeout(r, 500 - elapsed));
      }
      setLoadingConversations(false);
    }
  };

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // 3. Load Older Messages Cursor Pagination
  const handleLoadOlder = async () => {
    if (!selectedId || messages.length === 0 || loadingOlder) return;

    setLoadingOlder(true);
    try {
      const oldestMessageDate = messages[0].createdAt;
      const res = await fetch(
        `/api/conversations/${selectedId}/messages?limit=50&before=${encodeURIComponent(
          String(oldestMessageDate),
        )}`,
      );
      const json = await res.json();
      if (json.success && json.data && Array.isArray(json.data.messages)) {
        const older: MessageItemData[] = json.data.messages;
        if (older.length > 0) {
          setMessages((prev) => {
            const combined = [...older, ...prev];
            const seen = new Set<string>();
            return combined.filter((m) => {
              if (seen.has(m.id)) return false;
              seen.add(m.id);
              return true;
            });
          });
          setHasMoreOlder(older.length >= 50);
        } else {
          setHasMoreOlder(false);
        }
      }
    } catch (err) {
      console.error("[Inbox]: Error loading older messages:", err);
    } finally {
      setLoadingOlder(false);
    }
  };

  // 4. Handle Conversation Selection
  const handleSelectConversation = (conv: ConversationItemData) => {
    if (conv.id === selectedId) {
      setMobileShowChat(true);
      return;
    }
    setSelectedId(conv.id);
    setMessages([]);
    setMobileShowChat(true);
    fetchMessages(conv.id);
  };

  // 4.1 Handle Contact Updated from Profile Drawer
  const handleContactUpdated = (updated: Partial<ConversationItemData>) => {
    setConversations((prev) =>
      prev.map((c) =>
        c.id === selectedIdRef.current ? { ...c, ...updated } : c,
      ),
    );
  };

  // 5. Real-Time Socket.IO Integration
  const effectiveUserId = user.tenantUserId || user.id;

  const { status: socketStatus, isConnected } = useSocket({
    userId: effectiveUserId,
    conversationId: selectedId,
    onNewMessage: (newMsg: MessageItemData) => {
      const isCurrentConv =
        selectedIdRef.current !== null &&
        String(newMsg.conversationId) === String(selectedIdRef.current);

      // If belongs to currently active conversation, append or reconcile
      if (isCurrentConv) {
        setMessages((prev) => {
          // 1. If already exists by DB id or metaMessageId, update in place without status regression
          const existingIndex = prev.findIndex(
            (m) =>
              m.id === newMsg.id ||
              (newMsg.metaMessageId &&
                m.metaMessageId === newMsg.metaMessageId),
          );
          if (existingIndex !== -1) {
            const updated = [...prev];
            const current = updated[existingIndex];
            updated[existingIndex] = {
              ...current,
              ...newMsg,
              status: getHigherStatus(current.status, newMsg.status),
            };
            return updated;
          }

          // 2. If outbound message arrived via socket before fetch finished, reconcile with pending optimistic message
          if (newMsg.direction === "outbound") {
            const optIndex = prev.findIndex(
              (m) =>
                m.isOptimistic &&
                m.direction === "outbound" &&
                (m.content === newMsg.content ||
                  m.messageType === newMsg.messageType),
            );
            if (optIndex !== -1) {
              const updated = [...prev];
              const current = updated[optIndex];
              const recent = newMsg.metaMessageId
                ? recentStatusesRef.current.get(newMsg.metaMessageId)
                : null;
              const effectiveStatus = recent
                ? getHigherStatus(newMsg.status, recent.status)
                : getHigherStatus(current.status, newMsg.status);

              updated[optIndex] = {
                ...newMsg,
                status: effectiveStatus,
                ...(recent?.errorCode ? { errorCode: recent.errorCode } : {}),
                ...(recent?.errorMessage ? { errorMessage: recent.errorMessage } : {}),
              };
              return updated;
            }
          }

          // 3. If inbound customer reply arrives, all preceding outbound messages in this conversation were delivered & read
          if (newMsg.direction === "inbound") {
            const cascaded = prev.map((m) => {
              if (
                m.direction === "outbound" &&
                (m.status === "sent" || m.status === "delivered" || m.status === "pending")
              ) {
                return { ...m, status: "read" };
              }
              return m;
            });
            return [...cascaded, newMsg];
          }

          return [...prev, newMsg];
        });

        // Mark as read if user has conversation open (gated on tab visibility)
        markConversationAsRead(newMsg.conversationId);

        // If inbound message arrived, 24h customer care window is reset to active
        if (newMsg.direction === "inbound") {
          setServiceWindow({
            isActive: true,
            hoursRemaining: 24,
            lastInboundAt: newMsg.createdAt,
          });
        }
      }

      // Update snippet & unread count in conversations sidebar
      setConversations((prev) => {
        const index = prev.findIndex((c) => String(c.id) === String(newMsg.conversationId));
        if (index === -1) {
          // New conversation appeared, re-fetch list
          fetchConversations();
          return prev;
        }
        const updated = [...prev];
        const current = updated[index];
        const isCurrentOpen =
          selectedIdRef.current !== null &&
          String(current.id) === String(selectedIdRef.current);
        const newUnread =
          newMsg.direction === "inbound" && !isCurrentOpen
            ? current.unreadCount + 1
            : current.unreadCount;

        const isUnsupportedMsg =
          newMsg.messageType === "unsupported" ||
          Boolean((newMsg.metadata as any)?.isUnsupported) ||
          Boolean(newMsg.content?.startsWith("[Unsupported message"));

        const cleanSnippet = isUnsupportedMsg
          ? "Unsupported message"
          : newMsg.content || current.message;

        updated[index] = {
          ...current,
          message: cleanSnippet,
          lastMessageAt: newMsg.createdAt,
          unreadCount: newUnread,
        };

        // Move active conversation to top of list
        return [updated[index], ...updated.filter((_, i) => i !== index)];
      });
    },
    onMessageStatus: ({
      conversationId,
      metaMessageId,
      status,
      errorCode,
      errorMessage,
    }) => {
      if (!metaMessageId) return;

      // 1. Cache status receipt to guarantee no in-flight fetch overwrites it
      recentStatusesRef.current.set(metaMessageId, {
        status,
        errorCode,
        errorMessage,
        timestamp: Date.now(),
      });

      const isCurrentConv =
        selectedIdRef.current !== null &&
        conversationId !== undefined &&
        String(conversationId) === String(selectedIdRef.current);

      if (isCurrentConv) {
        setMessages((prev) => {
          const targetIndex = prev.findIndex(
            (m) =>
              m.metaMessageId === metaMessageId ||
              m.whatsappMessageId === metaMessageId ||
              m.id === metaMessageId
          );

          if (targetIndex === -1) {
            // Reconcile with pending optimistic message if it hasn't received metaMessageId yet
            const optIndex = prev.findIndex(
              (m) => m.isOptimistic && m.direction === "outbound"
            );
            if (optIndex !== -1) {
              const updated = [...prev];
              const current = updated[optIndex];
              updated[optIndex] = {
                ...current,
                metaMessageId,
                status: getHigherStatus(current.status, status),
                ...(errorCode ? { errorCode } : {}),
                ...(errorMessage ? { errorMessage } : {}),
              };
              return updated;
            }
            return prev;
          }

          const targetMsg = prev[targetIndex];
          const newStatus = getHigherStatus(targetMsg.status, status);

          return prev.map((m, idx) => {
            if (idx === targetIndex) {
              return {
                ...m,
                status: newStatus,
                ...(errorCode ? { errorCode } : {}),
                ...(errorMessage ? { errorMessage } : {}),
              };
            }

            // If a message is read, all preceding outbound messages in this thread are also marked read
            if (
              newStatus === "read" &&
              m.direction === "outbound" &&
              (m.status === "sent" || m.status === "delivered" || m.status === "pending") &&
              new Date(m.createdAt).getTime() <= new Date(targetMsg.createdAt).getTime()
            ) {
              return {
                ...m,
                status: "read",
              };
            }

            return m;
          });
        });
      }

      // Update sidebar conversation thread if this receipt corresponds to its last message
      if (conversationId) {
        setConversations((prev) =>
          prev.map((c) => {
            if (
              String(c.id) === String(conversationId) &&
              (c.whatsappMessageId === metaMessageId || !c.whatsappMessageId)
            ) {
              return {
                ...c,
                ...(status === "read" ? { readAt: new Date() } : {}),
              };
            }
            return c;
          })
        );
      }
    },
    onConversationUpdated: (updatedConv: ConversationItemData) => {
      setConversations((prev) => {
        const idx = prev.findIndex((c) => String(c.id) === String(updatedConv.id));
        if (idx === -1) return [updatedConv, ...prev];
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...updatedConv };
        return copy.sort(
          (a, b) =>
            new Date(b.lastMessageAt).getTime() -
            new Date(a.lastMessageAt).getTime(),
        );
      });
    },
    onConversationRead: ({ conversationId }: { conversationId: number }) => {
      setConversations((prev) =>
        prev.map((c) =>
          String(c.id) === String(conversationId) ? { ...c, unreadCount: 0 } : c,
        ),
      );
      if (
        selectedIdRef.current !== null &&
        String(selectedIdRef.current) === String(conversationId)
      ) {
        setMessages((prev) =>
          prev.map((m) =>
            m.direction === "inbound" && m.status !== "read"
              ? { ...m, status: "read" }
              : m,
          ),
        );
      }
    },
    onMessageReaction: ({ conversationId, messageId, metaMessageId, reactions }) => {
      if (
        selectedIdRef.current !== null &&
        conversationId !== undefined &&
        String(conversationId) === String(selectedIdRef.current)
      ) {
        setMessages((prev) =>
          prev.map((m) => {
            if (
              m.id === messageId ||
              (metaMessageId &&
                (m.metaMessageId === metaMessageId || m.whatsappMessageId === metaMessageId))
            ) {
              return {
                ...m,
                metadata: {
                  ...(m.metadata || {}),
                  reactions,
                },
              };
            }
            return m;
          })
        );
      }
    },
    onAgentTyping: ({ conversationId, agentName }) => {
      if (
        selectedIdRef.current !== null &&
        String(conversationId) === String(selectedIdRef.current) &&
        agentName !== (user.username || "Agent")
      ) {
        setActiveTypingAgent((prev) => {
          if (prev?.timeoutId) clearTimeout(prev.timeoutId);
          const timeoutId = setTimeout(() => {
            setActiveTypingAgent(null);
          }, 15000);
          return { agentName, timeoutId };
        });
      }
    },
    onConversationDeleted: ({ conversationId }) => {
      if (
        selectedIdRef.current !== null &&
        String(selectedIdRef.current) === String(conversationId)
      ) {
        setSelectedId(null);
        setMessages([]);
        setServiceWindow(undefined);
        setMobileShowChat(false);
        setShowProfile(false);
      }
      setConversations((prev) =>
        prev.filter((c) => String(c.id) !== String(conversationId))
      );
    },
    onMessagesDeleted: ({ conversationId, messageIds }) => {
      if (
        selectedIdRef.current !== null &&
        String(selectedIdRef.current) === String(conversationId)
      ) {
        const idSet = new Set(messageIds);
        setMessages((prev) => prev.filter((m) => !idSet.has(m.id)));
        setSelectedMessageIds((prev) => prev.filter((id) => !idSet.has(id)));
      }
    },
  });


  // Periodic background safety net & polling fallback (syncs even if socket is disconnected)
  useEffect(() => {
    const pollInterval = isConnected ? 30000 : 5000;
    const interval = setInterval(() => {
      fetchConversations();

      if (selectedIdRef.current) {
        const activeId = selectedIdRef.current;
        fetch(`/api/conversations/${activeId}/messages?limit=50`)
          .then((res) => res.json())
          .then((json) => {
            if (json.success && json.data && Array.isArray(json.data.messages)) {
              if (selectedIdRef.current === activeId) {
                setMessages((prev) => {
                  const incoming: MessageItemData[] = json.data.messages;
                  const seen = new Set(prev.map((m) => m.id));
                  const newOnes = incoming.filter((m) => !seen.has(m.id));
                  if (newOnes.length === 0) {
                    const map = new Map(incoming.map((m) => [m.id, m]));
                    return prev.map((m) => {
                      const updated = map.get(m.id);
                      if (
                        updated &&
                        (updated.status !== m.status ||
                          updated.mediaUrl !== m.mediaUrl ||
                          JSON.stringify(updated.metadata) !== JSON.stringify(m.metadata))
                      ) {
                        return {
                          ...m,
                          ...updated,
                          status: getHigherStatus(m.status, updated.status),
                        };
                      }
                      return m;
                    });
                  }
                  return [...prev, ...newOnes];
                });
              }
            }
          })
          .catch(() => {});
      }
    }, pollInterval);

    return () => clearInterval(interval);
  }, [isConnected, fetchConversations]);

  // Grace period before showing the "Connecting..." banner to prevent flicker on initial hydration
  useEffect(() => {
    if (socketStatus === "connecting") {
      const timer = setTimeout(() => setShowConnectingBanner(true), 1200);
      return () => clearTimeout(timer);
    } else {
      setShowConnectingBanner(false);
    }
  }, [socketStatus]);

  // 6. Send Free-Form Text, Media, or Interactive Message (with Optimistic UI & Quoted Context)
  const handleSendMessage = async (
    text: string,
    mediaAttachment?: MediaAttachment,
    replyToMessageId?: string,
    previewUrl?: boolean,
    interactiveData?: any,
  ) => {
    if (!selectedId) return;

    // Resolve quoted message from existing messages list for immediate optimistic display
    let optimisticReplyContext: any = undefined;
    if (replyToMessageId) {
      const parentMsg = messages.find(
        (m) => m.metaMessageId === replyToMessageId || m.id === replyToMessageId
      );
      if (parentMsg) {
        optimisticReplyContext = {
          metaMessageId: replyToMessageId,
          dbMessageId: parentMsg.id,
          senderName: parentMsg.direction === "outbound" ? "You" : (activeConversation?.contactName || "Customer"),
          snippet: parentMsg.content?.slice(0, 140) || `[${parentMsg.messageType || "Message"}]`,
          messageType: parentMsg.messageType || "text",
          mediaUrl: parentMsg.mediaUrl || null,
        };
      }
    }

    const tempId = `temp-${Date.now()}`;
    const optimisticMessage: MessageItemData = {
      id: tempId,
      conversationId: selectedId,
      businessId: user.id,
      direction: "outbound",
      messageType: interactiveData ? "interactive" : (mediaAttachment?.mediaType || "text"),
      content:
        text || (interactiveData ? (interactiveData.body?.text || "[Interactive Message]") : (mediaAttachment ? `[${mediaAttachment.mediaType}]` : "")),
      mediaUrl: mediaAttachment?.mediaUrl,
      mediaMimeType: mediaAttachment?.mediaMimeType,
      duration: mediaAttachment?.duration,
      status: "pending",
      metadata: {
        ...(optimisticReplyContext ? { replyTo: optimisticReplyContext } : {}),
        ...(interactiveData ? { interactive: interactiveData, interactiveType: interactiveData.type } : {}),
      },
      createdAt: new Date().toISOString(),
      isOptimistic: true,
    };

    // Optimistically append to chat window
    setMessages((prev) => [...prev, optimisticMessage]);
    setSending(true);

    try {
      const res = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: selectedId,
          message: text,
          mediaUrl: mediaAttachment?.mediaUrl,
          mediaId: mediaAttachment?.mediaId,
          mediaType: mediaAttachment?.mediaType,
          mediaMimeType: mediaAttachment?.mediaMimeType,
          filename: mediaAttachment?.filename,
          duration: mediaAttachment?.duration,
          isVoiceNote: mediaAttachment?.isVoiceNote,
          replyToMessageId,
          previewUrl,
          interactiveData,
        }),
      });

      const json = await res.json();

      if (json.success && json.data) {
        const recent = json.data.metaMessageId
          ? recentStatusesRef.current.get(json.data.metaMessageId)
          : null;
        const mergedData: MessageItemData = {
          ...json.data,
          status: recent ? getHigherStatus(json.data.status, recent.status) : json.data.status,
          ...(recent?.errorCode ? { errorCode: recent.errorCode } : {}),
          ...(recent?.errorMessage ? { errorMessage: recent.errorMessage } : {}),
        };

        // Replace optimistic message with server record, avoiding duplicate if socket already delivered it
        setMessages((prev) => {
          const alreadyExists = prev.some(
            (m) => m.id === mergedData.id && m.id !== tempId,
          );
          if (alreadyExists) {
            return prev
              .filter((m) => m.id !== tempId)
              .map((m) =>
                m.id === mergedData.id
                  ? {
                      ...m,
                      ...mergedData,
                      status: getHigherStatus(m.status, mergedData.status),
                    }
                  : m
              );
          }
          return prev.map((m) => (m.id === tempId ? mergedData : m));
        });
        // Update sidebar
        const snippetText =
          text || (mediaAttachment ? `[${mediaAttachment.mediaType}]` : "");
        setConversations((prev) =>
          prev.map((c) =>
            c.id === selectedId
              ? { ...c, message: snippetText, lastMessageAt: new Date() }
              : c,
          ),
        );
      } else {
        // If window expired, immediately lock composer and update indicator
        if (json.error?.code === "WINDOW_EXPIRED") {
          setServiceWindow({
            isActive: false,
            hoursRemaining: 0,
          });
        }

        // Mark as failed
        const errMessage = json.error?.message || "Failed to send message";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId
              ? {
                  ...m,
                  status: "failed",
                  errorMessage: errMessage,
                  errorCode: json.error?.code,
                }
              : m,
          ),
        );
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? {
                ...m,
                status: "failed",
                errorMessage:
                  err instanceof Error ? err.message : "Network error",
              }
            : m,
        ),
      );
    } finally {
      setSending(false);
    }
  };

  // 7. Send Template Message
  const handleSendTemplate = async (templateData: {
    templateName: string;
    languageCode: string;
    components: Array<Record<string, unknown>>;
    resolvedText?: string;
  }) => {
    if (!selectedId) return;

    const displayContent =
      templateData.resolvedText || `[Template: ${templateData.templateName}]`;
    const tempId = `temp-template-${Date.now()}`;
    const optimisticMessage: MessageItemData = {
      id: tempId,
      conversationId: selectedId,
      businessId: user.id,
      direction: "outbound",
      messageType: "template",
      content: displayContent,
      status: "pending",
      createdAt: new Date().toISOString(),
      isOptimistic: true,
    };

    setMessages((prev) => [...prev, optimisticMessage]);

    try {
      const res = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: selectedId,
          templateData,
        }),
      });

      const json = await res.json();

      if (json.success && json.data) {
        const recent = json.data.metaMessageId
          ? recentStatusesRef.current.get(json.data.metaMessageId)
          : null;
        const mergedData: MessageItemData = {
          ...json.data,
          status: recent ? getHigherStatus(json.data.status, recent.status) : json.data.status,
          ...(recent?.errorCode ? { errorCode: recent.errorCode } : {}),
          ...(recent?.errorMessage ? { errorMessage: recent.errorMessage } : {}),
        };

        setMessages((prev) => {
          const alreadyExists = prev.some(
            (m) => m.id === mergedData.id && m.id !== tempId,
          );
          if (alreadyExists) {
            return prev
              .filter((m) => m.id !== tempId)
              .map((m) =>
                m.id === mergedData.id
                  ? {
                      ...m,
                      ...mergedData,
                      status: getHigherStatus(m.status, mergedData.status),
                    }
                  : m
              );
          }
          return prev.map((m) => (m.id === tempId ? mergedData : m));
        });
        setConversations((prev) =>
          prev.map((c) =>
            c.id === selectedId
              ? {
                  ...c,
                  message: displayContent,
                  lastMessageAt: new Date(),
                }
              : c,
          ),
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === tempId
              ? {
                  ...m,
                  status: "failed",
                  errorMessage: json.error?.message || "Template send failed",
                }
              : m,
          ),
        );
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempId
            ? {
                ...m,
                status: "failed",
                errorMessage:
                  err instanceof Error ? err.message : "Network error",
              }
            : m,
        ),
      );
    }
  };

  // 8. Retry a failed message
  const handleRetryMessage = async (failedMsg: MessageItemData) => {
    if (!failedMsg.content) return;
    // Remove the failed message from list
    setMessages((prev) => prev.filter((m) => m.id !== failedMsg.id));
    // Re-dispatch
    await handleSendMessage(failedMsg.content);
  };

  const handleConfirmDeleteChat = async () => {
    const target = conversationToDelete || activeConversation;
    if (!target) return;
    const targetId = target.id;

    setIsDeletingChat(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/conversations/${targetId}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to delete chat.");
      }
      setDeleteModalOpen(false);
      setConversationToDelete(null);

      if (selectedId === targetId) {
        setSelectedId(null);
        setMessages([]);
        setServiceWindow(undefined);
        setMobileShowChat(false);
        setShowProfile(false);
      }
      setConversations((prev) => prev.filter((c) => c.id !== targetId));
    } catch (err) {
      console.error("[Inbox]: Error deleting chat:", err);
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete chat."
      );
    } finally {
      setIsDeletingChat(false);
    }
  };

  const handleToggleSelectMessage = (messageId: string) => {
    setSelectedMessageIds((prev) => {
      const exists = prev.includes(messageId);
      const next = exists ? prev.filter((id) => id !== messageId) : [...prev, messageId];
      if (!isSelectionMode && next.length > 0) {
        setIsSelectionMode(true);
      }
      return next;
    });
  };

  const handleSelectAllMessages = () => {
    if (selectedMessageIds.length === messages.length && messages.length > 0) {
      setSelectedMessageIds([]);
    } else {
      setSelectedMessageIds(messages.map((m) => m.id));
    }
  };

  const handleCancelSelection = () => {
    setIsSelectionMode(false);
    setSelectedMessageIds([]);
  };

  const handleConfirmDeleteSelectedMessages = async () => {
    if (!selectedId || selectedMessageIds.length === 0) return;
    setIsDeletingChat(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/messages", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: selectedId,
          messageIds: selectedMessageIds,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to delete selected messages.");
      }

      const deletedIds = new Set(selectedMessageIds);
      setMessages((prev) => prev.filter((m) => !deletedIds.has(m.id)));
      setSelectedMessageIds([]);
      setIsSelectionMode(false);
      setDeleteModalOpen(false);

      if (json.remainingLastMessage !== undefined) {
        const remaining = json.remainingLastMessage;
        setConversations((prev) =>
          prev.map((c) => {
            if (c.id === selectedId) {
              const isRemainingUnsupported =
                remaining?.messageType === "unsupported" ||
                remaining?.content?.startsWith("[Unsupported message");
              const remainingSnippet = isRemainingUnsupported
                ? "Unsupported message"
                : remaining
                ? remaining.content || `[${remaining.messageType}]`
                : "";
              return {
                ...c,
                message: remainingSnippet,
                lastMessageAt: remaining ? new Date(remaining.createdAt) : c.lastMessageAt,
              };
            }
            return c;
          })
        );
      }
    } catch (err) {
      console.error("[Inbox]: Error deleting selected messages:", err);
      setDeleteError(
        err instanceof Error ? err.message : "Failed to delete selected messages."
      );
    } finally {
      setIsDeletingChat(false);
    }
  };

  const activeConversation = conversations.find((c) => c.id === selectedId);

  return (
    <div className="flex flex-col flex-1 h-full w-full bg-slate-50 overflow-hidden relative">
      {/* Sleek Floating Real-time Connection Status Indicator */}
      {!isConnected &&
        (socketStatus !== "connecting" || showConnectingBanner) && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 bg-amber-600/95 text-white text-xs py-1.5 px-4 rounded-full font-medium shadow-md flex items-center gap-2 transition-all backdrop-blur-xs">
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
            <span>
              {socketStatus === "connecting"
                ? "Connecting live messages..."
                : "Reconnecting live socket..."}
            </span>
          </div>
        )}

      {/* Main Split-Screen Layout */}
      <div className="flex flex-1 h-full overflow-hidden relative">
        {/* Left Side: Conversation List */}
        <div
          className={`h-full ${
            mobileShowChat ? "hidden md:flex" : "flex"
          } w-full md:w-80 lg:w-[350px] shrink-0 border-r border-slate-200/80 bg-white`}
        >
          <ConversationList
            conversations={conversations}
            selectedId={selectedId}
            onSelect={handleSelectConversation}
            onDeleteConversation={(conv) => {
              setConversationToDelete(conv);
              setDeleteModalInitialStep("confirm-entire");
              setDeleteError(null);
              setDeleteModalOpen(true);
            }}
            search={search}
            onSearchChange={setSearch}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            loading={loadingConversations}
            onRefresh={handleRefreshConversations}
          />
        </div>

        {/* Right Side: Chat Window or Empty State */}
        <div
          className={`flex-1 h-full flex flex-col overflow-hidden ${
            !mobileShowChat ? "hidden md:flex" : "flex"
          }`}
        >
          {activeConversation ? (
            <ChatWindow
              key={activeConversation.id}
              conversation={activeConversation}
              messages={messages}
              serviceWindow={serviceWindow}
              onSendMessage={handleSendMessage}
              onSendTemplate={handleSendTemplate}
              onRetryMessage={handleRetryMessage}
              onLoadOlder={handleLoadOlder}
              loadingOlder={loadingOlder}
              hasMoreOlder={hasMoreOlder}
              sending={sending}
              onBack={() => setMobileShowChat(false)}
              onRefreshMessages={() => selectedId && fetchMessages(selectedId)}
              loadingMessages={loadingMessages}
              onOpenProfile={() => setShowProfile((prev) => !prev)}
              isProfileOpen={showProfile}
              activeTypingAgent={activeTypingAgent?.agentName}
              onDeleteChat={() => {
                setConversationToDelete(activeConversation || null);
                setDeleteModalInitialStep("choose");
                setDeleteError(null);
                setDeleteModalOpen(true);
              }}
              isSelectionMode={isSelectionMode}
              selectedMessageIds={selectedMessageIds}
              onToggleSelectMessage={handleToggleSelectMessage}
              onSelectAllMessages={handleSelectAllMessages}
              onCancelSelection={handleCancelSelection}
              onDeleteSelectedMessages={() => {
                setDeleteError(null);
                setDeleteModalOpen(true);
              }}
            />

          ) : (
            <EmptyChat initialPhone={initialPhone} />
          )}
        </div>

        {/* Rightmost Side: User Profile Panel */}
        {activeConversation && showProfile && (
          <>
            {/* Desktop Docked Sidebar (>= 1024px) */}
            <div className="hidden lg:flex w-80 xl:w-96 shrink-0 h-full">
              <UserProfileDrawer
                conversation={activeConversation}
                messages={messages}
                serviceWindow={serviceWindow}
                onClose={() => setShowProfile(false)}
                onContactUpdated={handleContactUpdated}
                onOpenTemplateModal={() => setProfileTemplateModalOpen(true)}
              />
            </div>

            {/* Mobile / Tablet Overlay Slide-Over (< 1024px) */}
            <div className="lg:hidden fixed inset-0 z-50 flex justify-end">
              {/* Semi-transparent Backdrop */}
              <div
                className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200"
                onClick={() => setShowProfile(false)}
              />
              {/* Drawer Container */}
              <div className="relative w-full max-w-sm sm:max-w-md h-full z-10 animate-in slide-in-from-right duration-200 shadow-2xl">
                <UserProfileDrawer
                  conversation={activeConversation}
                  messages={messages}
                  serviceWindow={serviceWindow}
                  onClose={() => setShowProfile(false)}
                  onContactUpdated={handleContactUpdated}
                  onOpenTemplateModal={() => setProfileTemplateModalOpen(true)}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Profile-Triggered Template Selector Modal */}
      {activeConversation && profileTemplateModalOpen && (
        <TemplateSelectorModal
          isOpen={profileTemplateModalOpen}
          onClose={() => setProfileTemplateModalOpen(false)}
          onSendTemplate={handleSendTemplate}
          conversation={activeConversation}
        />
      )}

      {/* Delete Chat Confirmation Modal */}
      {(conversationToDelete || activeConversation) && deleteModalOpen && (
        <DeleteChatModal
          isOpen={deleteModalOpen}
          initialStep={deleteModalInitialStep}
          conversation={(conversationToDelete || activeConversation)!}
          onClose={() => {
            if (!isDeletingChat) {
              setDeleteModalOpen(false);
              setConversationToDelete(null);
            }
          }}
          onConfirmDeleteEntireChat={handleConfirmDeleteChat}
          onStartSelectionMode={() => {
            setDeleteModalOpen(false);
            const target = conversationToDelete || activeConversation;
            if (target && target.id !== selectedId) {
              handleSelectConversation(target);
            }
            setConversationToDelete(null);
            setIsSelectionMode(true);
          }}
          onConfirmDeleteSelectedMessages={handleConfirmDeleteSelectedMessages}
          selectedMessageCount={selectedMessageIds.length}
          isDeleting={isDeletingChat}
          error={deleteError}
          messageCount={
            conversationToDelete && conversationToDelete.id !== selectedId
              ? undefined
              : messages.length
          }
        />
      )}
    </div>
  );
};
