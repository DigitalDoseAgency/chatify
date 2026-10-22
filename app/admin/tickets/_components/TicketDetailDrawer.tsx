"use client";

import React, { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import {
  type AdminTicketDetails,
  type AdminTicketMessageDetails,
} from "@/lib/db/queries/tickets";
import {
  type TicketStatus,
  type TicketPriority,
} from "@/lib/db/schema/enums";
import {
  updateTicketStatusAction,
  sendTicketMessageAction,
} from "../_actions/tickets-action";
import {
  IconCheck,
  IconCopy,
  getInitials,
} from "@/components/admin/AdminShell";
import { useAdmin } from "@/components/admin/AdminContext";

interface TicketDetailDrawerProps {
  ticket: AdminTicketDetails;
  isOpen: boolean;
  onClose: () => void;
  onTicketUpdated: (updated: Partial<AdminTicketDetails>) => void;
}

export default function TicketDetailDrawer({
  ticket,
  isOpen,
  onClose,
  onTicketUpdated,
}: TicketDetailDrawerProps) {
  const { showToast, handleCopy, copiedField, usersList } = useAdmin();

  const [messages, setMessages] = useState<AdminTicketMessageDetails[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);

  // Status & Priority form state
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [priority, setPriority] = useState<TicketPriority>(ticket.priority);
  const [assignedTo, setAssignedTo] = useState<string>(ticket.assignedTo || "unassigned");
  const [resolutionNotes, setResolutionNotes] = useState<string>(ticket.resolutionNotes || "");
  const [showResolutionBox, setShowResolutionBox] = useState(ticket.status === "resolved" || ticket.status === "closed");

  // Message reply state
  const [replyMessage, setReplyMessage] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [isSending, startSendTransition] = useTransition();
  const [isUpdatingStatus, startStatusTransition] = useTransition();

  // Load message history on open
  useEffect(() => {
    if (!isOpen || !ticket.id) return;

    setStatus(ticket.status);
    setPriority(ticket.priority);
    setAssignedTo(ticket.assignedTo || "unassigned");
    setResolutionNotes(ticket.resolutionNotes || "");
    setShowResolutionBox(ticket.status === "resolved" || ticket.status === "closed");

    async function loadMessages() {
      setIsLoadingMessages(true);
      try {
        const res = await fetch(`/api/admin/tickets/${ticket.id}`);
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

    loadMessages();
  }, [isOpen, ticket.id, ticket.status, ticket.priority, ticket.assignedTo, ticket.resolutionNotes]);

  if (!isOpen) return null;

  // Handle ticket properties update (Status, Priority, Assignee)
  const handleSaveProperties = (newStatus?: TicketStatus) => {
    const targetStatus = newStatus || status;

    startStatusTransition(async () => {
      const res = await updateTicketStatusAction(ticket.id, {
        status: targetStatus,
        priority,
        assignedTo: assignedTo === "unassigned" ? null : assignedTo,
        resolutionNotes: targetStatus === "resolved" || targetStatus === "closed" ? resolutionNotes : undefined,
      });

      if (res.ok) {
        setStatus(targetStatus);
        const assignedUser = usersList.find((u) => u.id === assignedTo);
        onTicketUpdated({
          status: targetStatus,
          priority,
          assignedTo: assignedTo === "unassigned" ? null : assignedTo,
          assigneeName: assignedUser ? assignedUser.username : null,
          assigneeEmail: assignedUser ? assignedUser.email : null,
          resolutionNotes: targetStatus === "resolved" || targetStatus === "closed" ? resolutionNotes : undefined,
        });
        showToast("Ticket updated successfully.");
      } else {
        showToast(res.error.message || "Failed to update ticket", "error");
      }
    });
  };

  // Handle sending reply or internal note
  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyMessage.trim() || isSending) return;

    startSendTransition(async () => {
      const res = await sendTicketMessageAction(
        ticket.id,
        replyMessage,
        isInternalNote
      );

      if (res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            ...res.value,
            senderName: "Admin",
            senderEmail: "",
          },
        ]);
        setReplyMessage("");
        showToast(isInternalNote ? "Internal note posted." : "Reply sent to user.");
        onTicketUpdated({ messageCount: (ticket.messageCount || 0) + 1 });
      } else {
        showToast(res.error.message || "Failed to send message", "error");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/25 backdrop-blur-xs flex justify-end animate-in fade-in-20 duration-200">
      <div className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden border-l border-slate-200 animate-in slide-in-from-right duration-250">
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 bg-slate-50/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900">
                {ticket.ticketNumber}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(ticket.ticketNumber, "Ticket Code")}
                className="text-slate-400 hover:text-slate-600 transition p-1"
                title="Copy ticket code"
              >
                {copiedField === "Ticket Code" ? (
                  <IconCheck className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <IconCopy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase bg-slate-100 text-slate-700 border border-slate-200/60">
              {ticket.category.replace(/_/g, " ")}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            aria-label="Close"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Action / Control Toolbar */}
        <div className="px-6 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 flex-wrap">
            {/* Status Selector */}
            <div className="flex items-center gap-1.5">
              <label className="text-[11px] font-medium text-slate-500">Status:</label>
              <select
                value={status}
                onChange={(e) => {
                  const newStatus = e.target.value as TicketStatus;
                  setStatus(newStatus);
                  setShowResolutionBox(newStatus === "resolved" || newStatus === "closed");
                }}
                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold text-slate-800 outline-none cursor-pointer focus:bg-white"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>
            </div>

            {/* Priority Selector */}
            <div className="flex items-center gap-1.5">
              <label className="text-[11px] font-medium text-slate-500">Priority:</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold text-slate-800 outline-none cursor-pointer focus:bg-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            {/* Assigned To Selector */}
            <div className="flex items-center gap-1.5">
              <label className="text-[11px] font-medium text-slate-500">Assign:</label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-md text-xs font-semibold text-slate-800 outline-none cursor-pointer focus:bg-white max-w-[140px] truncate"
              >
                <option value="unassigned">Unassigned</option>
                {usersList
                  .filter((u) => u.role === "admin")
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.username} (Admin)
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSaveProperties()}
            disabled={isUpdatingStatus}
            className="px-3 py-1 bg-[#008069] text-white rounded-md text-xs font-semibold hover:bg-[#00725c] transition disabled:opacity-50 cursor-pointer shadow-xs"
          >
            {isUpdatingStatus ? "Saving..." : "Save Properties"}
          </button>
        </div>

        {/* Scrollable Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Requester Summary Card */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center font-bold text-xs text-slate-700 shadow-2xs">
                {getInitials(ticket.requesterName, ticket.requesterEmail)}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-xs text-slate-900">
                    {ticket.requesterName}
                  </span>
                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.2 bg-slate-200/60 rounded text-slate-600">
                    {ticket.requesterRole}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2 mt-0.5">
                  <span>{ticket.requesterEmail}</span>
                  {ticket.requesterPhone && (
                    <>
                      <span>•</span>
                      <span>{ticket.requesterPhone}</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <Link
              href={`/admin/users/${ticket.userId}`}
              className="text-xs font-medium text-blue-600 hover:text-blue-800 hover:underline inline-flex items-center gap-1"
            >
              <span>User Profile</span>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                <path fillRule="evenodd" d="M5.22 14.78a.75.75 0 0 0 1.06 0l7.22-7.22v5.69a.75.75 0 0 0 1.5 0v-7.5a.75.75 0 0 0-.75-.75h-7.5a.75.75 0 0 0 0 1.5h5.69l-7.22 7.22a.75.75 0 0 0 0 1.06Z" clipRule="evenodd" />
              </svg>
            </Link>
          </div>

          {/* Issue Subject & Full Description */}
          <div className="space-y-2">
            <h2 className="text-base font-bold text-slate-900 tracking-tight">
              {ticket.subject}
            </h2>
            <div className="p-4 rounded-xl bg-white border border-slate-200/80 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
              {ticket.description}
            </div>
            <div className="text-[11px] text-slate-400">
              Submitted on {new Date(ticket.createdAt).toLocaleString()}
            </div>
          </div>

          {/* Media Attachments */}
          {ticket.attachments && ticket.attachments.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Attached Screenshots / Images ({ticket.attachments.length})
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
                      className="group relative flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 bg-white hover:border-blue-300 hover:shadow-xs transition"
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
                        <span className="text-xs font-semibold text-slate-800 block truncate group-hover:text-blue-600">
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

          {/* Resolution Notes Box (Visible when resolved/closed or toggled) */}
          {showResolutionBox && (
            <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4 text-emerald-600">
                    <path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.857-9.809a.75.75 0 0 0-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 1 0-1.06 1.061l2.5 2.5a.75.75 0 0 0 1.137-.089l4-5.5Z" clipRule="evenodd" />
                  </svg>
                  Resolution Details & Notes
                </span>
                {ticket.resolvedAt && (
                  <span className="text-[10px] text-emerald-700 font-mono">
                    Resolved {new Date(ticket.resolvedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <textarea
                rows={2}
                placeholder="Document resolution steps or root cause..."
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                className="w-full p-2.5 bg-white border border-emerald-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          )}

          {/* Discussion & Messages Section */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Conversation Thread ({messages.length})
              </span>
              {isLoadingMessages && (
                <span className="text-[11px] text-slate-400">Loading history...</span>
              )}
            </div>

            <div className="space-y-3">
              {messages.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  No replies on this ticket yet. Post an update or internal note below.
                </div>
              ) : (
                messages.map((m) => {
                  const isInternal = m.isInternalNote;
                  const isAdminSender = m.senderRole === "admin";

                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border text-xs space-y-1.5 transition ${
                        isInternal
                          ? "bg-amber-50/80 border-amber-200/80 text-amber-900"
                          : isAdminSender
                          ? "bg-blue-50/50 border-blue-200/70 text-slate-900 ml-4"
                          : "bg-white border-slate-200 text-slate-900 mr-4"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[11px]">
                            {isInternal
                              ? (m.senderName ? `${m.senderName} (Admin Note)` : "Admin Internal Note")
                              : (m.senderName || (isAdminSender ? "Admin Support" : "Customer"))}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                              isInternal
                                ? "bg-amber-200/80 text-amber-900 border border-amber-300"
                                : isAdminSender
                                ? "bg-blue-100 text-blue-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {isInternal ? "Admin Only" : m.senderRole}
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

                      <p className="whitespace-pre-wrap leading-relaxed">
                        {m.message}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Message Reply Form Box */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/90 shrink-0 space-y-3">
          {/* Tab selector: Public Reply vs Internal Note (Admin Only) */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsInternalNote(false)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                !isInternalNote
                  ? "bg-blue-600 text-white shadow-2xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-100"
              }`}
            >
              Public Reply
            </button>
            <button
              type="button"
              onClick={() => setIsInternalNote(true)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer flex items-center gap-1.5 ${
                isInternalNote
                  ? "bg-amber-600 text-white shadow-2xs"
                  : "bg-white text-amber-700 border border-amber-200/80 hover:bg-amber-50"
              }`}
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                <path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z" clipRule="evenodd" />
              </svg>
              Internal Note (Admin Only)
            </button>
            <span className="text-[11px] text-slate-500 italic ml-auto font-medium">
              {isInternalNote ? "🔒 Admin Only (Agents & users cannot see or update this)" : "Visible to the user"}
            </span>
          </div>

          <form onSubmit={handleSendMessage} className="space-y-2">
            <textarea
              rows={3}
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              placeholder={
                isInternalNote
                  ? "Add a private internal note for administrators only (agents and users cannot see or update this)..."
                  : "Write a clear, helpful response to the user..."
              }
              className={`w-full p-3 rounded-xl border text-xs outline-none transition resize-none ${
                isInternalNote
                  ? "bg-amber-50/50 border-amber-300 focus:bg-white focus:ring-1 focus:ring-amber-500"
                  : "bg-white border-slate-200 focus:ring-1 focus:ring-blue-500"
              }`}
            />

            <div className="flex items-center justify-between">
              {/* Quick status transition button */}
              {status === "open" ? (
                <button
                  type="button"
                  onClick={() => handleSaveProperties("in_progress")}
                  className="text-[11px] text-amber-700 hover:text-amber-900 font-medium cursor-pointer"
                >
                  ⚡ Mark as In Progress
                </button>
              ) : status === "in_progress" ? (
                <button
                  type="button"
                  onClick={() => handleSaveProperties("resolved")}
                  className="text-[11px] text-emerald-700 hover:text-emerald-900 font-medium cursor-pointer"
                >
                  ✓ Mark as Resolved
                </button>
              ) : (
                <div />
              )}

              <button
                type="submit"
                disabled={!replyMessage.trim() || isSending}
                className={`px-4 py-1.5 rounded-lg text-xs font-semibold text-white shadow-xs transition disabled:opacity-50 cursor-pointer ${
                  isInternalNote
                    ? "bg-amber-600 hover:bg-amber-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {isSending
                  ? "Posting..."
                  : isInternalNote
                  ? "Post Internal Note"
                  : "Send Public Reply"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
