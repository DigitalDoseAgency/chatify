"use client";

import React, { useState } from "react";
import { MessageItemData, QuotedMessageContext } from "./types";
import { VoiceMessagePlayer } from "./VoiceMessagePlayer";
import { DocumentTextIcon, LightningIcon, ShoppingBagIcon } from "./icons";
import { URL_REGEX, extractFirstUrl } from "@/lib/utils/link-preview";
import { LinkPreviewCard } from "./LinkPreviewCard";

interface MessageBubbleProps {
  message: MessageItemData;
  onRetry?: (message: MessageItemData) => void;
  onReply?: (message: MessageItemData) => void;
  onScrollToMessage?: (messageId: string) => void;
  isSelectionMode?: boolean;
  isSelected?: boolean;
  onToggleSelect?: (messageId: string) => void;
}

function formatTime(dateVal: string | Date): string {
  try {
    const d = new Date(dateVal);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

function isMediaPlaceholder(text: string | null | undefined, hasMedia: boolean): boolean {
  if (!text) return true;
  if (!hasMedia) return false;
  const trimmed = text.trim().toLowerCase();
  return (
    trimmed === "[image]" ||
    trimmed === "[video]" ||
    trimmed === "[audio]" ||
    trimmed === "[document]" ||
    trimmed === "[sticker]" ||
    trimmed === "voice note" ||
    trimmed.startsWith("[image:") ||
    trimmed.startsWith("[document:") ||
    trimmed.startsWith("[sticker:")
  );
}

function renderLinkifiedText(text: string, isOutbound: boolean): React.ReactNode {
  if (!text) return null;
  const parts = text.split(URL_REGEX);
  return parts.map((part, index) => {
    if (part.match(URL_REGEX)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className={`underline underline-offset-2 break-all font-medium transition-colors ${
            isOutbound
              ? "text-emerald-900 hover:text-emerald-950 font-semibold"
              : "text-blue-600 hover:text-blue-800"
          }`}
        >
          {part}
        </a>
      );
    }
    return part;
  });
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({
  message,
  onRetry,
  onReply,
  onScrollToMessage,
  isSelectionMode = false,
  isSelected = false,
  onToggleSelect,
}) => {
  const isOutbound = message.direction === "outbound";
  const isFailed = message.status === "failed";
  const isPending = message.status === "pending";
  const isSent = message.status === "sent";
  const isDelivered = message.status === "delivered";
  const isRead = message.status === "read";
  const isPlayed = message.status === "played";
  const isTemplate = message.messageType === "template";
  const isSticker = message.messageType === "sticker";
  const [lightboxOpen, setLightboxOpen] = useState(false);

  React.useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLightboxOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [lightboxOpen]);

  const interactiveType =
    (message.metadata?.interactiveType as string) ||
    ((message.metadata?.interactive as any)?.type as string) ||
    "";
  const isProductInteractive =
    interactiveType === "product" ||
    interactiveType === "product_list" ||
    interactiveType === "catalog_message";

  const isOrder = message.messageType === "order" || Boolean(message.metadata?.order);
  const isLocation = message.messageType === "location" || Boolean(message.metadata?.location);
  const isContacts = message.messageType === "contacts" || Boolean(message.metadata?.contacts);
  const isSystem = message.messageType === "system";
  const isUnsupported =
    message.messageType === "unsupported" ||
    Boolean((message.metadata as any)?.isUnsupported) ||
    Boolean(message.content?.startsWith("⚠️ [Unsupported message")) ||
    Boolean(message.content?.startsWith("[Unsupported message"));

  if (isSystem) {
    return (
      <div className="flex justify-center my-2 w-full">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-600 text-xs shadow-2xs">
          <span>⚙️</span>
          <span>{message.content}</span>
        </div>
      </div>
    );
  }

  const hasMedia = Boolean(message.mediaUrl);
  const showTextContent = Boolean(
    message.content &&
    !isMediaPlaceholder(message.content, hasMedia) &&
    !isProductInteractive &&
    !isOrder &&
    !isLocation &&
    !isContacts &&
    !isUnsupported
  );

  return (
    <div
      id={`msg-${message.id}`}
      data-meta-id={message.metaMessageId || message.whatsappMessageId || ""}
      className={`group relative flex flex-col my-1 transition-all ${
        isOutbound ? "items-end" : "items-start"
      } ${isSelectionMode ? "pl-9" : ""}`}
    >
      <div
        className={`relative max-w-[85%] sm:max-w-[70%] md:max-w-[58%] ${
          isSelectionMode ? "cursor-pointer" : ""
        }`}
        onClick={isSelectionMode && onToggleSelect ? () => onToggleSelect(message.id) : undefined}
      >
        {/* Selection Checkbox Pill (when in selection mode) */}
        {isSelectionMode && onToggleSelect && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(message.id);
            }}
            aria-label={isSelected ? "Deselect message" : "Select message"}
            className="absolute top-1/2 -translate-y-1/2 -left-8 p-0.5 rounded-full cursor-pointer transition-transform hover:scale-110 z-20"
          >
            <div
              className={`w-5 h-5 rounded-full flex items-center justify-center transition-all ${
                isSelected
                  ? "bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-300"
                  : "border-2 border-slate-300 bg-white hover:border-emerald-500 shadow-2xs"
              }`}
            >
              {isSelected && (
                <svg
                  className="w-3 h-3 stroke-current"
                  viewBox="0 0 24 24"
                  fill="none"
                  strokeWidth={3}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              )}
            </div>
          </button>
        )}

        {/* Quick Reply Button on Bubble Hover */}
        {onReply && !isFailed && !isPending && !isSelectionMode && (
          <button
            type="button"
            onClick={() => onReply(message)}
            title="Reply to this message"
            className={`absolute top-2 p-1.5 rounded-full bg-white shadow-md border border-slate-200 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 transition-all opacity-0 group-hover:opacity-100 z-10 cursor-pointer ${
              isOutbound ? "-left-9" : "-right-9"
            }`}
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M3 10h10a5 5 0 015 5v2m-15-7l4-4m-4 4l4 4"
              />
            </svg>
          </button>
        )}

        {/* Quick Select Message Hover Button (when not yet in selection mode) */}
        {!isSelectionMode && onToggleSelect && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSelect(message.id);
            }}
            title="Select message"
            className={`absolute top-2 p-1.5 rounded-full bg-white shadow-md border border-slate-200 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 transition-all opacity-0 group-hover:opacity-100 z-10 cursor-pointer ${
              isOutbound ? "-left-17" : "-right-17"
            }`}
          >
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4"
              />
            </svg>
          </button>
        )}

        <div
          className={`relative transition-all ${
            isSelected ? "ring-2 ring-emerald-500 ring-offset-2 shadow-md " : ""
          }${
            isSticker
              ? "p-0 bg-transparent border-0 shadow-none"
              : isFailed
              ? "rounded-2xl px-3.5 py-2 text-sm border border-rose-300 bg-rose-50 text-rose-900"
              : isOutbound
              ? "rounded-2xl px-3.5 py-2 text-sm bg-[#dcfce7] text-slate-900 border border-emerald-200/70 rounded-tr-xs shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
              : "rounded-2xl px-3.5 py-2 text-sm bg-white text-slate-800 border border-slate-200/80 rounded-tl-xs shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
          }`}
        >
          {/* Forwarded Header Indicator */}
          {(Boolean((message.metadata as any)?.forwarded) ||
            Boolean((message.metadata?.replyTo as any)?.forwarded)) && (
            <div className="flex items-center gap-1 text-[11px] italic text-slate-400 mb-1">
              <svg
                className="w-3.5 h-3.5 text-slate-400 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 7l5 5m0 0l-5 5m5-5H6"
                />
              </svg>
              <span>
                {Boolean((message.metadata as any)?.frequentlyForwarded) ||
                Boolean((message.metadata?.replyTo as any)?.frequentlyForwarded)
                  ? "Frequently forwarded"
                  : "Forwarded"}
              </span>
            </div>
          )}

          {/* Quoted Message / Contextual Reply Card */}
          {Boolean(message.metadata?.replyTo) && (() => {
            const reply = message.metadata?.replyTo as QuotedMessageContext;
            const targetId = reply.metaMessageId || reply.dbMessageId || "";
            return (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  if (targetId && onScrollToMessage) {
                    onScrollToMessage(targetId);
                  }
                }}
                className={`mb-2 p-2 rounded-lg border-l-4 cursor-pointer transition-all text-xs select-none ${
                  isOutbound
                    ? "bg-emerald-100/80 border-emerald-600 hover:bg-emerald-200/80 text-slate-800"
                    : "bg-slate-100/90 border-teal-500 hover:bg-slate-200/90 text-slate-800"
                }`}
                title="Click to jump to quoted message"
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span
                    className={`font-semibold text-[11px] truncate ${
                      isOutbound ? "text-emerald-900" : "text-teal-900"
                    }`}
                  >
                    {reply.senderName || "Quoted Message"}
                  </span>
                  {reply.messageType && reply.messageType !== "text" && (
                    <span className="text-[10px] uppercase font-bold text-slate-500 bg-white/70 px-1 py-0.2 rounded border border-slate-200/50">
                      {reply.messageType}
                    </span>
                  )}
                </div>

                {/* Referred Catalog Product Badge if present */}
                {reply.referredProduct && (
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold text-emerald-800 mb-1">
                    <ShoppingBagIcon className="w-3 h-3 text-emerald-600 shrink-0" />
                    <span>Item SKU: {reply.referredProduct.productRetailerId}</span>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {reply.mediaUrl && (
                    <img
                      src={reply.mediaUrl}
                      alt="thumbnail"
                      className="w-8 h-8 rounded object-cover shrink-0 border border-black/10"
                    />
                  )}
                  <p className="line-clamp-2 text-slate-600 text-[11px] leading-snug">
                    {reply.messageType === "unsupported" ||
                    reply.snippet?.startsWith("⚠️ [Unsupported message") ||
                    reply.snippet?.startsWith("[Unsupported message")
                      ? "Unsupported message"
                      : reply.snippet || "Quoted message"}
                  </p>
                </div>
              </div>
            );
          })()}
        {/* Template Header Badge */}
        {isTemplate && (
          <div
            className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full mb-1.5 ${
              isOutbound
                ? "bg-emerald-200/60 text-emerald-900"
                : "bg-amber-100 text-amber-800"
            }`}
          >
            <DocumentTextIcon className="w-3.5 h-3.5 shrink-0" />
            <span>WhatsApp Template</span>
          </div>
        )}

        {/* Flow Automation Badge */}
        {Boolean(message.flowSessionId) && (
          <div
            className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full mb-1.5 ${
              isOutbound
                ? "bg-emerald-200/60 text-emerald-900"
                : "bg-indigo-100 text-indigo-800"
            }`}
          >
            <LightningIcon className="w-3 h-3 shrink-0" />
            <span>Flow Automation</span>
          </div>
        )}

        {/* Interactive Button / List / Quick Reply Badge */}
        {Boolean(message.metadata?.interactiveReply) && (() => {
          const reply = message.metadata?.interactiveReply as Record<string, any>;
          const choiceText =
            reply.title ||
            reply.text ||
            (reply.type === "nfm_reply" ? "Flow Response" : "") ||
            (reply.type === "location_request_message" ? "Shared Location" : "");
          if (!choiceText) return null;
          return (
            <div
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full mb-1.5 ${
                isOutbound
                  ? "bg-emerald-200/60 text-emerald-900"
                  : "bg-sky-100 text-sky-800"
              }`}
            >
              <svg className="w-3 h-3 text-current shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <circle cx="12" cy="12" r="9" strokeWidth="2" />
                <circle cx="12" cy="12" r="4" fill="currentColor" />
              </svg>
              <span>Choice:</span>
              <span className="font-semibold">{choiceText}</span>
            </div>
          );
        })()}

        {/* WhatsApp Flow (NFM) Submitted Form Data Card */}
        {Boolean((message.metadata?.interactiveReply as any)?.flowData) && (() => {
          const flowData = (message.metadata?.interactiveReply as any).flowData;
          if (typeof flowData !== "object" || Object.keys(flowData).length === 0) return null;
          return (
            <div className="mb-2 p-2.5 bg-slate-50/90 border border-slate-200/80 rounded-xl text-xs space-y-1">
              <div className="font-semibold text-slate-700 text-[10px] uppercase tracking-wider">
                Submitted Flow Responses
              </div>
              {Object.entries(flowData).map(([key, val]) => (
                <div key={key} className="flex justify-between gap-4 text-slate-600 text-[11px]">
                  <span className="capitalize font-medium text-slate-500">{key.replace(/_/g, " ")}:</span>
                  <span className="font-semibold text-slate-900 text-right truncate max-w-[180px]">{String(val)}</span>
                </div>
              ))}
            </div>
          );
        })()}

        {/* Location Google Maps Link */}
        {Boolean((message.metadata as any)?.location) && (() => {
          const loc = (message.metadata as any).location;
          if (!loc?.latitude || !loc?.longitude) return null;
          const mapUrl = `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`;
          return (
            <div className="mb-1.5">
              <a
                href={mapUrl}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-2 p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-semibold transition-colors"
              >
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>View on Google Maps</span>
              </a>
            </div>
          );
        })()}

        {/* Media Loading Placeholder while two-step download runs */}
        {!message.mediaUrl && (message.metaMediaId || (message.metadata as any)?.mediaId) && (
          <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-100 border border-slate-200/60 mb-1.5 text-slate-600 text-xs">
            <svg className="w-4 h-4 animate-spin text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            <div className="min-w-0 flex-1">
              <p className="font-medium text-slate-800">
                {message.messageType === "audio" ? "Loading voice note..." : `Downloading ${message.messageType || "media"}...`}
              </p>
              <p className="text-[10px] text-slate-400">Fetching from WhatsApp Cloud CDN</p>
            </div>
          </div>
        )}

        {/* Media Attachment if available */}
        {message.mediaUrl && (
          <div className={`overflow-hidden mb-1 ${isSticker ? "bg-transparent p-0 border-0" : "rounded-xl border border-slate-200/60 bg-slate-100"}`}>
            {isSticker ? (
              <div className="flex flex-col items-center p-0">
                <img
                  src={message.mediaUrl}
                  alt="Sticker"
                  className="max-h-36 max-w-36 sm:max-h-40 sm:max-w-40 object-contain drop-shadow-sm select-none hover:scale-105 transition-transform"
                />
              </div>
            ) : message.mediaMimeType?.startsWith("image/") ? (
              <div>
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="block group w-full text-left cursor-pointer"
                  title="Click to view full image"
                >
                  <img
                    src={message.mediaUrl}
                    alt="Attachment"
                    className="max-h-64 rounded-lg object-cover w-full group-hover:opacity-95 transition-opacity"
                  />
                </button>

                {/* Lightbox Modal */}
                {lightboxOpen && (
                  <div
                    className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
                    onClick={() => setLightboxOpen(false)}
                  >
                    <div
                      className="relative max-w-4xl max-h-[90vh] flex flex-col items-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="absolute top-2 right-2 flex items-center gap-2 z-10">
                        <a
                          href={message.mediaUrl}
                          download
                          target="_blank"
                          rel="noreferrer"
                          className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-full transition-colors cursor-pointer"
                          title="Download full image"
                        >
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                          </svg>
                        </a>
                        <button
                          type="button"
                          onClick={() => setLightboxOpen(false)}
                          className="p-2 bg-white/20 hover:bg-white/40 text-white rounded-full transition-colors cursor-pointer"
                          title="Close"
                        >
                          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                      <img
                        src={message.mediaUrl}
                        alt="Full Resolution Preview"
                        className="max-h-[80vh] max-w-full rounded-lg object-contain shadow-2xl"
                      />
                      {Boolean(message.metadata?.caption || (message.content && !isMediaPlaceholder(message.content, true))) && (
                        <div className="mt-3 px-4 py-2 bg-black/60 rounded-xl text-white text-sm max-w-xl text-center">
                          {String(message.metadata?.caption || message.content)}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : message.messageType === "audio" || message.mediaMimeType?.startsWith("audio/") || /\.(mp3|m4a|aac|amr|ogg|opus|wav)$/i.test(message.mediaUrl || "") ? (
              <div className="p-2">
                <VoiceMessagePlayer
                  src={message.mediaUrl}
                  duration={message.duration}
                  isOutbound={isOutbound}
                />
              </div>
            ) : message.messageType === "video" || message.mediaMimeType?.startsWith("video/") || /\.(mp4|3gp|webm)$/i.test(message.mediaUrl || "") ? (
              <video
                controls
                src={message.mediaUrl}
                className="max-h-64 rounded-lg object-cover w-full"
              />
            ) : (() => {
              const docName = String(
                message.metadata?.filename ||
                (message.content && !isMediaPlaceholder(message.content, true) ? message.content : "Document attachment")
              );
              const ext = docName.split(".").pop()?.toUpperCase() || "DOC";
              const isPdf = ext === "PDF";
              const isExcel = ext === "XLS" || ext === "XLSX" || ext === "CSV";
              const isWord = ext === "DOC" || ext === "DOCX";
              const isPpt = ext === "PPT" || ext === "PPTX";

              const badgeColor = isPdf
                ? "bg-rose-100 text-rose-700"
                : isExcel
                ? "bg-emerald-100 text-emerald-800"
                : isWord
                ? "bg-blue-100 text-blue-800"
                : isPpt
                ? "bg-amber-100 text-amber-800"
                : "bg-slate-100 text-slate-700";

              return (
                <a
                  href={message.mediaUrl}
                  target="_blank"
                  rel="noreferrer"
                  download
                  className="flex items-center gap-3 p-2.5 bg-white/70 hover:bg-white text-xs font-medium rounded-lg transition-colors border border-slate-200/60"
                >
                  <div className={`w-9 h-9 rounded-lg ${badgeColor} flex items-center justify-center font-bold text-[11px] shrink-0 uppercase tracking-wider`}>
                    {ext.slice(0, 4)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 truncate" title={docName}>
                      {docName}
                    </p>
                    <span className="text-[10px] text-emerald-700 font-medium underline">
                      Download / View
                    </span>
                  </div>
                </a>
              );
            })()}
          </div>
        )}

        {/* Interactive Product / Catalog Message Display */}
        {isProductInteractive && (() => {
          const meta = message.metadata || {};
          const interactive = (meta.interactive as any) || {};
          const action = interactive.action || {};

          if (interactiveType === "product") {
            const retailerId = action.product_retailer_id;
            const bodyText = interactive.body?.text;
            const footerText = interactive.footer?.text;
            return (
              <div className="space-y-2 mb-1 min-w-[220px]">
                <div
                  className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    isOutbound ? "bg-emerald-200/60 text-emerald-900" : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  <ShoppingBagIcon className="w-3 h-3 shrink-0" />
                  <span>Product Card</span>
                </div>
                {bodyText && <div className="text-sm font-normal text-slate-900">{bodyText}</div>}
                <div className="bg-white/90 rounded-xl border border-slate-200 p-3 shadow-2xs space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
                      <ShoppingBagIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        Product: {retailerId}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">
                        Catalog: {action.catalog_id || (meta.catalogId as string)}
                      </div>
                    </div>
                  </div>
                  <div className="w-full py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-center text-xs font-semibold text-emerald-800 flex items-center justify-center gap-1.5 transition-colors">
                    <ShoppingBagIcon className="w-3.5 h-3.5 text-emerald-700" />
                    <span>View item</span>
                  </div>
                </div>
                {footerText && <div className="text-[11px] text-slate-500 italic">{footerText}</div>}
              </div>
            );
          }

          if (interactiveType === "product_list") {
            const headerText = interactive.header?.text;
            const bodyText = interactive.body?.text;
            const footerText = interactive.footer?.text;
            const sections: Array<{ title: string; product_items: Array<{ product_retailer_id: string }> }> = action.sections || [];
            const totalItems = sections.reduce((acc, s) => acc + (s.product_items?.length || 0), 0);

            return (
              <div className="space-y-2 mb-1 min-w-[220px]">
                <div
                  className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    isOutbound ? "bg-emerald-200/60 text-emerald-900" : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  <ShoppingBagIcon className="w-3 h-3 shrink-0" />
                  <span>Product List ({totalItems} items)</span>
                </div>
                {headerText && <div className="text-xs font-bold text-slate-900">{headerText}</div>}
                {bodyText && <div className="text-sm font-normal text-slate-900">{bodyText}</div>}
                <div className="bg-white/90 rounded-xl border border-slate-200 p-2.5 shadow-2xs space-y-2">
                  {sections.map((sec, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="text-[11px] font-bold text-slate-700 uppercase tracking-wide">
                        {sec.title}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {sec.product_items?.map((item, i) => (
                          <span key={i} className="text-[10px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200">
                            {item.product_retailer_id}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                  <div className="w-full py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-center text-xs font-semibold text-emerald-800 flex items-center justify-center gap-1.5 transition-colors">
                    <ShoppingBagIcon className="w-3.5 h-3.5 text-emerald-700" />
                    <span>View items ({totalItems})</span>
                  </div>
                </div>
                {footerText && <div className="text-[11px] text-slate-500 italic">{footerText}</div>}
              </div>
            );
          }

          if (interactiveType === "catalog_message") {
            const bodyText = interactive.body?.text;
            const footerText = interactive.footer?.text;
            const thumbnailId = action.parameters?.thumbnail_product_retailer_id;

            return (
              <div className="space-y-2 mb-1 min-w-[220px]">
                <div
                  className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    isOutbound ? "bg-emerald-200/60 text-emerald-900" : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  <ShoppingBagIcon className="w-3 h-3 shrink-0" />
                  <span>Catalog Storefront</span>
                </div>
                {bodyText && <div className="text-sm font-normal text-slate-900">{bodyText}</div>}
                <div className="bg-white/90 rounded-xl border border-slate-200 p-3 shadow-2xs space-y-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-100">
                      <ShoppingBagIcon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate">
                        Full Storefront
                      </div>
                      {thumbnailId && (
                        <div className="text-[10px] text-slate-500 truncate">
                          Preview: {thumbnailId}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="w-full py-1.5 bg-slate-100 hover:bg-slate-200 rounded-lg text-center text-xs font-semibold text-emerald-800 flex items-center justify-center gap-1.5 transition-colors">
                    <ShoppingBagIcon className="w-3.5 h-3.5 text-emerald-700" />
                    <span>View catalog</span>
                  </div>
                </div>
                {footerText && <div className="text-[11px] text-slate-500 italic">{footerText}</div>}
              </div>
            );
          }

          return null;
        })()}

        {/* Inbound Customer Order Card Display */}
        {isOrder && (() => {
          const order = (message.metadata?.order as any) || {};
          const items: Array<{ product_retailer_id: string; quantity: number; item_price: number; currency: string }> =
            order.items || [];
          const totalAmount = order.totalAmount || "0.00";
          const currency = order.currency || "USD";
          const customerNote = order.customerNote || order.text;
          const status = order.status || "pending";
          const orderId = order.orderId;

          return (
            <div className="space-y-2.5 mb-1.5 min-w-[240px] sm:min-w-[280px]">
              {/* Card Header & Status */}
              <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2">
                <div className="flex items-center gap-1.5">
                  <div className="w-6 h-6 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <ShoppingBagIcon className="w-3.5 h-3.5" />
                  </div>
                  <span className="font-bold text-xs text-slate-900">
                    {orderId ? `Order #${orderId}` : "WhatsApp Order"}
                  </span>
                </div>
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    status === "fulfilled"
                      ? "bg-emerald-100 text-emerald-800"
                      : status === "confirmed"
                      ? "bg-blue-100 text-blue-800"
                      : status === "cancelled"
                      ? "bg-rose-100 text-rose-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {status}
                </span>
              </div>

              {/* Line items list */}
              <div className="space-y-1.5 py-1">
                {items.length === 0 ? (
                  <div className="text-xs text-slate-500 italic">No items details provided</div>
                ) : (
                  items.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] font-bold">
                          {item.quantity}x
                        </span>
                        <span className="font-medium text-slate-800 truncate" title={item.product_retailer_id}>
                          {item.product_retailer_id}
                        </span>
                      </div>
                      <span className="font-semibold text-slate-900 shrink-0">
                        {item.currency || currency} {(item.item_price * (item.quantity || 1)).toFixed(2)}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* Customer Note */}
              {customerNote && (
                <div className="p-2 bg-amber-50/80 border border-amber-200/70 rounded-xl text-xs text-amber-900">
                  <span className="font-semibold text-[10px] uppercase block text-amber-700 tracking-wide mb-0.5">
                    Customer Note:
                  </span>
                  <span>{customerNote}</span>
                </div>
              )}

              {/* Total calculation */}
              <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">Total:</span>
                <span className="text-sm font-bold text-emerald-700">
                  {currency} {totalAmount}
                </span>
              </div>

              {/* Quick Actions */}
              <div className="pt-1 flex items-center gap-2">
                <a
                  href="/orders"
                  className="flex-1 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-center text-xs font-semibold shadow-2xs transition-colors"
                >
                  Manage Order
                </a>
              </div>
            </div>
          );
        })()}

        {/* Location Card Display */}
        {isLocation && (() => {
          const loc = (message.metadata?.location as any) || {};
          const lat = loc.latitude;
          const lng = loc.longitude;
          const name = loc.name;
          const address = loc.address;
          const mapUrl = loc.url || (lat && lng ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` : undefined);

          return (
            <div className="space-y-2 mb-1.5 min-w-[220px]">
              <div
                className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  isOutbound ? "bg-emerald-200/60 text-emerald-900" : "bg-sky-100 text-sky-800"
                }`}
              >
                <span>📍 Shared Location</span>
              </div>
              <div className="bg-white/90 rounded-xl border border-slate-200 p-2.5 shadow-2xs space-y-1.5">
                {name && <div className="text-xs font-bold text-slate-900">{name}</div>}
                {address && <div className="text-[11px] text-slate-600">{address}</div>}
                {lat && lng && (
                  <div className="text-[10px] text-slate-400 font-mono">
                    {lat.toFixed(5)}, {lng.toFixed(5)}
                  </div>
                )}
                {mapUrl && (
                  <a
                    href={mapUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 flex items-center justify-center gap-1.5 w-full py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-lg border border-emerald-200 transition-colors"
                  >
                    <span>View on Maps</span>
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                  </a>
                )}
              </div>
            </div>
          );
        })()}

        {/* Contact Card Display */}
        {isContacts && (() => {
          const contactList = Array.isArray(message.metadata?.contacts)
            ? (message.metadata?.contacts as any[])
            : [];
          const contact = contactList[0] || {};
          const name = contact.name?.formatted_name || contact.name?.first_name || "Contact";
          const phone = contact.phones?.[0]?.phone;
          const email = contact.emails?.[0]?.email;
          const org = contact.org?.company;

          return (
            <div className="space-y-2 mb-1.5 min-w-[220px]">
              <div
                className={`inline-flex items-center gap-1.5 text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                  isOutbound ? "bg-emerald-200/60 text-emerald-900" : "bg-indigo-100 text-indigo-800"
                }`}
              >
                <span>👤 Contact Card</span>
              </div>
              <div className="bg-white/90 rounded-xl border border-slate-200 p-3 shadow-2xs space-y-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-full bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold text-sm border border-indigo-200 shrink-0">
                    {name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-slate-900 truncate">{name}</div>
                    {org && <div className="text-[10px] text-slate-500 truncate">{org}</div>}
                  </div>
                </div>
                {phone && (
                  <div className="text-xs text-slate-700 flex items-center gap-1.5">
                    <span className="text-[10px] font-medium text-slate-400">Phone:</span>
                    <a href={`tel:${phone}`} className="font-semibold text-emerald-700 hover:underline">
                      {phone}
                    </a>
                  </div>
                )}
                {email && (
                  <div className="text-xs text-slate-700 flex items-center gap-1.5">
                    <span className="text-[10px] font-medium text-slate-400">Email:</span>
                    <a href={`mailto:${email}`} className="text-slate-600 hover:underline truncate">
                      {email}
                    </a>
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* Unsupported WhatsApp Message */}
        {isUnsupported && (
          <p
            className={`text-sm italic py-0.5 select-text ${
              isOutbound ? "text-slate-600" : "text-slate-500"
            }`}
          >
            Unsupported message
          </p>
        )}

        {/* Text Message Content & Link Preview Card */}
        {showTextContent && (
          <div className="whitespace-pre-wrap break-words leading-relaxed text-sm">
            {renderLinkifiedText(message.content!, isOutbound)}
            {(() => {
              const firstUrl = extractFirstUrl(message.content || "");
              if (firstUrl) {
                return <LinkPreviewCard url={firstUrl} isOutbound={isOutbound} />;
              }
              return null;
            })()}
          </div>
        )}

        {/* Message Meta (Timestamp & Delivery Status Ticks) */}
        <div
          className={`flex items-center justify-end gap-1 mt-0.5 text-[11px] ${
            isSticker
              ? "bg-black/50 backdrop-blur-xs text-white/90 rounded-full px-2 py-0.5 text-[10px] w-fit ml-auto mt-1 shadow-2xs"
              : isFailed
              ? "text-rose-600"
              : isOutbound
              ? "text-slate-500 font-medium"
              : "text-slate-400 font-normal"
          }`}
        >
          <span>{formatTime(message.createdAt)}</span>

          {isOutbound && (
            <span className="inline-flex items-center ml-0.5" title={`Status: ${message.status}`}>
              {isPending && (
                <svg
                  className="w-3 h-3 animate-spin text-slate-400"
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
              )}

              {isSent && (
                /* Single Checkmark */
                <svg
                  className="w-3.5 h-3.5 text-slate-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              )}

              {isDelivered && (
                /* Double Checkmark (Grey) */
                <svg
                  className="w-4 h-4 text-slate-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 13l4 4L19 7M9 13l4 4L23 7"
                  />
                </svg>
              )}

              {(isRead || isPlayed) && (
                /* Double Checkmark (Blue) with voice note indicator */
                <span className="inline-flex items-center gap-0.5" title={isPlayed ? "Voice note played by recipient" : "Read by recipient"}>
                  <svg
                    className="w-4 h-4 text-[#0284c7]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2.3}
                      d="M5 13l4 4L19 7M9 13l4 4L23 7"
                    />
                  </svg>
                  {isPlayed && (
                    <span className="text-[10px] text-[#0284c7] font-bold">
                      🎙️
                    </span>
                  )}
                </span>
              )}

              {isFailed && (
                <svg
                  className="w-3.5 h-3.5 text-rose-600"
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                </svg>
              )}
            </span>
          )}
        </div>

        {/* Reactions Pill Display */}
        {Array.isArray((message.metadata as any)?.reactions) && ((message.metadata as any).reactions.length > 0) && (
          <div className="flex flex-wrap items-center gap-1 mt-1 pt-1 border-t border-slate-200/60">
            {((message.metadata as any).reactions as Array<{ emoji: string; from?: string }>).map((r, idx) => (
              <span
                key={idx}
                className="inline-flex items-center px-1.5 py-0.5 rounded-full bg-white/90 shadow-xs border border-slate-200 text-xs select-none"
                title={r.from ? `From: ${r.from}` : undefined}
              >
                {r.emoji}
              </span>
            ))}
          </div>
        )}
      </div>
      </div>

      {/* Failure Info & Retry Button */}
      {isFailed && (
        <div className="flex items-center gap-2 mt-1 px-1 text-xs text-rose-600">
          <span>Failed to deliver{message.errorMessage ? `: ${message.errorMessage}` : ""}</span>
          {onRetry && (
            <button
              onClick={() => onRetry(message)}
              className="underline font-semibold hover:text-rose-800 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}
    </div>
  );
};
