"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import {
  CustomerServiceWindowState,
  MediaAttachment,
  MessageItemData,
} from "./types";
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
  PhotoIcon,
  MusicalNoteIcon,
  StickerIcon,
  CheckIcon,
} from "./icons";
import {
  extractFirstUrl,
  type LinkPreviewData,
} from "@/lib/utils/link-preview";

// Dynamically import EmojiPicker to avoid SSR issues
const EmojiPicker = dynamic(() => import("emoji-picker-react"), {
  ssr: false,
  loading: () => (
    <div className="w-[340px] h-[400px] bg-white flex items-center justify-center text-xs text-slate-400">
      Loading emoji picker...
    </div>
  ),
});

/**
 * WhatsApp Cloud API File Size Limits
 */
const META_MEDIA_LIMITS = {
  IMAGE: 5 * 1024 * 1024, // 5 MB
  AUDIO: 16 * 1024 * 1024, // 16 MB
  VIDEO: 16 * 1024 * 1024, // 16 MB
  DOCUMENT: 100 * 1024 * 1024, // 100 MB
  STICKER: 500 * 1024, // 500 KB
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

interface StagedMediaState {
  file: File;
  previewUrl: string;
  url?: string;
  filename: string;
  originalName: string;
  mimeType: string;
  mediaType: "image" | "video" | "audio" | "document" | "sticker";
  size: number;
  mediaId?: string | null;
  uploading: boolean;
  uploadProgress?: number;
  error?: string | null;
}

interface MessageComposerProps {
  conversationId?: number;
  onSendMessage: (
    text: string,
    media?: MediaAttachment,
    replyToMessageId?: string,
    previewUrl?: boolean,
  ) => Promise<void>;
  onOpenTemplates: () => void;
  onOpenFlows?: () => void;
  serviceWindow?: CustomerServiceWindowState;
  sending?: boolean;
  replyingTo?: MessageItemData | null;
  onCancelReply?: () => void;
  externalFile?: File | null;
  onClearExternalFile?: () => void;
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
  externalFile,
  onClearExternalFile,
}) => {
  const [text, setText] = useState("");
  const [caption, setCaption] = useState("");
  const [stagedMedia, setStagedMedia] = useState<StagedMediaState | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  // Link Preview states
  const [previewUrlEnabled, setPreviewUrlEnabled] = useState(true);
  const [linkPreviewData, setLinkPreviewData] =
    useState<LinkPreviewData | null>(null);
  const [linkPreviewLoading, setLinkPreviewLoading] = useState(false);
  const lastDetectedUrlRef = useRef<string | null>(null);
  const detectedUrl = extractFirstUrl(text);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const captionInputRef = useRef<HTMLInputElement>(null);
  const attachmentBtnRef = useRef<HTMLButtonElement>(null);
  const attachmentMenuRef = useRef<HTMLDivElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const emojiBtnRef = useRef<HTMLButtonElement>(null);

  // Dedicated Hidden Inputs for Attachment Picker Options
  const photoVideoInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const stickerInputRef = useRef<HTMLInputElement>(null);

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
    const COOLDOWN_MS = 20000;
    if (now - lastTypingSentRef.current > COOLDOWN_MS) {
      lastTypingSentRef.current = now;
      fetch(`/api/conversations/${conversationId}/typing`, {
        method: "POST",
      }).catch((err) => {
        console.debug("[Typing Trigger Ignored]:", err);
      });
    }
  };

  useEffect(() => {
    lastTypingSentRef.current = 0;
  }, [conversationId]);

  // Determine media category from MIME and filename
  const detectMediaType = (
    file: File,
    override?: "image" | "video" | "audio" | "document" | "sticker",
  ): "image" | "video" | "audio" | "document" | "sticker" => {
    if (override) return override;
    const mime = (file.type || "").toLowerCase();
    const name = (file.name || "").toLowerCase();
    const ext = name.split(".").pop() || "";

    if (name.endsWith(".webp") || mime === "image/webp") {
      return "sticker";
    }
    if (
      mime.startsWith("image/") ||
      ["jpg", "jpeg", "png", "gif"].includes(ext)
    )
      return "image";
    if (
      mime.startsWith("video/") ||
      ["mp4", "3gp", "mov", "mkv", "webm"].includes(ext)
    )
      return "video";
    if (
      mime.startsWith("audio/") ||
      ["mp3", "m4a", "aac", "amr", "ogg", "opus", "wav"].includes(ext)
    )
      return "audio";
    return "document";
  };

  // Pre-flight file validation against Meta limits
  const validateFile = (
    file: File,
    mediaType: "image" | "video" | "audio" | "document" | "sticker",
  ): { valid: boolean; error?: string } => {
    const size = file.size;

    if (mediaType === "image" && size > META_MEDIA_LIMITS.IMAGE) {
      return {
        valid: false,
        error: `Photo exceeds Meta limit of 5 MB (${formatBytes(size)} selected).`,
      };
    }
    if (mediaType === "video" && size > META_MEDIA_LIMITS.VIDEO) {
      return {
        valid: false,
        error: `Video exceeds Meta limit of 16 MB (${formatBytes(size)} selected).`,
      };
    }
    if (mediaType === "audio" && size > META_MEDIA_LIMITS.AUDIO) {
      return {
        valid: false,
        error: `Audio exceeds Meta limit of 16 MB (${formatBytes(size)} selected).`,
      };
    }
    if (mediaType === "document" && size > META_MEDIA_LIMITS.DOCUMENT) {
      return {
        valid: false,
        error: `Document exceeds Meta limit of 100 MB (${formatBytes(size)} selected).`,
      };
    }
    if (mediaType === "sticker") {
      if (size > META_MEDIA_LIMITS.STICKER) {
        return {
          valid: false,
          error: `Sticker exceeds Meta limit of 500 KB (${formatBytes(size)} selected).`,
        };
      }
      if (
        !file.name.toLowerCase().endsWith(".webp") &&
        file.type !== "image/webp"
      ) {
        return {
          valid: false,
          error: "Stickers must be in WebP format (*.webp).",
        };
      }
    }

    return { valid: true };
  };

  // Stage and upload file via POST /api/whatsapp/messages/media/upload
  const handleStageFile = useCallback(
    async (
      file: File,
      mediaTypeOverride?: "image" | "video" | "audio" | "document" | "sticker",
    ) => {
      setValidationError(null);
      setShowAttachmentMenu(false);

      if (!isWindowActive) {
        onOpenTemplates();
        return;
      }

      const mediaType = detectMediaType(file, mediaTypeOverride);
      const validation = validateFile(file, mediaType);
      if (!validation.valid) {
        setValidationError(
          validation.error || "File does not meet Meta constraints.",
        );
        return;
      }

      const previewUrl = URL.createObjectURL(file);
      const staged: StagedMediaState = {
        file,
        previewUrl,
        filename: file.name,
        originalName: file.name,
        mimeType: file.type || "application/octet-stream",
        mediaType,
        size: file.size,
        uploading: true,
      };

      setStagedMedia(staged);
      setCaption("");

      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("mediaType", mediaType);

        const res = await fetch("/api/whatsapp/messages/media/upload", {
          method: "POST",
          body: formData,
        });

        const json = await res.json();
        if (json.success && json.data) {
          setStagedMedia((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              uploading: false,
              url: json.data.localUrl,
              mediaId: json.data.mediaId,
              filename: json.data.filename,
              mimeType: json.data.mimeType || prev.mimeType,
              mediaType: json.data.mediaType || prev.mediaType,
            };
          });
        } else {
          // If upload to Meta API route fails, fallback to legacy staging route
          const fallbackForm = new FormData();
          fallbackForm.append("file", file);
          const fallbackRes = await fetch("/api/medias/upload", {
            method: "POST",
            body: fallbackForm,
          });
          const fallbackJson = await fallbackRes.json();
          if (fallbackJson.success && fallbackJson.data) {
            setStagedMedia((prev) => {
              if (!prev) return null;
              return {
                ...prev,
                uploading: false,
                url: fallbackJson.data.url,
                filename: fallbackJson.data.filename,
              };
            });
          } else {
            setValidationError(json.error || "Failed to stage media file.");
            setStagedMedia(null);
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Error uploading file";
        setValidationError(msg);
        setStagedMedia(null);
      }
    },
    [isWindowActive, onOpenTemplates],
  );

  // Listen to external dropped file from ChatWindow
  useEffect(() => {
    if (externalFile) {
      handleStageFile(externalFile);
      if (onClearExternalFile) {
        onClearExternalFile();
      }
    }
  }, [externalFile, handleStageFile, onClearExternalFile]);

  // Clean up object URLs on unmount or un-stage
  useEffect(() => {
    return () => {
      if (stagedMedia?.previewUrl) {
        URL.revokeObjectURL(stagedMedia.previewUrl);
      }
    };
  }, [stagedMedia?.previewUrl]);

  // Close menus on outside click or escape
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        attachmentMenuRef.current &&
        !attachmentMenuRef.current.contains(event.target as Node) &&
        attachmentBtnRef.current &&
        !attachmentBtnRef.current.contains(event.target as Node)
      ) {
        setShowAttachmentMenu(false);
      }

      if (
        emojiPickerRef.current &&
        !emojiPickerRef.current.contains(event.target as Node) &&
        emojiBtnRef.current &&
        !emojiBtnRef.current.contains(event.target as Node)
      ) {
        setShowEmojiPicker(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAttachmentMenu(false);
        setShowEmojiPicker(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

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
    if (
      stagedMedia &&
      (stagedMedia.mediaType === "image" ||
        stagedMedia.mediaType === "video" ||
        stagedMedia.mediaType === "document")
    ) {
      setCaption((prev) => (prev + emoji).slice(0, 1024));
      return;
    }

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

  // Handle sending recorded audio note
  const handleSendAudioNote = async (
    blob: Blob,
    durationSeconds: number,
    mimeType: string,
  ) => {
    if (!isWindowActive) {
      setIsRecording(false);
      onOpenTemplates();
      return;
    }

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
      formData.append("mediaType", "audio");

      const res = await fetch("/api/whatsapp/messages/media/upload", {
        method: "POST",
        body: formData,
      });

      const json = await res.json();
      if (json.success && json.data) {
        setIsRecording(false);
        const replyMetaId =
          replyingTo?.metaMessageId ||
          replyingTo?.whatsappMessageId ||
          undefined;
        await onSendMessage(
          "",
          {
            mediaUrl: json.data.localUrl,
            mediaId: json.data.mediaId || undefined,
            mediaType: "audio",
            mediaMimeType: mimeType,
            filename: json.data.originalName || `voice-note.${ext}`,
            duration: Math.round(durationSeconds),
            isVoiceNote: true,
          },
          replyMetaId,
        );
        if (onCancelReply) onCancelReply();
      } else {
        alert(json.error || "Failed to upload voice message");
      }
    } catch (err) {
      console.error("Error sending voice note:", err);
      alert("Error sending voice note");
    }
  };

  // Auto-focus textarea or caption input when quoting a message
  useEffect(() => {
    if (replyingTo) {
      if (stagedMedia && captionInputRef.current) {
        captionInputRef.current.focus();
      } else if (textareaRef.current) {
        textareaRef.current.focus();
      }
    }
  }, [replyingTo, stagedMedia]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (sending || stagedMedia?.uploading) return;

    if (!isWindowActive) {
      onOpenTemplates();
      return;
    }

    if (!text.trim() && !stagedMedia) return;

    const messageToSend = stagedMedia ? caption.trim() : text;
    const currentStaged = stagedMedia;
    const replyMetaId =
      replyingTo?.metaMessageId || replyingTo?.whatsappMessageId || undefined;
    const shouldPreview = Boolean(
      detectedUrl && previewUrlEnabled && !currentStaged,
    );

    // Reset local states optimistically
    setText("");
    setCaption("");
    setStagedMedia(null);
    setShowEmojiPicker(false);
    setShowAttachmentMenu(false);
    setValidationError(null);
    lastTypingSentRef.current = 0;
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    try {
      await onSendMessage(
        messageToSend,
        currentStaged
          ? {
              mediaUrl: currentStaged.url || currentStaged.previewUrl,
              mediaId: currentStaged.mediaId || undefined,
              mediaType: currentStaged.mediaType,
              mediaMimeType: currentStaged.mimeType,
              filename: currentStaged.originalName,
              isVoiceNote: false,
            }
          : undefined,
        replyMetaId,
        shouldPreview,
      );
      if (onCancelReply) onCancelReply();
      setLinkPreviewData(null);
      setPreviewUrlEnabled(true);
      lastDetectedUrlRef.current = null;
    } catch {
      // Restore on failure
      if (currentStaged) {
        setStagedMedia(currentStaged);
        setCaption(messageToSend);
      } else {
        setText(messageToSend);
      }
    }
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) => {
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
              <strong className="font-semibold">Customer Window Closed:</strong>{" "}
              Free-form messaging is locked outside 24h. Send an approved
              template to re-engage.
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

      {/* Pre-Flight Constraint Validation Alert */}
      {validationError && (
        <div className="flex items-center justify-between gap-3 px-3.5 py-2 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 animate-in fade-in shadow-2xs">
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span className="font-bold shrink-0">⚠️ Meta Limit:</span>
            <span className="truncate">{validationError}</span>
          </div>
          <button
            type="button"
            onClick={() => setValidationError(null)}
            className="text-rose-500 hover:text-rose-800 p-0.5 rounded cursor-pointer"
            title="Dismiss error"
          >
            <XMarkIcon className="w-3.5 h-3.5" />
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
                  Replying to{" "}
                  {replyingTo.direction === "outbound" ? "You" : "Customer"}
                </span>
                {replyingTo.messageType &&
                  replyingTo.messageType !== "text" && (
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

      {/* Interactive Staged Media Card with Live Preview & Caption */}
      {stagedMedia && (
        <div className="p-3 bg-slate-50 border border-slate-200/90 rounded-2xl space-y-2.5 animate-in fade-in slide-in-from-bottom-2 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {/* Thumbnail representation */}
              {stagedMedia.mediaType === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={stagedMedia.previewUrl}
                  alt="Preview"
                  className="w-14 h-14 rounded-xl object-cover shrink-0 border border-slate-200 shadow-2xs bg-slate-100"
                />
              ) : stagedMedia.mediaType === "video" ? (
                <div className="relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border border-slate-200 bg-slate-900 flex items-center justify-center shadow-2xs">
                  <video
                    src={stagedMedia.previewUrl}
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 flex items-center justify-center text-white">
                    <svg className="w-6 h-6 fill-current" viewBox="0 0 24 24">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  </div>
                </div>
              ) : stagedMedia.mediaType === "sticker" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <div className="w-14 h-14 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center p-1 shrink-0">
                  <img
                    src={stagedMedia.previewUrl}
                    alt="Sticker Preview"
                    className="max-h-12 max-w-12 object-contain"
                  />
                </div>
              ) : stagedMedia.mediaType === "audio" ? (
                <div className="w-14 h-14 rounded-xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
                  <MusicalNoteIcon className="w-6 h-6" />
                </div>
              ) : (
                <div className="w-14 h-14 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0 font-bold text-xs uppercase">
                  {stagedMedia.originalName.split(".").pop()?.slice(0, 4) ||
                    "DOC"}
                </div>
              )}

              {/* File details */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className="font-semibold text-slate-800 text-xs truncate"
                    title={stagedMedia.originalName}
                  >
                    {stagedMedia.originalName}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded bg-slate-200 text-slate-700 shrink-0">
                    {stagedMedia.mediaType}
                  </span>
                </div>
                <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500">
                  <span>{formatBytes(stagedMedia.size)}</span>
                  <span>•</span>
                  {stagedMedia.uploading ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-600 font-medium">
                      <SpinnerIcon className="w-3.5 h-3.5" />
                      Uploading to WhatsApp Cloud...
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <CheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                      Ready to send
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Cancel / Discard Attachment */}
            <button
              type="button"
              onClick={() => {
                if (stagedMedia.previewUrl)
                  URL.revokeObjectURL(stagedMedia.previewUrl);
                setStagedMedia(null);
                setCaption("");
              }}
              className="text-slate-400 hover:text-rose-600 p-1.5 rounded-full hover:bg-slate-200/60 transition-colors cursor-pointer shrink-0"
              title="Remove attachment"
            >
              <XMarkIcon className="w-4 h-4" />
            </button>
          </div>

          {/* Caption Input for Image, Video, Document */}
          {stagedMedia.mediaType === "image" ||
          stagedMedia.mediaType === "video" ||
          stagedMedia.mediaType === "document" ? (
            <div className="pt-2 border-t border-slate-200/80 flex items-center gap-2">
              <input
                ref={captionInputRef}
                type="text"
                value={caption}
                maxLength={1024}
                onChange={(e) => setCaption(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Add a caption... (optional, press Enter to send)"
                className="flex-1 bg-white border border-slate-200/90 rounded-xl px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
              />
              <span className="text-[10px] text-slate-400 font-mono shrink-0">
                {caption.length}/1024
              </span>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-200/80 text-[11px] text-slate-500 italic">
              💡 Meta WhatsApp Cloud API does not support captions on{" "}
              {stagedMedia.mediaType === "sticker" ? "stickers" : "audio files"}
              .
            </div>
          )}
        </div>
      )}

      {/* Live Composer Link Preview Badge (Shown when no media staged) */}
      {!stagedMedia &&
        Boolean(
          detectedUrl &&
          previewUrlEnabled &&
          (linkPreviewLoading || linkPreviewData),
        ) && (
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
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"
                    />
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
                      : linkPreviewData?.siteName ||
                        linkPreviewData?.domain ||
                        detectedUrl}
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

      {/* Floating Attachment Menu Popover */}
      {showAttachmentMenu && (
        <div
          ref={attachmentMenuRef}
          className="absolute bottom-16 left-12 z-50 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 space-y-1 animate-in fade-in zoom-in-95"
        >
          {/* Photos & Videos */}
          <button
            type="button"
            onClick={() => photoVideoInputRef.current?.click()}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition-colors text-left cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-200/80 transition-colors">
              <PhotoIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-800">
                Photos & Videos
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                JPG, PNG (5MB), MP4 (16MB)
              </div>
            </div>
          </button>

          {/* Document */}
          <button
            type="button"
            onClick={() => documentInputRef.current?.click()}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition-colors text-left cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-200/80 transition-colors">
              <DocumentTextIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-800">
                Document
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                PDF, Word, Excel, PPT (100MB)
              </div>
            </div>
          </button>

          {/* Audio */}
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition-colors text-left cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-200/80 transition-colors">
              <MusicalNoteIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-800">
                Audio File
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                MP3, AAC, OGG, AMR (16MB)
              </div>
            </div>
          </button>

          {/* Sticker */}
          <button
            type="button"
            onClick={() => stickerInputRef.current?.click()}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-slate-50 transition-colors text-left cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-100 border border-slate-200 text-slate-700 flex items-center justify-center shrink-0 group-hover:bg-slate-200/80 transition-colors">
              <StickerIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-800">
                Sticker
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                WebP 512x512 (500KB)
              </div>
            </div>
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
          disabled={sending || Boolean(stagedMedia?.uploading)}
        />
      ) : (
        <form onSubmit={handleSubmit} className="flex items-end gap-2">
          {/* Hidden File Inputs for Attachment Types */}
          <input
            ref={photoVideoInputRef}
            type="file"
            accept="image/jpeg,image/png,video/mp4,video/3gpp,.jpg,.jpeg,.png,.mp4,.3gp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                const isVideo =
                  file.type.startsWith("video/") ||
                  /\.(mp4|3gp)$/i.test(file.name);
                handleStageFile(file, isVideo ? "video" : "image");
              }
              e.target.value = "";
            }}
            className="hidden"
          />
          <input
            ref={documentInputRef}
            type="file"
            accept="application/pdf,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,.pdf,.xls,.xlsx,.doc,.docx,.ppt,.pptx,.txt"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleStageFile(file, "document");
              e.target.value = "";
            }}
            className="hidden"
          />
          <input
            ref={audioInputRef}
            type="file"
            accept="audio/aac,audio/mp4,audio/mpeg,audio/amr,audio/ogg,audio/mp3,audio/*,.mp3,.m4a,.aac,.amr,.ogg,.opus,.wav"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleStageFile(file, "audio");
              e.target.value = "";
            }}
            className="hidden"
          />
          <input
            ref={stickerInputRef}
            type="file"
            accept="image/webp,.webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleStageFile(file, "sticker");
              e.target.value = "";
            }}
            className="hidden"
          />

          {/* Action Buttons Group */}
          <div className="flex items-center gap-1">
            {/* Emoji Button */}
            <div className="relative group">
              <button
                ref={emojiBtnRef}
                type="button"
                disabled={sending || !isWindowActive}
                onClick={() => setShowEmojiPicker((prev) => !prev)}
                title={showEmojiPicker ? "Close emoji picker" : "Add emoji"}
                aria-label="Add emoji"
                className={`h-[42px] w-[42px] rounded-xl border border-slate-200 transition-colors shrink-0 cursor-pointer flex items-center justify-center ${
                  showEmojiPicker
                    ? "bg-amber-100/60 border-amber-300 text-amber-800"
                    : "text-slate-500 hover:text-amber-600 hover:border-amber-200 hover:bg-amber-50/60"
                } disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                <SmileIcon className="w-4 h-4" />
              </button>
              <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity z-30">
                Emojis
              </div>
            </div>

            {/* Attachment Menu Button */}
            <div className="relative group">
              <button
                ref={attachmentBtnRef}
                type="button"
                disabled={sending || !isWindowActive}
                onClick={() => setShowAttachmentMenu((prev) => !prev)}
                title={
                  !isWindowActive
                    ? "Window expired (use template with media)"
                    : "Attach photo, video, audio, document, or sticker"
                }
                aria-label="Attach media or document"
                className={`h-[42px] w-[42px] rounded-xl border transition-colors shrink-0 cursor-pointer flex items-center justify-center ${
                  showAttachmentMenu
                    ? "bg-emerald-100/60 border-emerald-300 text-emerald-800"
                    : "border-slate-200 text-slate-500 hover:text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50/60"
                } disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {stagedMedia?.uploading ? (
                  <SpinnerIcon className="w-4 h-4 text-emerald-600" />
                ) : (
                  <PaperclipIcon className="w-4 h-4" />
                )}
              </button>
              <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity z-30">
                Attachments
              </div>
            </div>

            {/* Microphone Button */}
            <div className="relative group">
              <button
                type="button"
                disabled={sending || Boolean(stagedMedia) || !isWindowActive}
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
                    : stagedMedia
                      ? "Cannot record voice while media is attached"
                      : "Record voice message"
                }
                aria-label="Record voice message"
                className="h-[42px] w-[42px] rounded-xl border border-slate-200 text-slate-500 hover:text-emerald-700 hover:border-emerald-200 hover:bg-emerald-50/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer flex items-center justify-center"
              >
                <MicrophoneIcon className="w-4 h-4" />
              </button>
              <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity z-30">
                Voice Note
              </div>
            </div>

            {/* Flows Trigger Button */}
            {onOpenFlows && (
              <div className="relative group">
                <button
                  type="button"
                  disabled={sending || !isWindowActive}
                  onClick={onOpenFlows}
                  title="WhatsApp Flows"
                  aria-label="WhatsApp Flows"
                  className={`h-[42px] w-[42px] rounded-xl border transition-colors shrink-0 cursor-pointer flex items-center justify-center ${
                    !isWindowActive
                      ? "border-slate-200 text-slate-400 opacity-40 cursor-not-allowed"
                      : "border-slate-200 text-slate-600 hover:text-indigo-600 hover:border-indigo-200 hover:bg-indigo-50/60"
                  }`}
                >
                  <LightningIcon className="w-4 h-4 text-indigo-600" />
                </button>
                <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity z-30">
                  WhatsApp Flows
                </div>
              </div>
            )}

            {/* Templates Action Button */}
            <div className="relative group">
              <button
                type="button"
                onClick={onOpenTemplates}
                title={
                  !isWindowActive
                    ? "Choose Template (Required)"
                    : "Message Templates"
                }
                aria-label="Message Templates"
                className={`h-[42px] w-[42px] rounded-xl border transition-colors shrink-0 cursor-pointer flex items-center justify-center ${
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
              </button>
              <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white shadow-md opacity-0 group-hover:opacity-100 transition-opacity z-30">
                {!isWindowActive
                  ? "Choose Template (Required)"
                  : "Message Templates"}
              </div>
            </div>
          </div>

          {/* Text Area (Shown when no media is staged, or for free-form messaging) */}
          <div className="flex-1 relative">
            <textarea
              ref={textareaRef}
              rows={1}
              value={text}
              disabled={sending || Boolean(stagedMedia)}
              onChange={(e) => {
                const val = e.target.value;
                setText(val);
                if (val.trim()) {
                  triggerTypingIndicator();
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                stagedMedia
                  ? "Attachment ready to send above..."
                  : isWindowActive
                    ? "Type a message... (Press Enter to send, Shift+Enter for newline)"
                    : "Window expired. Click 'Choose Template' to message this customer."
              }
              className={`w-full min-h-[42px] max-h-[120px] resize-none rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                !isWindowActive
                  ? "bg-slate-50/90 border-amber-200/80 focus:ring-amber-500/20 focus:border-amber-400"
                  : stagedMedia
                    ? "bg-slate-100/70 border-slate-200 text-slate-400 cursor-not-allowed"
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
              (!text.trim() && !stagedMedia && isWindowActive) ||
              sending ||
              Boolean(stagedMedia?.uploading)
            }
            className={`h-[42px] w-[42px] rounded-xl font-medium transition-all shrink-0 flex items-center justify-center shadow-xs cursor-pointer ${
              !isWindowActive
                ? "bg-amber-700 hover:bg-amber-800 text-white active:scale-95"
                : "bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40 disabled:hover:bg-emerald-600 disabled:cursor-not-allowed disabled:active:scale-100 active:scale-95"
            }`}
            title={
              !isWindowActive
                ? "Open templates to message customer"
                : stagedMedia?.uploading
                  ? "Uploading attachment..."
                  : "Send WhatsApp message"
            }
          >
            {sending || stagedMedia?.uploading ? (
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
