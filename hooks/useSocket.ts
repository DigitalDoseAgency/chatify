"use client";

import { useEffect, useState, useRef } from "react";
import { type Socket } from "socket.io-client";
import { getSocketClient } from "@/lib/socket/client";

export type SocketStatus = "connecting" | "connected" | "disconnected" | "reconnecting";

export interface UseSocketOptions {
  userId?: string;
  conversationId?: number | null;
  onNewMessage?: (message: any) => void;
  onMessageStatus?: (statusPayload: {
    conversationId: number;
    metaMessageId: string;
    status: string;
    errorCode?: string;
    errorMessage?: string;
  }) => void;
  onConversationUpdated?: (conversation: any) => void;
  onConversationRead?: (data: { conversationId: number }) => void;
  onConversationDeleted?: (data: { conversationId: number }) => void;
  onMessagesDeleted?: (data: { conversationId: number; messageIds: string[] }) => void;
  onContactCreated?: (contact: any) => void;
  onContactUpdated?: (contact: any) => void;
  onContactDeleted?: (data: { id: string }) => void;
  onMessageReaction?: (reactionPayload: {
    conversationId: number;
    messageId: string;
    metaMessageId: string;
    reactions: any[];
  }) => void;
  onAgentTyping?: (data: {
    conversationId: number;
    agentName: string;
    timestamp: number;
  }) => void;
}

