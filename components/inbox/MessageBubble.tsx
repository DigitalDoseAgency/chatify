"use client";

import React from "react";
import { MessageItemData } from "./types";
import { VoiceMessagePlayer } from "./VoiceMessagePlayer";
import { DocumentTextIcon, LightningIcon } from "./icons";

interface MessageBubbleProps {
  message: MessageItemData;
  onRetry?: (message: MessageItemData) => void;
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
    trimmed.startsWith("[image:") ||
    trimmed.startsWith("[document:")
  );
}

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message, onRetry }) => {
  const isOutbound = message.direction === "outbound";
  const isFailed = message.status === "failed";
  const isPending = message.status === "pending";
  const isSent = message.status === "sent";
  const isDelivered = message.status === "delivered";
  const isRead = message.status === "read";
  const isTemplate = message.messageType === "template";

  const hasMedia = Boolean(message.mediaUrl);
  const showTextContent = Boolean(message.content && !isMediaPlaceholder(message.content, hasMedia));

  return (
    <div
      className={`flex flex-col my-1 ${
        isOutbound ? "items-end" : "items-start"
      }`}
    >
      <div
        className={`relative max-w-[85%] sm:max-w-[70%] md:max-w-[58%] rounded-2xl px-3.5 py-2 text-sm transition-all ${
          isFailed
            ? "border border-rose-300 bg-rose-50 text-rose-900 rounded-2xl"
            : isOutbound
            ? "bg-[#dcfce7] text-slate-900 border border-emerald-200/70 rounded-tr-xs shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
            : "bg-white text-slate-800 border border-slate-200/80 rounded-tl-xs shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
        }`}
      >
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
          <div className="rounded-xl overflow-hidden mb-1 border border-slate-200/60 bg-slate-100">
            {message.mediaMimeType?.startsWith("image/") ? (
              <a href={message.mediaUrl} target="_blank" rel="noreferrer" className="block group">
                <img
                  src={message.mediaUrl}
                  alt="Attachment"
                  className="max-h-64 rounded-lg object-cover w-full group-hover:opacity-95 transition-opacity"
                />
              </a>
            ) : message.messageType === "audio" || message.mediaMimeType?.startsWith("audio/") ? (
              <div className="p-2">
                <VoiceMessagePlayer
                  src={message.mediaUrl}
                  duration={message.duration}
                  isOutbound={isOutbound}
                />
              </div>
            ) : message.mediaMimeType?.startsWith("video/") ? (
              <video
                controls
                src={message.mediaUrl}
                className="max-h-64 rounded-lg object-cover w-full"
              />
            ) : (
              <a
                href={message.mediaUrl}
                target="_blank"
                rel="noreferrer"
                download
                className="flex items-center gap-3 p-2.5 bg-white/70 hover:bg-white text-xs font-medium rounded-lg transition-colors border border-slate-200/60"
              >
                <div className="w-9 h-9 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center font-bold text-xs shrink-0">
                  PDF
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 truncate">
                    {message.content && !isMediaPlaceholder(message.content, true)
                      ? message.content
                      : "Document attachment"}
                  </p>
                  <span className="text-[10px] text-emerald-700 font-medium underline">
                    Download / View
                  </span>
                </div>
              </a>
            )}
          </div>
        )}

        {/* Text Message Content */}
        {showTextContent && (
          <div className="whitespace-pre-wrap break-words leading-relaxed text-sm">
            {message.content}
          </div>
        )}

        {/* Message Meta (Timestamp & Delivery Status Ticks) */}
        <div
          className={`flex items-center justify-end gap-1 mt-0.5 text-[11px] ${
            isFailed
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

              {isRead && (
                /* Double Checkmark (Blue) */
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
