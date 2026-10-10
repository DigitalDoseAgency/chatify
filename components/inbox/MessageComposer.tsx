"use client";

import React, { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import { CustomerServiceWindowState, MediaAttachment, MessageItemData } from "./types";
import { VoiceRecorder } from "./VoiceRecorder";
import { EmojiClickData, Theme } from "emoji-picker-react";
import {
  SmileIcon,
  MicrophoneIcon,
  PaperclipIcon,
  LightningIcon,
  LockClosedIcon,
  XMarkIcon,
  DocumentTextIcon,
  SpinnerIcon,
} from "./icons";
import { extractFirstUrl, type LinkPreviewData } from "@/lib/utils/link-preview";

// Dynamically import EmojiPicker to avoid SSR issues
const EmojiPicker = dynamic(() => import("emoji-picker-react"), {
  ssr: false,
  loading: () => (
    <div className="w-[340px] h-[400px] bg-white flex items-center justify-center text-xs text-slate-400">
      Loading emoji picker...
    </div>
  ),
});

interface MessageComposerProps {
  conversationId?: number;
  onSendMessage: (
    text: string,
    media?: MediaAttachment,
    replyToMessageId?: string,
    previewUrl?: boolean
  ) => Promise<void>;
  onOpenTemplates: () => void;
  onOpenFlows?: () => void;
  serviceWindow?: CustomerServiceWindowState;
  sending?: boolean;
  replyingTo?: MessageItemData | null;
  onCancelReply?: () => void;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({
  conversationId,
  onSendMessage,
  onOpenTemplates,
  onOpenFlows,
  serviceWindow,
  sending = false,
  replyingTo,
  onCancelReply,
}) => {
  const [text, setText] = useState("");

  const [attachedFile, setAttachedFile] = useState<{
    url: string;
    filename: string;
    originalName: string;
    mimeType: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Link Preview states
  const [previewUrlEnabled, setPreviewUrlEnabled] = useState(true);
  const [linkPreviewData, setLinkPreviewData] = useState<LinkPreviewData | null>(null);
  const [linkPreviewLoading, setLinkPreviewLoading] = useState(false);
  const lastDetectedUrlRef = useRef<string | null>(null);
  const detectedUrl = extractFirstUrl(text);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const emojiBtnRef = useRef<HTMLButtonElement>(null);

  const isWindowActive = serviceWindow?.isActive ?? true;

  // Real-time URL detection and preview fetching
  useEffect(() => {
    const url = extractFirstUrl(text);
    if (url !== lastDetectedUrlRef.current) {
      lastDetectedUrlRef.current = url;
      if (url) {
        setPreviewUrlEnabled(true);
        setLinkPreviewLoading(true);
        fetch(`/api/utils/link-preview?url=${encodeURIComponent(url)}`)
          .then((res) => {
            if (!res.ok) throw new Error();
            return res.json();
          })
          .then((json) => {
            if (json.success && json.data) {
              setLinkPreviewData(json.data);
            } else {
              setLinkPreviewData(null);
            }
          })
          .catch(() => {
            setLinkPreviewData(null);
          })
          .finally(() => {
            setLinkPreviewLoading(false);
          });
      } else {
        setLinkPreviewData(null);
        setLinkPreviewLoading(false);
      }
    }
  }, [text]);

  // Throttled typing indicator (20s cooldown) to respect Meta 25s auto-expiration
  const lastTypingSentRef = useRef<number>(0);

  const triggerTypingIndicator = () => {
    if (!conversationId || !isWindowActive) return;
    const now = Date.now();
    const COOLDOWN_MS = 20000; // 20 seconds
    if (now - lastTypingSentRef.current > COOLDOWN_MS) {
      lastTypingSentRef.current = now;
      fetch(`/api/conversations/${conversationId}/typing`, {
        method: "POST",
      }).catch((err) => {
        console.debug("[Typing Trigger Ignored]:", err);
      });
    }
  };

  // Reset typing throttle when switching conversations
  useEffect(() => {
    lastTypingSentRef.current = 0;
  }, [conversationId]);

  const getMediaType = (mime: string): "image" | "video" | "audio" | "document" => {

    if (mime.startsWith("image/")) return "image";
    if (mime.startsWith("video/")) return "video";
    if (mime.startsWith("audio/")) return "audio";
    return "document";
  };

  // Close emoji picker on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        emojiPickerRef.current &&
        !emojiPickerRef.current.contains(event.target as Node) &&
        emojiBtnRef.current &&
        !emojiBtnRef.current.contains(event.target as Node)
      ) {
        setShowEmojiPicker(false);
      }
    };
    if (showEmojiPicker) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showEmojiPicker]);

  // Auto-resize textarea height
  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    }
  }, [text]);

  // Insert emoji at cursor position
  const handleEmojiClick = (emojiData: EmojiClickData) => {
    const emoji = emojiData.emoji;
    if (!textareaRef.current) {
      setText((prev) => prev + emoji);
      return;
    }

    const el = textareaRef.current;
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const newText = text.substring(0, start) + emoji + text.substring(end);
    setText(newText);

    requestAnimationFrame(() => {
      el.focus();
      const newPos = start + emoji.length;
      el.setSelectionRange(newPos, newPos);
    });
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!isWindowActive) {
      onOpenTemplates();
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/medias/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (json.success && json.data) {
        setAttachedFile(json.data);
      } else {
        alert(json.error || "Failed to upload file");
      }
    } catch {
      alert("Error uploading file");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Handle sending recorded audio note
  const handleSendAudioNote = async (
    blob: Blob,
    durationSeconds: number,
    mimeType: string
  ) => {
    if (!isWindowActive) {
      setIsRecording(false);
      onOpenTemplates();
      return;
    }

    setUploading(true);
    try {
      const ext = mimeType.includes("mp4")
        ? "m4a"
        : mimeType.includes("webm")
        ? "webm"
        : "ogg";
      const file = new File([blob], `voice-note-${Date.now()}.${ext}`, {
        type: mimeType,
      });
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/medias/upload", {
        method: "POST",
        body: formData,
      });

      const json = await res.json();
      if (json.success && json.data) {
        setIsRecording(false);
        await onSendMessage("", {
          mediaUrl: json.data.url,
          mediaType: "audio",
          mediaMimeType: mimeType,
          filename: json.data.originalName || `voice-note.${ext}`,
          duration: Math.round(durationSeconds),
        });
      } else {
        alert(json.error || "Failed to upload voice message");
      }
    } catch (err) {
      console.error("Error sending voice note:", err);
      alert("Error sending voice note");
    } finally {
      setUploading(false);
    }
  };

  // Auto-focus textarea when quoting a message
  useEffect(() => {
    if (replyingTo && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [replyingTo]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (sending || uploading) return;

    if (!isWindowActive) {
      onOpenTemplates();
      return;
    }

    if (!text.trim() && !attachedFile) return;

    const messageToSend = text;
    const currentAttachment = attachedFile;
    const replyMetaId = replyingTo?.metaMessageId || replyingTo?.whatsappMessageId || undefined;
    const shouldPreview = Boolean(detectedUrl && previewUrlEnabled);

    setText("");
    setAttachedFile(null);
    setShowEmojiPicker(false);
    lastTypingSentRef.current = 0;
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    try {
      await onSendMessage(
        messageToSend,
        currentAttachment
          ? {
              mediaUrl: currentAttachment.url,
              mediaType: getMediaType(currentAttachment.mimeType),
              mediaMimeType: currentAttachment.mimeType,
              filename: currentAttachment.originalName,
            }
          : undefined,
        replyMetaId,
        shouldPreview
      );
      if (onCancelReply) onCancelReply();
      setLinkPreviewData(null);
      setPreviewUrlEnabled(true);
      lastDetectedUrlRef.current = null;
    } catch {
      // Restore text & attachment if failed
      setText(messageToSend);
      setAttachedFile(currentAttachment);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Escape" && replyingTo && onCancelReply) {
      e.preventDefault();
      onCancelReply();
      return;
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="relative border-t border-slate-200/80 bg-white px-4 py-3 space-y-2.5 shrink-0 shadow-xs">
      {/* 24-Hour Customer Service Window Advisory */}
      {!isWindowActive && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-amber-50 border border-amber-200/80 rounded-xl text-xs text-amber-900 shadow-2xs">
          <div className="flex items-center gap-2 min-w-0">
            <LockClosedIcon className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="truncate">
              <strong className="font-semibold">Customer Window Closed:</strong> Free-form messaging is locked outside 24h. Send an approved template to re-engage.
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenTemplates}
            className="px-3 py-1 bg-amber-700 hover:bg-amber-800 text-white font-semibold rounded-lg shrink-0 transition-colors cursor-pointer text-xs shadow-2xs"
          >
            Choose Template
          </button>
        </div>
      )}

      {/* Active Contextual Reply Banner */}
      {replyingTo && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-emerald-50 border border-emerald-300/80 rounded-xl text-xs text-slate-800 animate-in fade-in slide-in-from-bottom-1 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-1 h-7 bg-emerald-600 rounded-full shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-emerald-900 text-[11px]">
                  Replying to {replyingTo.direction === "outbound" ? "You" : "Customer"}
                </span>
                {replyingTo.messageType && replyingTo.messageType !== "text" && (
                  <span className="text-[10px] uppercase font-bold text-slate-500 bg-white/70 px-1 py-0.2 rounded border border-slate-200">
                    {replyingTo.messageType}
                  </span>
                )}
              </div>
              <p className="line-clamp-1 text-slate-600 text-[11px] italic truncate">
                {replyingTo.content || `[${replyingTo.messageType}]`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancelReply}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-emerald-100 transition-colors cursor-pointer shrink-0"
            title="Cancel reply (Esc)"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Attachment Preview Chip */}
      {attachedFile && (
        <div className="flex items-center justify-between gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 animate-in fade-in">
          <div className="flex items-center gap-2 truncate">
            <PaperclipIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="font-semibold truncate">{attachedFile.originalName}</span>
          </div>
          <button
            type="button"
            onClick={() => setAttachedFile(null)}
            className="text-slate-400 hover:text-rose-600 font-bold p-1 cursor-pointer transition-colors"
            title="Remove attachment"
          >
            <XMarkIcon className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Live Composer Link Preview Badge */}
      {Boolean(detectedUrl && previewUrlEnabled && (linkPreviewLoading || linkPreviewData)) && (
        <div className="flex items-center justify-between gap-3 px-3 py-2 bg-slate-50 border border-slate-200/90 rounded-xl text-xs text-slate-800 animate-in fade-in slide-in-from-bottom-1 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {linkPreviewLoading ? (
              <div className="w-10 h-10 rounded-lg bg-slate-200 animate-pulse shrink-0" />
            ) : linkPreviewData?.image ? (
              <div className="relative w-12 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200/80">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={linkPreviewData.image}
                  alt=""
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLElement).style.display = "none";
                  }}
                />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
                {linkPreviewData?.favicon && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={linkPreviewData.favicon}
                    alt=""
                    className="w-3 h-3 rounded-xs shrink-0"
                    onError={(e) => {
                      (e.currentTarget as HTMLElement).style.display = "none";
                    }}
                  />
                )}
                <span className="truncate">
                  {linkPreviewLoading
                    ? "Fetching link preview..."
                    : linkPreviewData?.siteName || linkPreviewData?.domain || detectedUrl}
                </span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.2 rounded font-semibold ml-auto shrink-0">
                  Preview Active
                </span>
              </div>
              <p className="line-clamp-1 text-slate-700 text-xs font-semibold truncate mt-0.5">
                {linkPreviewLoading
                  ? "Loading metadata..."
                  : linkPreviewData?.title || detectedUrl}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPreviewUrlEnabled(false)}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-full hover:bg-slate-200/60 transition-colors cursor-pointer shrink-0"
            title="Dismiss preview card (send plain link)"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>
      )}


      {/* Emoji Picker Popover */}
      {showEmojiPicker && (
        <div
          ref={emojiPickerRef}
          className="absolute bottom-16 left-4 z-50 shadow-2xl rounded-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95"
        >
          <EmojiPicker
            onEmojiClick={handleEmojiClick}
            autoFocusSearch={false}
            theme={Theme.LIGHT}
            lazyLoadEmojis={true}
            searchPlaceHolder="Search emoji..."
            width={340}
            height={400}
          />
        </div>
      )}

      {/* Active Voice Recording Bar vs Standard Input Form */}
      {isRecording ? (
        <VoiceRecorder
          onSendAudio={handleSendAudioNote}
          onCancel={() => setIsRecording(false)}
          disabled={uploading || sending}
        />
      ) : (
        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelect}
            accept="image/*,video/*,audio/*,application/pdf"
            className="hidden"
          />

          {/* Action Buttons Group */}
          <div className="flex items-center gap-1">
            {/* Emoji Button */}
            <button
              ref={emojiBtnRef}
              type="button"
              disabled={uploading || sending || !isWindowActive}
              onClick={() => setShowEmojiPicker((prev) => !prev)}
              title={showEmojiPicker ? "Close emoji picker" : "Add emoji"}
              className={`h-[42px] w-[42px] rounded-xl border border-slate-200 transition-colors shrink-0 cursor-pointer flex items-center justify-center ${
                showEmojiPicker
                  ? "bg-amber-100/60 border-amber-300 text-amber-800"
                  : "text-slate-500 hover:text-amber-600 hover:border-amber-200 hover:bg-amber-50/60"
              } disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              <SmileIcon className="w-4 h-4" />
            </button>

            {/* Attachment Button */}
            <button
              type="button"
              disabled={uploading || sending || !isWindowActive}
              onClick={() => fileInputRef.current?.click()}
              title={
                !isWindowActive
                  ? "Window expired (use template with media)"
                  : "Attach photo, video, audio, or document"
              }
              className="h-[42px] w-[42px] rounded-xl border border-slate-200 text-slate-500 hover:text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer flex items-center justify-center"
            >
              {uploading ? (
                <SpinnerIcon className="w-4 h-4 text-emerald-600" />
              ) : (
                <PaperclipIcon className="w-4 h-4" />
              )}
            </button>

            {/* Microphone Button */}
            <button
              type="button"
              disabled={uploading || sending || !isWindowActive}
              onClick={() => {
                if (!isWindowActive) {
                  onOpenTemplates();
                  return;
                }
                setIsRecording(true);
              }}
              title={
                !isWindowActive
                  ? "Window expired (use template)"
                  : "Record voice message"
              }
              className="h-[42px] w-[42px] rounded-xl border border-slate-200 text-slate-500 hover:text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer flex items-center justify-center"
            >
              <MicrophoneIcon className="w-4 h-4" />
            </button>

            {/* Flows Trigger Button */}
            {onOpenFlows && (
              <button
                type="button"
                disabled={uploading || sending || !isWindowActive}
                onClick={onOpenFlows}
                title="Trigger Automated WhatsApp Flow"
                className={`h-[42px] px-2.5 rounded-xl border transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 text-xs font-semibold ${
                  !isWindowActive
                    ? "border-slate-200 text-slate-400 opacity-40 cursor-not-allowed"
                    : "border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50/60"
                }`}
              >
                <LightningIcon className="w-3.5 h-3.5 text-indigo-600" />
                <span className="hidden xl:inline">Flows</span>
              </button>
            )}

            {/* Templates Action Button */}
            <button
              type="button"
              onClick={onOpenTemplates}
              title="Send Approved WhatsApp Template"
              className={`h-[42px] px-3 rounded-xl border transition-colors shrink-0 cursor-pointer flex items-center gap-1.5 text-xs font-semibold ${
                !isWindowActive
                  ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  : "border-slate-200 text-slate-600 hover:text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50/60"
              }`}
            >
              <DocumentTextIcon
                className={`w-4 h-4 ${
                  !isWindowActive ? "text-amber-700" : "text-emerald-600"
                }`}
              />
              <span className="hidden sm:inline">Templates</span>
            </button>
          </div>

          {/* Text Area */}
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              disabled={sending || uploading}
              onChange={(e) => {
                const val = e.target.value;
                setText(val);
                if (val.trim()) {
                  triggerTypingIndicator();
                }
              }}
              onKeyDown={handleKeyDown}

              placeholder={
                isWindowActive
                  ? "Type a message... (Press Enter to send, Shift+Enter for newline)"
                  : "Window expired. Click 'Choose Template' to message this customer."
              }
              className={`w-full min-h-[42px] max-h-[120px] resize-none rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                !isWindowActive
                  ? "bg-slate-50/90 border-amber-200/80 focus:ring-amber-500/20 focus:border-amber-400"
                  : "bg-slate-50/50 hover:bg-white border-slate-200/80 focus:bg-white focus:ring-emerald-500/20 focus:border-emerald-500"
              }`}
            />
          </div>

          {/* Send Button */}
          <button
            type="submit"
            aria-label={
              !isWindowActive
                ? "Open templates to message customer"
                : "Send WhatsApp message"
            }
            disabled={
              (!text.trim() && !attachedFile && isWindowActive) ||
              sending ||
              uploading
            }
            className={`h-[42px] w-[42px] rounded-xl font-medium transition-all shrink-0 flex items-center justify-center shadow-xs cursor-pointer ${
              !isWindowActive
                ? "bg-amber-700 hover:bg-amber-800 text-white active:scale-95"
                : "bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 disabled:hover:bg-emerald-600 disabled:cursor-not-allowed disabled:active:scale-100 active:scale-95"
            }`}
            title={
              !isWindowActive
                ? "Open templates to message customer"
                : "Send WhatsApp message"
            }
          >
            {sending ? (
              <SpinnerIcon className="w-5 h-5 text-white" />
            ) : (
              <svg
                className="w-5 h-5 translate-x-0.5"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
              </svg>
            )}
          </button>
        </form>
      )}
    </div>
  );
};
