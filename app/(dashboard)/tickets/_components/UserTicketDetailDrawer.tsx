"use client";

import React, { useState, useEffect, useTransition } from "react";
import { type Ticket, type TicketMessage } from "@/lib/db/schema/tickets";
import { replyToTicketUserAction } from "../_actions/ticket-actions";

interface UserTicketDetailDrawerProps {
  ticket: Ticket;
  isOpen: boolean;
  onClose: () => void;
  onTicketUpdated?: () => void;
}

interface DisplayMessage extends TicketMessage {
  senderName: string;
}

export default function UserTicketDetailDrawer({
  ticket,
  isOpen,
  onClose,
  onTicketUpdated,
}: UserTicketDetailDrawerProps) {
  const [messages, setMessages] = useState<DisplayMessage[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [replyMessage, setReplyMessage] = useState("");
  const [copiedCode, setCopiedCode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [isSending, startSendTransition] = useTransition();

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    if (!isOpen || !ticket.id) return;

    async function loadThread() {
      setIsLoadingMessages(true);
      try {
        const res = await fetch(`/api/tickets/${ticket.id}`);
        const json = await res.json();
        if (json.success && json.data?.messages) {
          setMessages(json.data.messages);
        }
      } catch (err) {
        console.error("Failed to load ticket messages:", err);
      } finally {
        setIsLoadingMessages(false);
      }
    }

    loadThread();
  }, [isOpen, ticket.id]);

  if (!isOpen) return null;

  const handleCopyCode = () => {
    navigator.clipboard.writeText(ticket.ticketNumber);
    setCopiedCode(true);
    showToast("Ticket reference copied!");
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyMessage.trim() || isSending) return;

    startSendTransition(async () => {
      const res = await replyToTicketUserAction(ticket.id, replyMessage.trim());

      if (res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            ...res.value,
            senderName: "You",
          },
        ]);
        setReplyMessage("");
        showToast("Reply sent to support team.");
        if (onTicketUpdated) onTicketUpdated();
      } else {
        showToast(res.error.message || "Failed to post reply.");
      }
    });
  };

  const isClosed = ticket.status === "closed";
  const isResolved = ticket.status === "resolved";

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end animate-in fade-in-20 duration-200">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden border-l border-slate-200 animate-in slide-in-from-right duration-250">
        {/* Toast */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl shadow-xl bg-slate-900 text-white text-xs font-medium backdrop-blur-md animate-in slide-in-from-bottom-2 duration-200">
            {toastMessage}
          </div>
        )}

        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <span className="font-mono text-sm font-bold text-slate-900">
              {ticket.ticketNumber}
            </span>
            <button
              type="button"
              onClick={handleCopyCode}
              className="p-1 rounded text-slate-400 hover:text-slate-600 transition"
              title="Copy tracking code"
            >
              {copiedCode ? (
                <span className="text-[10px] text-emerald-600 font-semibold">Copied!</span>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                  <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                  <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                </svg>
              )}
            </button>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-slate-200/70 text-slate-700">
              {ticket.category.replace(/_/g, " ")}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                ticket.status === "open"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : ticket.status === "in_progress"
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : ticket.status === "resolved"
                  ? "bg-purple-50 text-purple-700 border-purple-200"
                  : "bg-slate-100 text-slate-600 border-slate-200"
              }`}
            >
              {ticket.status.replace(/_/g, " ")}
            </span>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Subject & Description */}
          <div className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              {ticket.subject}
            </h2>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 leading-relaxed whitespace-pre-wrap">
              {ticket.description}
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-400">
              <span>Submitted: {new Date(ticket.createdAt).toLocaleString()}</span>
              <span>Priority: <strong className="capitalize text-slate-600">{ticket.priority}</strong></span>
            </div>
          </div>

          {/* Attachments */}
          {ticket.attachments && ticket.attachments.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Attached Images ({ticket.attachments.length})
              </span>
              <div className="grid grid-cols-2 gap-3">
                {ticket.attachments.map((url, idx) => {
                  const filename = url.split("/").pop() || `Image ${idx + 1}`;
                  return (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="group relative flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 bg-white hover:border-emerald-300 hover:shadow-xs transition"
                      title="Click to view full image"
                    >
                      <div className="relative h-12 w-12 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={filename}
                          className="h-full w-full object-cover group-hover:scale-105 transition duration-150"
                        />
                      </div>
                      <div className="truncate flex-1">
                        <span className="text-xs font-semibold text-slate-800 block truncate group-hover:text-emerald-700">
                          {filename}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono block">
                          View Full Image ↗
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* Resolution Notes Box */}
          {(isResolved || isClosed) && ticket.resolutionNotes && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-1.5">
              <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-emerald-600">
                  <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clipRule="evenodd" />
                </svg>
                Resolution Notes from Support Team
              </span>
              <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
                {ticket.resolutionNotes}
              </p>
              {ticket.resolvedAt && (
                <span className="text-[10px] text-emerald-700 block font-mono">
                  Resolved on {new Date(ticket.resolvedAt).toLocaleDateString()}
                </span>
              )}
            </div>
          )}

          {/* Discussion Thread */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Responses & Activity ({messages.length})
              </span>
              {isLoadingMessages && (
                <span className="text-[11px] text-slate-400">Loading discussion...</span>
              )}
            </div>

            <div className="space-y-3">
              {messages.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  No responses yet. Our team has received your ticket and will reply shortly.
                </div>
              ) : (
                messages.map((m) => {
                  const isMe = m.senderName === "You";

                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border text-xs space-y-1 transition ${
                        isMe
                          ? "bg-slate-50 border-slate-200 mr-6"
                          : "bg-emerald-50/60 border-emerald-200 ml-6"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[11px] text-slate-900">
                            {m.senderName}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider ${
                              isMe
                                ? "bg-slate-200 text-slate-700"
                                : "bg-emerald-200 text-emerald-800"
                            }`}
                          >
                            {isMe ? "You" : "Support"}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          • {new Date(m.createdAt).toLocaleDateString()}
                        </span>
                      </div>

                      <p className="whitespace-pre-wrap leading-relaxed text-slate-800">
                        {m.message}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Reply Box (if not closed) */}
        {!isClosed ? (
          <div className="p-4 border-t border-slate-200 bg-slate-50 shrink-0">
            <form onSubmit={handleSendReply} className="space-y-2.5">
              <textarea
                rows={3}
                value={replyMessage}
                onChange={(e) => setReplyMessage(e.target.value)}
                placeholder="Type a response or question for the support team..."
                className="w-full p-3 bg-white border border-slate-200 rounded-xl text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-emerald-500 resize-none"
              />

              <div className="flex items-center justify-between">
                <span className="text-[11px] text-slate-400 italic">
                  Replies are notified directly to assigned support engineers.
                </span>
                <button
                  type="submit"
                  disabled={!replyMessage.trim() || isSending}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition disabled:opacity-50 cursor-pointer inline-flex items-center gap-1.5"
                >
                  {isSending ? "Sending..." : "Send Reply"}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <div className="p-4 border-t border-slate-200 bg-slate-50 text-center text-xs text-slate-500 shrink-0">
            This ticket is closed. If you encounter new issues, please generate a new ticket.
          </div>
        )}
      </div>
    </div>
  );
}
