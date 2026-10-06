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
import { ProductSelectorModal } from "./ProductSelectorModal";

interface ChatWindowProps {
  conversation: ConversationItemData;
  messages: MessageItemData[];
  serviceWindow?: CustomerServiceWindowState;
  onSendMessage: (text: string, media?: MediaAttachment) => Promise<void>;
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
}) => {
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [flowModalOpen, setFlowModalOpen] = useState(false);
  const [productModalOpen, setProductModalOpen] = useState(false);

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
      />

      {/* Composer Area */}
      <MessageComposer
        onSendMessage={onSendMessage}
        onOpenTemplates={() => setTemplateModalOpen(true)}
        onOpenFlows={() => setFlowModalOpen(true)}
        onOpenCatalog={() => setProductModalOpen(true)}
        serviceWindow={serviceWindow}
        sending={sending}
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

      {/* Product / Catalog Selector Modal */}
      <ProductSelectorModal
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        conversation={conversation}
        onMessageSent={onRefreshMessages}
      />
    </div>
  );
};

