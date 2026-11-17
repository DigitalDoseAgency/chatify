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
    previewUrl?: boolean,
    interactiveData?: any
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
  onDeleteChat?: () => void;
  isSelectionMode?: boolean;
  selectedMessageIds?: string[];
  onToggleSelectMessage?: (messageId: string) => void;
  onSelectAllMessages?: () => void;
  onCancelSelection?: () => void;
  onDeleteSelectedMessages?: () => void;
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
  onDeleteChat,
  isSelectionMode = false,
  selectedMessageIds = [],
  onToggleSelectMessage,
  onSelectAllMessages,
  onCancelSelection,
  onDeleteSelectedMessages,
}) => {
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [flowModalOpen, setFlowModalOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<MessageItemData | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [droppedFile, setDroppedFile] = useState<File | null>(null);
  const dragCounterRef = React.useRef(0);

  // Clear quoting mode if conversation changes
  React.useEffect(() => {
    setReplyingTo(null);
  }, [conversation.id]);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current += 1;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current -= 1;
    if (dragCounterRef.current <= 0) {
      dragCounterRef.current = 0;
      setIsDragging(false);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current = 0;
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      setDroppedFile(files[0]);
    }
  };

  return (
    <div
      className="flex-1 flex flex-col h-full bg-[#f8fafc] relative overflow-hidden"
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Drag & Drop Visual Dropzone Overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-slate-900/30 backdrop-blur-xs flex flex-col items-center justify-center p-6 border-2 border-dashed border-emerald-500 rounded-2xl m-3 animate-in fade-in duration-150 pointer-events-none">
          <div className="p-5 bg-white rounded-xl shadow-lg flex flex-col items-center text-center max-w-sm pointer-events-none border border-slate-200">
            <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center mb-3">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </div>
            <h3 className="text-sm font-semibold text-slate-900">Drop files to send</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Supports Images (5MB), Videos (16MB), Audio (16MB), Documents (100MB), Stickers (500KB)
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <ChatHeader
        conversation={conversation}
        serviceWindow={serviceWindow}
        onBack={onBack}
        onRefreshMessages={onRefreshMessages}
        loadingMessages={loadingMessages}
        onOpenProfile={onOpenProfile}
        isProfileOpen={isProfileOpen}
        onDeleteChat={onDeleteChat}
      />

      {/* Floating / Pinned Message Selection Bar */}
      {isSelectionMode && (
        <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between shadow-lg z-20 animate-in slide-in-from-top-1 duration-150 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onCancelSelection}
              title="Exit selection mode"
              className="p-1 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white cursor-pointer transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <span className="text-xs sm:text-sm font-semibold tracking-wide">
              {selectedMessageIds.length} message{selectedMessageIds.length === 1 ? "" : "s"} selected
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSelectAllMessages}
              className="px-2.5 py-1 text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors cursor-pointer"
            >
              {selectedMessageIds.length === messages.length && messages.length > 0
                ? "Deselect All"
                : "Select All"}
            </button>

            <button
              type="button"
              onClick={onDeleteSelectedMessages}
              disabled={selectedMessageIds.length === 0}
              className="px-3 py-1 text-xs font-bold bg-red-600 hover:bg-red-700 active:bg-red-800 text-white rounded-lg flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <span>Delete ({selectedMessageIds.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Message History List */}
      <MessageList
        conversationId={conversation.id}
        messages={messages}
        loadingMessages={loadingMessages}
        loadingOlder={loadingOlder}
        hasMoreOlder={hasMoreOlder}
        onLoadOlder={onLoadOlder}
        onRetryMessage={onRetryMessage}
        onReplyMessage={(msg) => setReplyingTo(msg)}
        isSelectionMode={isSelectionMode}
        selectedMessageIds={selectedMessageIds}
        onToggleSelectMessage={onToggleSelectMessage}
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
        externalFile={droppedFile}
        onClearExternalFile={() => setDroppedFile(null)}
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

