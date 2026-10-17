"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { type Contact } from "@/lib/db/schema";

export interface ContactDetailsDrawerProps {
  contact: Contact | null;
  isOpen: boolean;
  onClose: () => void;
  onEdit: (contact: Contact) => void;
  onDelete: (contact: Contact) => void;
}

export default function ContactDetailsDrawer({
  contact,
  isOpen,
  onClose,
  onEdit,
  onDelete,
}: ContactDetailsDrawerProps) {
  const [copied, setCopied] = useState(false);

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

  if (!isOpen || !contact) return null;

  const handleCopyPhone = () => {
    if (contact.phoneNumber) {
      navigator.clipboard.writeText(contact.phoneNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const getInitials = (name?: string | null, phone?: string) => {
    if (name && name.trim()) {
      const parts = name.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return name.slice(0, 2).toUpperCase();
    }
    return phone ? phone.replace(/[^0-9]/g, "").slice(-2) : "C";
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/30 backdrop-blur-2xs transition-opacity animate-in fade-in duration-150"
        onClick={onClose}
      />

      {/* Slide-over Drawer Panel */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-md bg-white shadow-xl border-l border-slate-200 flex flex-col animate-in slide-in-from-right duration-200">
          {/* Header */}
          <div className="p-5 border-b border-slate-100 flex items-start justify-between bg-slate-50/50">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-800 font-semibold flex items-center justify-center text-sm border border-emerald-200/80">
                {getInitials(contact.name, contact.phoneNumber)}
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 leading-tight">
                  {contact.name || "Unnamed Contact"}
                </h2>
                <div className="mt-1 flex items-center gap-2">
                  {contact.category ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                      {contact.category}
                    </span>
                  ) : (
                    <span className="text-[11px] text-slate-400">Audience Contact</span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Close drawer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4"
              >
                <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
              </svg>
            </button>
          </div>

          {/* Quick Actions Bar */}
          <div className="p-3.5 bg-white border-b border-slate-100 flex items-center gap-2">
            <Link
              href={`/live-chats?phone=${encodeURIComponent(contact.phoneNumber)}`}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white text-xs font-medium shadow-xs transition-colors"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="w-3.5 h-3.5"
              >
                <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
              </svg>
              <span>Chat on WhatsApp</span>
            </Link>

            <button
              type="button"
              onClick={() => onEdit(contact)}
              className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-emerald-50/50 hover:border-emerald-300 hover:text-emerald-900 text-slate-700 text-xs font-medium transition-colors cursor-pointer"
            >
              Edit
            </button>

            <button
              type="button"
              onClick={() => onDelete(contact)}
              className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium transition-colors cursor-pointer"
            >
              Delete
            </button>
          </div>

          {/* Drawer Body Details */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
            {/* Phone Number */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Contact Phone
              </h3>

              <div className="rounded-lg bg-slate-50 p-3 border border-slate-100 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-slate-400 block">WhatsApp Number</span>
                  <span className="font-mono font-medium text-slate-900 text-xs">
                    {contact.phoneNumber}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyPhone}
                  title="Copy phone number"
                  className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-emerald-50/50 hover:border-emerald-300 text-slate-700 text-[11px] font-medium transition-colors cursor-pointer flex items-center gap-1"
                >
                  {copied ? (
                    <span className="text-emerald-700 font-semibold">Copied!</span>
                  ) : (
                    <>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="w-3 h-3 text-slate-400"
                      >
                        <path d="M7 3.5A1.5 1.5 0 018.5 2h3.879a1.5 1.5 0 011.06.44l3.122 3.12a1.5 1.5 0 01.439 1.061V14.5A1.5 1.5 0 0115.5 16h-7A1.5 1.5 0 017 14.5v-11z" />
                        <path d="M4.5 6A1.5 1.5 0 003 7.5v9A1.5 1.5 0 004.5 18h7a1.5 1.5 0 001.5-1.5v-1h-1v1a.5.5 0 01-.5.5h-7a.5.5 0 01-.5-.5v-9a.5.5 0 01.5-.5h1v-1h-1z" />
                      </svg>
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Profile & Segmentation */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Profile & Segmentation
              </h3>

              <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-100 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Category Tag:</span>
                  <span className="font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200/70 text-[11px]">
                    {contact.category || "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Company:</span>
                  <span className="font-medium text-slate-800">
                    {contact.company || "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Location:</span>
                  <span className="font-medium text-slate-800">
                    {contact.location || "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Demographics:</span>
                  <span className="font-medium text-slate-800 capitalize">
                    {contact.age ? `${contact.age} yrs` : ""}
                    {contact.age && contact.gender ? " • " : ""}
                    {contact.gender || (contact.age ? "" : "—")}
                  </span>
                </div>
              </div>
            </div>

            {/* Timeline */}
            <div className="space-y-2">
              <h3 className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Audience Activity
              </h3>

              <div className="rounded-lg bg-slate-50 p-3.5 border border-slate-100 space-y-2 text-slate-600">
                <div className="flex justify-between items-center">
                  <span>Customer Since:</span>
                  <span className="font-medium text-slate-800">
                    {contact.createdAt
                      ? new Date(contact.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })
                      : "—"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