export function useSocket({
  userId,
  conversationId,
  onNewMessage,
  onMessageStatus,
  onMessageReaction,
  onConversationUpdated,
  onConversationRead,
  onConversationDeleted,
  onMessagesDeleted,
  onContactCreated,
  onContactUpdated,
  onContactDeleted,
  onAgentTyping,
}: UseSocketOptions = {}) {
  const [status, setStatus] = useState<SocketStatus>("connecting");

  const socketRef = useRef<Socket | null>(null);

  // Store current handlers in refs to avoid re-subscribing on every render
  const onNewMessageRef = useRef(onNewMessage);
  const onMessageStatusRef = useRef(onMessageStatus);
  const onMessageReactionRef = useRef(onMessageReaction);
  const onConversationUpdatedRef = useRef(onConversationUpdated);
  const onConversationReadRef = useRef(onConversationRead);
  const onConversationDeletedRef = useRef(onConversationDeleted);
  const onMessagesDeletedRef = useRef(onMessagesDeleted);
  const onContactCreatedRef = useRef(onContactCreated);
  const onContactUpdatedRef = useRef(onContactUpdated);
  const onContactDeletedRef = useRef(onContactDeleted);
  const onAgentTypingRef = useRef(onAgentTyping);
  const conversationIdRef = useRef(conversationId);
  const userIdRef = useRef(userId);

  useEffect(() => {
    onNewMessageRef.current = onNewMessage;
    onMessageStatusRef.current = onMessageStatus;
    onMessageReactionRef.current = onMessageReaction;
    onConversationUpdatedRef.current = onConversationUpdated;
    onConversationReadRef.current = onConversationRead;
    onConversationDeletedRef.current = onConversationDeleted;
    onMessagesDeletedRef.current = onMessagesDeleted;
    onContactCreatedRef.current = onContactCreated;
    onContactUpdatedRef.current = onContactUpdated;
    onContactDeletedRef.current = onContactDeleted;
    onAgentTypingRef.current = onAgentTyping;
  }, [
    onNewMessage,
    onMessageStatus,
    onMessageReaction,
    onConversationUpdated,
    onConversationRead,
    onConversationDeleted,
    onContactCreated,
    onContactUpdated,
    onContactDeleted,
    onAgentTyping,
  ]);


  useEffect(() => {
    conversationIdRef.current = conversationId;
    userIdRef.current = userId;
  }, [conversationId, userId]);

  // Connect socket and listen to global events
  useEffect(() => {
    let mounted = true;

    const handleConnect = () => {
      if (!mounted) return;
      setStatus("connected");
      if (userIdRef.current && socketRef.current) {
        socketRef.current.emit("join:user", userIdRef.current);
      }
      if (conversationIdRef.current && socketRef.current) {
        socketRef.current.emit("join:conversation", conversationIdRef.current);
      }
    };

    const handleDisconnect = () => {
      if (!mounted) return;
      setStatus("disconnected");
    };

    const handleReconnectAttempt = () => {
      if (!mounted) return;
      setStatus("reconnecting");
    };

    const handleReconnect = () => {
      if (!mounted) return;
      setStatus("connected");
      if (userIdRef.current && socketRef.current) {
        socketRef.current.emit("join:user", userIdRef.current);
      }
      if (conversationIdRef.current && socketRef.current) {
        socketRef.current.emit("join:conversation", conversationIdRef.current);
      }
    };

    const handleConnectError = (err: Error) => {
      if (!mounted) return;
      console.warn("[Socket.IO Client]: Connection warning:", err.message);
    };

    const handleNewMessage = (data: any) => {
      onNewMessageRef.current?.(data);
    };

    const handleMessageStatus = (data: any) => {
      onMessageStatusRef.current?.(data);
    };

    const handleConversationUpdated = (data: any) => {
      onConversationUpdatedRef.current?.(data);
    };

    const handleConversationRead = (data: any) => {
      onConversationReadRef.current?.(data);
    };

    const handleConversationDeleted = (data: any) => {
      onConversationDeletedRef.current?.(data);
    };

    const handleMessagesDeleted = (data: any) => {
      onMessagesDeletedRef.current?.(data);
    };

    const handleContactCreated = (data: any) => {
      onContactCreatedRef.current?.(data);
    };

    const handleContactUpdated = (data: any) => {
      onContactUpdatedRef.current?.(data);
    };

    const handleContactDeleted = (data: any) => {
      onContactDeletedRef.current?.(data);
    };

    const handleMessageReaction = (data: any) => {
      onMessageReactionRef.current?.(data);
    };

    const handleAgentTyping = (data: any) => {
      onAgentTypingRef.current?.(data);
    };

    async function init() {
      try {
        const socket = await getSocketClient({ userId });
        if (!mounted) return;
        socketRef.current = socket;

        if (socket.connected) {
          setStatus("connected");
          if (userId) socket.emit("join:user", userId);
          if (conversationIdRef.current) socket.emit("join:conversation", conversationIdRef.current);
        } else {
          setStatus("connecting");
        }

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("reconnect", handleReconnect);
        socket.io.on("reconnect_attempt", handleReconnectAttempt);
        socket.on("connect_error", handleConnectError);

        socket.on("message:new", handleNewMessage);
        socket.on("message:status", handleMessageStatus);
        socket.on("message:reaction", handleMessageReaction);
        socket.on("conversation:updated", handleConversationUpdated);
        socket.on("conversation:read", handleConversationRead);
        socket.on("conversation:deleted", handleConversationDeleted);
        socket.on("messages:deleted", handleMessagesDeleted);
        socket.on("contact:created", handleContactCreated);
        socket.on("contact:updated", handleContactUpdated);
        socket.on("contact:deleted", handleContactDeleted);
        socket.on("agent:typing", handleAgentTyping);
      } catch (err) {
        console.error("[Socket.IO Client Error]:", err);
        if (mounted) setStatus("disconnected");
      }
    }

    init();

    return () => {
      mounted = false;
      const socket = socketRef.current;
      if (socket) {
        socket.off("connect", handleConnect);
        socket.off("disconnect", handleDisconnect);
        socket.off("reconnect", handleReconnect);
        socket.io.off("reconnect_attempt", handleReconnectAttempt);
        socket.off("connect_error", handleConnectError);

        socket.off("message:new", handleNewMessage);
        socket.off("message:status", handleMessageStatus);
        socket.off("message:reaction", handleMessageReaction);
        socket.off("conversation:updated", handleConversationUpdated);
        socket.off("conversation:read", handleConversationRead);
        socket.off("conversation:deleted", handleConversationDeleted);
        socket.off("messages:deleted", handleMessagesDeleted);
        socket.off("contact:created", handleContactCreated);
        socket.off("contact:updated", handleContactUpdated);
        socket.off("contact:deleted", handleContactDeleted);
        socket.off("agent:typing", handleAgentTyping);
      }
    };

  }, [userId]);

  // Manage conversation room joining and leaving
  useEffect(() => {
    const socket = socketRef.current;
    if (!socket || !conversationId) return;

    if (socket.connected) {
      socket.emit("join:conversation", conversationId);
    }

    return () => {
      if (socket.connected) {
        socket.emit("leave:conversation", conversationId);
      }
    };
  }, [conversationId, status]);

  return {
    status,
    isConnected: status === "connected",
    socket: socketRef.current,
  };
}
