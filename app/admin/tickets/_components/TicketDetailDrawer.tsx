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
  CopyIconButton,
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
  const { showToast, handleCopy, copiedField, usersList, user: currentAdmin } = useAdmin();

  const [messages, setMessages] = useState<AdminTicketMessageDetails[]>([]);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);

  // Status & Priority form state initialized from ticket
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [priority, setPriority] = useState<TicketPriority>(ticket.priority);
  const [assignedTo, setAssignedTo] = useState<string>(ticket.assignedTo || "unassigned");
  const [resolutionNotes, setResolutionNotes] = useState<string>(ticket.resolutionNotes || "");
  const [showResolutionBox, setShowResolutionBox] = useState(
    ticket.status === "resolved" || ticket.status === "closed"
  );

  // Message reply state
  const [replyMessage, setReplyMessage] = useState("");
  const [isInternalNote, setIsInternalNote] = useState(false);
  const [isSending, startSendTransition] = useTransition();
  const [isUpdatingStatus, startStatusTransition] = useTransition();

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Load message history asynchronously on open
  useEffect(() => {
    if (!isOpen || !ticket.id) return;

    let isMounted = true;

    fetch(`/api/admin/tickets/${ticket.id}`)
      .then((res) => res.json())
      .then((json) => {
        if (isMounted && json.success && json.data?.messages) {
          setMessages(json.data.messages);
        }
      })
      .catch((err) => {
        console.error("Failed to load ticket messages:", err);
      })
      .finally(() => {
        if (isMounted) setIsLoadingMessages(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, ticket.id]);

  if (!isOpen) return null;

  // Handle ticket properties update (Status, Priority, Assignee)
  const handleSaveProperties = (newStatus?: TicketStatus) => {
    const targetStatus = newStatus || status;

    startStatusTransition(async () => {
      const res = await updateTicketStatusAction(ticket.id, {
        status: targetStatus,
        priority,
        assignedTo: assignedTo === "unassigned" ? null : assignedTo,
        resolutionNotes:
          targetStatus === "resolved" || targetStatus === "closed"
            ? resolutionNotes
            : undefined,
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
          resolutionNotes:
            targetStatus === "resolved" || targetStatus === "closed"
              ? resolutionNotes
              : undefined,
        });
        showToast("Ticket updated successfully.");
      } else {
        showToast(res.error.message || "Failed to update ticket", "error");
      }
    });
  };

  // Canned Response Templates
  const applyCannedResponse = (type: "more_info" | "investigating" | "resolved") => {
    if (type === "more_info") {
      setIsInternalNote(false);
      setReplyMessage(
        `Hello ${ticket.requesterName},\n\nThank you for reaching out. To help us investigate this issue further, could you please provide:\n1. The approximate date and time this occurred\n2. Any specific error message or screenshot displayed\n3. The affected WhatsApp phone number or campaign ID\n\nOnce we have these details, we will proceed immediately.`
      );
    } else if (type === "investigating") {
      setIsInternalNote(false);
      setReplyMessage(
        `Hello ${ticket.requesterName},\n\nWe have reviewed your inquiry and our technical operations team is currently investigating the issue with WhatsApp Cloud API connectivity. We will update you as soon as we have a resolution.`
      );
    } else if (type === "resolved") {
      setIsInternalNote(false);
      setReplyMessage(
        `Hello ${ticket.requesterName},\n\nWe have resolved the reported issue. Please test your account and verify that everything is working as expected. If you experience any further issues, please reply directly to this ticket.`
      );
      setStatus("resolved");
      setShowResolutionBox(true);
    }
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
            senderName: currentAdmin.username || "Admin Support",
            senderEmail: currentAdmin.email || "",
          },
        ]);
        setReplyMessage("");
        showToast(isInternalNote ? "Internal note recorded." : "Response sent to customer.");
        onTicketUpdated({ messageCount: (ticket.messageCount || 0) + 1 });
      } else {
        showToast(res.error.message || "Failed to post message", "error");
      }
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-slate-900/30 backdrop-blur-xs flex justify-end animate-in fade-in-20 duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white h-full shadow-2xl flex flex-col overflow-hidden border-l border-slate-200 animate-in slide-in-from-right duration-250"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-slate-200/80 bg-slate-50/70 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-slate-900 tracking-tight">
                {ticket.ticketNumber}
              </span>
              <CopyIconButton
                text={ticket.ticketNumber}
                label="Ticket Code"
                copiedField={copiedField}
                onCopy={handleCopy}
              />
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase bg-slate-100 text-slate-700 border border-slate-200/80">
              {ticket.category.replace(/_/g, " ")}
            </span>
            {ticket.tag && (
              <span className="px-2 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase bg-emerald-50 text-emerald-800 border border-emerald-200">
                {ticket.tag}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            aria-label="Close drawer"
            title="Close (Esc)"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-5 h-5"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Action & Properties Control Toolbar */}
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

            {/* Assignee Selector */}
            <div className="flex items-center gap-1.5">
              <label className="text-[11px] font-medium text-slate-500">Assignee:</label>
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
                      {u.username} (Staff)
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSaveProperties()}
            disabled={isUpdatingStatus}
            className="px-3 py-1 bg-[#008069] hover:bg-[#00725c] text-white rounded-md text-xs font-semibold transition disabled:opacity-50 cursor-pointer shadow-xs"
          >
            {isUpdatingStatus ? "Saving..." : "Save Properties"}
          </button>
        </div>

        {/* Scrollable Main Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Customer / Requester Dossier */}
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
                  <span className="text-[10px] uppercase font-mono px-1.5 py-0.2 bg-slate-200/70 rounded text-slate-600 font-semibold">
                    {ticket.requesterRole}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 font-mono flex items-center gap-2 mt-0.5">
                  <span className="flex items-center gap-1">
                    {ticket.requesterEmail}
                    <CopyIconButton
                      text={ticket.requesterEmail}
                      label="Customer Email"
                      copiedField={copiedField}
                      onCopy={handleCopy}
                    />
                  </span>
                  {ticket.requesterPhone && (
                    <>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        {ticket.requesterPhone}
                        <CopyIconButton
                          text={ticket.requesterPhone}
                          label="Customer Phone"
                          copiedField={copiedField}
                          onCopy={handleCopy}
                        />
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <Link
              href={`/admin/users/${ticket.userId}`}
              className="text-xs font-semibold text-[#008069] hover:text-[#00725c] hover:underline inline-flex items-center gap-1 shrink-0"
            >
              <span>User Profile</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5"
              >
                <path
                  fillRule="evenodd"
                  d="M5.22 14.78a.75.75 0 0 0 1.06 0l7.22-7.22v5.69a.75.75 0 0 0 1.5 0v-7.5a.75.75 0 0 0-.75-.75h-7.5a.75.75 0 0 0 0 1.5h5.69l-7.22 7.22a.75.75 0 0 0 0 1.06Z"
                  clipRule="evenodd"
                />
              </svg>
            </Link>
          </div>

          {/* Issue Subject & Full Description */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                {ticket.subject}
              </h2>
              <span className="text-[11px] text-slate-400 font-mono">
                {new Date(ticket.createdAt).toLocaleString(undefined, {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <div className="p-4 rounded-xl bg-white border border-slate-200/80 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap">
              {ticket.description}
            </div>
          </div>

          {/* Attachments Section */}
          {ticket.attachments && ticket.attachments.length > 0 && (
            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Media Attachments ({ticket.attachments.length})
              </span>
              <div className="grid grid-cols-2 gap-3">
                {ticket.attachments.map((url, idx) => {
                  const filename = url.split("/").pop() || `Attachment ${idx + 1}`;
                  return (
                    <a
                      key={idx}
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                      className="group relative flex items-center gap-2.5 p-2 rounded-xl border border-slate-200 bg-white hover:border-[#008069] transition shadow-2xs"
                      title="Open full size image in new tab"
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
                        <span className="text-xs font-semibold text-slate-800 block truncate group-hover:text-[#008069]">
                          {filename}
                        </span>
                        <span className="text-[10px] text-slate-400 font-mono block">
                          View Attachment ↗
                        </span>
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          {/* Resolution Details Box (When resolved/closed or toggled) */}
          {showResolutionBox && (
            <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200/80 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-900 flex items-center gap-1.5">
                  <IconCheck className="w-3.5 h-3.5 text-blue-600" />
                  <span>Resolution Details & Notes</span>
                </span>
                {ticket.resolvedAt && (
                  <span className="text-[10px] text-blue-700 font-mono">
                    Resolved {new Date(ticket.resolvedAt).toLocaleDateString()}
                  </span>
                )}
              </div>
              <textarea
                rows={2}
                placeholder="Document resolution steps, root cause, or verification results..."
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                className="w-full p-2.5 bg-white border border-blue-200 rounded-lg text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-blue-500"
              />
            </div>
          )}

          {/* Discussion & Messages History Thread */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Conversation Thread ({messages.length})
              </span>
              {isLoadingMessages && (
                <span className="text-[11px] text-slate-400">Loading replies...</span>
              )}
            </div>

            <div className="space-y-3">
              {messages.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  No replies on this ticket yet. Send a customer response or add an internal staff note below.
                </div>
              ) : (
                messages.map((m) => {
                  const isInternal = m.isInternalNote;
                  const isAdminSender = m.senderRole === "admin";

                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border text-xs space-y-2 transition ${
                        isInternal
                          ? "bg-amber-50/90 border-amber-200 text-amber-950"
                          : isAdminSender
                          ? "bg-emerald-50/50 border-emerald-200/80 text-slate-900 ml-4"
                          : "bg-white border-slate-200 text-slate-900 mr-4 shadow-2xs"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-slate-900">
                            {isInternal
                              ? m.senderName || "Staff Member"
                              : isAdminSender
                              ? `${m.senderName || "Support Team"} (Staff)`
                              : ticket.requesterName}
                          </span>
                          <span
                            className={`px-1.5 py-0.2 rounded text-[9px] font-bold uppercase tracking-wider ${
                              isInternal
                                ? "bg-amber-200 text-amber-900 border border-amber-300"
                                : isAdminSender
                                ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                                : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            {isInternal ? "Internal Note" : isAdminSender ? "Admin" : "Customer"}
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(m.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          •{" "}
                          {new Date(m.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>

                      <p className="whitespace-pre-wrap leading-relaxed text-xs">
                        {m.message}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* Message Reply & Action Composer Box */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/90 shrink-0 space-y-3">
          {/* Canned Response Shortcuts */}
          <div className="flex items-center gap-1.5 overflow-x-auto text-[11px] pb-1">
            <span className="text-slate-400 font-medium shrink-0">Quick responses:</span>
            <button
              type="button"
              onClick={() => applyCannedResponse("more_info")}
              className="px-2 py-0.5 rounded bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium shrink-0 cursor-pointer"
            >
              Request Info
            </button>
            <button
              type="button"
              onClick={() => applyCannedResponse("investigating")}
              className="px-2 py-0.5 rounded bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium shrink-0 cursor-pointer"
            >
              Under Investigation
            </button>
            <button
              type="button"
              onClick={() => applyCannedResponse("resolved")}
              className="px-2 py-0.5 rounded bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium shrink-0 cursor-pointer"
            >
              Issue Resolved
            </button>
          </div>

          {/* Toggle: Public Customer Response vs Internal Note */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 p-0.5 rounded-lg bg-slate-200/70">
              <button
                type="button"
                onClick={() => setIsInternalNote(false)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                  !isInternalNote
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Customer Reply
              </button>
              <button
                type="button"
                onClick={() => setIsInternalNote(true)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer flex items-center gap-1 ${
                  isInternalNote
                    ? "bg-amber-600 text-white shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <span>🔒</span>
                <span>Internal Note</span>
              </button>
            </div>

            <span className="text-[11px] text-slate-400 italic">
              {isInternalNote
                ? "Private to administrators (hidden from customer)"
                : "Publicly visible to customer"}
            </span>
          </div>

          <form onSubmit={handleSendMessage} className="space-y-2">
            <textarea
              rows={3}
              value={replyMessage}
              onChange={(e) => setReplyMessage(e.target.value)}
              placeholder={
                isInternalNote
                  ? "Add a private internal note for administrative staff only..."
                  : "Type a professional customer reply..."
              }
              className={`w-full p-3 rounded-xl border text-xs outline-none transition resize-none ${
                isInternalNote
                  ? "bg-amber-50/50 border-amber-300 focus:bg-white focus:ring-1 focus:ring-amber-500"
                  : "bg-white border-slate-200 focus:ring-1 focus:ring-[#008069]"
              }`}
            />

            <div className="flex items-center justify-between">
              {/* Quick Status Transitions */}
              {status === "open" ? (
                <button
                  type="button"
                  onClick={() => handleSaveProperties("in_progress")}
                  className="text-xs text-amber-700 hover:text-amber-900 font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <span>⚡ Move to In Progress</span>
                </button>
              ) : status === "in_progress" ? (
                <button
                  type="button"
                  onClick={() => handleSaveProperties("resolved")}
                  className="text-xs text-blue-700 hover:text-blue-900 font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <span>✓ Mark as Resolved</span>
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
                    : "bg-[#008069] hover:bg-[#00725c]"
                }`}
              >
                {isSending
                  ? "Posting..."
                  : isInternalNote
                  ? "Post Internal Note"
                  : "Send Customer Reply"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
