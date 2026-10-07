"use client";

import React, { useState, useTransition } from "react";
import {
  type TicketCategory,
  type TicketPriority,
} from "@/lib/db/schema/enums";
import { type Ticket } from "@/lib/db/schema/tickets";
import { createTicketUserAction } from "../_actions/ticket-actions";

interface CreateTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTicketCreated: (newTicket: Ticket) => void;
}

export default function CreateTicketModal({
  isOpen,
  onClose,
  onTicketCreated,
}: CreateTicketModalProps) {
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<TicketCategory>("technical");
  const [priority, setPriority] = useState<TicketPriority>("medium");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const [isPending, startTransition] = useTransition();

  if (!isOpen) return null;

  const handleRemoveAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!subject.trim() || subject.trim().length < 3) {
      setErrorMessage("Subject must be at least 3 characters.");
      return;
    }

    if (!description.trim() || description.trim().length < 5) {
      setErrorMessage("Please provide a detailed description (at least 5 characters).");
      return;
    }

    startTransition(async () => {
      const res = await createTicketUserAction({
        subject: subject.trim(),
        description: description.trim(),
        category,
        priority,
        attachments,
      });

      if (res.ok) {
        onTicketCreated(res.value);
        // Reset form
        setSubject("");
        setDescription("");
        setCategory("technical");
        setPriority("medium");
        setAttachments([]);
        onClose();
      } else {
        setErrorMessage(res.error.message || "Failed to generate support ticket.");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-20 duration-200">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50/80 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                <path d="M13 5v2" />
                <path d="M13 17v2" />
                <path d="M13 11v2" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Generate Support Ticket
              </h3>
              <p className="text-[11px] text-slate-500">
                Describe your issue and our support team will resolve it promptly.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-red-500 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Category & Priority Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Issue Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="technical">Technical / Bug</option>
                <option value="whatsapp_api">WhatsApp Cloud API</option>
                <option value="campaign">Campaign Dispatch</option>
                <option value="billing">Billing & Subscription</option>
                <option value="account">Account & Credentials</option>
                <option value="feature_request">Feature Request</option>
                <option value="general">General Inquiry</option>
                <option value="other">Other Issue</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Urgency / Priority *
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500 cursor-pointer"
              >
                <option value="low">Low (General question)</option>
                <option value="medium">Medium (Standard priority)</option>
                <option value="high">High (Impacting campaign/leads)</option>
                <option value="urgent">Urgent (Production outage)</option>
              </select>
            </div>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Subject / Summary *
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., WhatsApp template approval failed with error code 100"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Detailed Description *
            </label>
            <textarea
              required
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide complete details: What happened? When did it start? Error messages observed, phone numbers or campaign names involved..."
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500 resize-none leading-relaxed"
            />
          </div>

          {/* Attachments Section (Upload Images, max 2) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Attachments (Upload Images, max 2)
              </label>
              <span className="text-[11px] text-slate-400">
                {attachments.length}/2 uploaded
              </span>
            </div>

            {/* Selected Images Grid */}
            {attachments.length > 0 && (
              <div className="grid grid-cols-2 gap-3 mb-2.5">
                {attachments.map((url, idx) => {
                  const filename = url.split("/").pop() || `Image ${idx + 1}`;
                  return (
                    <div
                      key={idx}
                      className="relative flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 border border-slate-200"
                    >
                      <div className="relative h-12 w-12 rounded-lg bg-slate-100 overflow-hidden shrink-0 border border-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={url}
                          alt={filename}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="truncate flex-1">
                        <span className="text-xs font-semibold text-slate-800 block truncate" title={filename}>
                          {filename}
                        </span>
                        <span className="text-[10px] text-emerald-600 font-medium block">
                          Attached image {idx + 1}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveAttachment(idx)}
                        className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition cursor-pointer shrink-0"
                        title="Remove image"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                          <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                        </svg>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <input
              type="file"
              ref={fileInputRef}
              onChange={async (e) => {
                const files = e.target.files;
                if (!files || files.length === 0) return;
                if (attachments.length >= 2) {
                  setErrorMessage("Maximum 2 images allowed.");
                  return;
                }
                setIsUploading(true);
                setErrorMessage(null);
                try {
                  const remaining = 2 - attachments.length;
                  const toUpload = Array.from(files).slice(0, remaining);
                  for (const file of toUpload) {
                    if (!file.type.startsWith("image/")) {
                      setErrorMessage("Only image files are supported as attachments.");
                      continue;
                    }
                    const formData = new FormData();
                    formData.append("file", file);
                    const res = await fetch("/api/medias/upload", {
                      method: "POST",
                      body: formData,
                    });
                    const json = await res.json();
                    if (json.success && json.data?.url) {
                      setAttachments((prev) => [...prev, json.data.url].slice(0, 2));
                    } else {
                      setErrorMessage(json.error || "Failed to upload image.");
                    }
                  }
                } catch {
                  setErrorMessage("Error uploading image.");
                } finally {
                  setIsUploading(false);
                  if (fileInputRef.current) fileInputRef.current.value = "";
                }
              }}
              accept="image/*"
              multiple
              className="hidden"
            />

            {/* Upload Button or Max Limit Notice */}
            {attachments.length < 2 ? (
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/50 text-xs font-semibold text-slate-600 hover:text-emerald-700 transition cursor-pointer disabled:opacity-50"
              >
                {isUploading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                    <span>Uploading image...</span>
                  </>
                ) : (
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-emerald-600">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="17 8 12 3 7 8" />
                      <line x1="12" y1="3" x2="12" y2="15" />
                    </svg>
                    <span>
                      {attachments.length === 0
                        ? "+ Upload Images (Max 2)"
                        : "+ Upload 1 More Image"}
                    </span>
                  </>
                )}
              </button>
            ) : (
              <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-center text-xs font-semibold text-emerald-700">
                ✓ Maximum 2 images uploaded
              </div>
            )}
          </div>

          {/* Footer Buttons */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isPending}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer inline-flex items-center gap-2"
            >
              {isPending ? (
                <>
                  <svg className="animate-spin h-3.5 w-3.5 text-white" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <span>Generating Ticket...</span>
                </>
              ) : (
                <span>Submit Ticket</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
