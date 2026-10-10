"use client";

import React, { useState } from "react";
import {
  ConversationItemData,
  MessageItemData,
  CustomerServiceWindowState,
  MediaAttachment,
} from "./types";
import { ChatHeader } from "./ChatHeader";
import { MessageList } from "./MessageList";
import { MessageComposer } from "./MessageComposer";
import { TemplateSelectorModal } from "./TemplateSelectorModal";
import { FlowSelectorModal } from "./FlowSelectorModal";

interface ChatWindowProps {
  conversation: ConversationItemData;
  messages: MessageItemData[];
  serviceWindow?: CustomerServiceWindowState;
  onSendMessage: (
    text: string,
    media?: MediaAttachment,
    replyToMessageId?: string,
    previewUrl?: boolean
  ) => Promise<void>;
  onSendTemplate: (templateData: {
    templateName: string;
    languageCode: string;
    components: Array<Record<string, unknown>>;
  }) => Promise<void>;

  onRetryMessage?: (msg: MessageItemData) => void;
  onLoadOlder?: () => void;
  loadingOlder?: boolean;
  hasMoreOlder?: boolean;
  sending?: boolean;
  onBack?: () => void;
  onRefreshMessages?: () => void;
  loadingMessages?: boolean;
  onOpenProfile?: () => void;
  isProfileOpen?: boolean;
  activeTypingAgent?: string | null;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  conversation,
  messages,
  serviceWindow,
  onSendMessage,
  onSendTemplate,
  onRetryMessage,
  onLoadOlder,
  loadingOlder = false,
  hasMoreOlder = false,
  sending = false,
  onBack,
  onRefreshMessages,
  loadingMessages = false,
  onOpenProfile,
  isProfileOpen = false,
  activeTypingAgent,
}) => {
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [flowModalOpen, setFlowModalOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<MessageItemData | null>(null);

  // Clear quoting mode if conversation changes
  React.useEffect(() => {
    setReplyingTo(null);
  }, [conversation.id]);

  return (
    <div className="flex-1 flex flex-col h-full bg-[#f8fafc] relative overflow-hidden">
      {/* Header */}
      <ChatHeader
        conversation={conversation}
        serviceWindow={serviceWindow}
        onBack={onBack}
        onRefreshMessages={onRefreshMessages}
        loadingMessages={loadingMessages}
        onOpenProfile={onOpenProfile}
        isProfileOpen={isProfileOpen}
      />

      {/* Message History List */}
      <MessageList
        messages={messages}
        loadingOlder={loadingOlder}
        hasMoreOlder={hasMoreOlder}
        onLoadOlder={onLoadOlder}
        onRetryMessage={onRetryMessage}
        onReplyMessage={(msg) => setReplyingTo(msg)}
      />

      {/* Workspace Agent Typing Presence Pill */}
      {activeTypingAgent && (
        <div className="px-4 py-1.5 bg-emerald-50/90 border-t border-emerald-100 flex items-center gap-2 text-xs text-emerald-800 animate-in fade-in duration-200 shrink-0">
          <span className="flex gap-0.5 items-center">
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.3s]"></span>
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce [animation-delay:-0.15s]"></span>
            <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce"></span>
          </span>
          <span>
            <strong className="font-semibold">{activeTypingAgent}</strong> is typing a reply...
          </span>
        </div>
      )}

      {/* Composer Area */}
      <MessageComposer
        conversationId={conversation.id}
        onSendMessage={onSendMessage}
        onOpenTemplates={() => setTemplateModalOpen(true)}
        onOpenFlows={() => setFlowModalOpen(true)}
        serviceWindow={serviceWindow}
        sending={sending}
        replyingTo={replyingTo}
        onCancelReply={() => setReplyingTo(null)}
      />



      {/* Template Modal */}
      <TemplateSelectorModal
        isOpen={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        onSendTemplate={onSendTemplate}
        conversation={conversation}
      />

      {/* Flow Selector Modal */}
      <FlowSelectorModal
        isOpen={flowModalOpen}
        onClose={() => setFlowModalOpen(false)}
        conversation={conversation}
        onFlowStarted={onRefreshMessages}
      />
    </div>
  );
};

