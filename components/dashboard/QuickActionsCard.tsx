"use client";

import React from "react";
import Link from "next/link";

interface QuickActionItem {
  id: string;
  title: string;
  description: string;
  href: string;
  iconBg: string;
  iconColor: string;
  icon: React.ReactNode;
}

const QUICK_ACTIONS: QuickActionItem[] = [
  {
    id: "broadcast",
    title: "New Broadcast Campaign",
    description: "Launch or schedule WhatsApp messages",
    href: "/campaigns/new",
    iconBg: "bg-emerald-50",
    iconColor: "text-emerald-600",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <line x1="22" y1="2" x2="11" y2="13" />
        <polygon points="22 2 15 22 11 13 2 9 22 2" />
      </svg>
    ),
  },
  {
    id: "contacts",
    title: "Audience Contacts",
    description: "Manage contacts & import Excel sheets",
    href: "/contacts",
    iconBg: "bg-blue-50",
    iconColor: "text-blue-600",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    id: "templates",
    title: "Message Templates",
    description: "Manage & sync Meta approved templates",
    href: "/templates",
    iconBg: "bg-purple-50",
    iconColor: "text-purple-600",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <line x1="10" y1="9" x2="8" y2="9" />
      </svg>
    ),
  },
  {
    id: "flows",
    title: "Automated Flows",
    description: "Build visual chatbot conversation trees",
    href: "/flows",
    iconBg: "bg-amber-50",
    iconColor: "text-amber-600",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <rect width="8" height="6" x="2" y="3" rx="1" />
        <rect width="8" height="6" x="14" y="3" rx="1" />
        <rect width="8" height="6" x="8" y="15" rx="1" />
        <path d="M6 9v3a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V9" />
        <path d="M12 13v2" />
      </svg>
    ),
  },
  {
    id: "live-chat",
    title: "Live Customer Chat",
    description: "Real-time 1-on-1 WhatsApp Inbox",
    href: "/live-chats",
    iconBg: "bg-teal-50",
    iconColor: "text-teal-600",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    id: "api",
    title: "Developer API & Keys",
    description: "Webhooks, auth tokens, and API docs",
    href: "/whatsapp/profile",
    iconBg: "bg-rose-50",
    iconColor: "text-rose-600",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-3.5 h-3.5"
      >
        <path d="M7 7h10v10" />
        <path d="M7 17 17 7" />
      </svg>
    ),
  },
];

export default function QuickActionsCard() {
  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] space-y-3">
      {/* Header */}
      <div className="flex items-center gap-2">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 text-slate-700"
        >
          <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z" />
        </svg>
        <div>
          <h3 className="text-sm font-bold text-slate-900 leading-none">
            Quick Actions
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Fast shortcuts to management workflows
          </p>
        </div>
      </div>

      {/* 6 Actions List */}
      <div className="space-y-2 pt-1">
        {QUICK_ACTIONS.map((action) => (
          <Link
            key={action.id}
            href={action.href}
            className="p-2.5 rounded-xl border border-slate-200/70 bg-white hover:bg-slate-50/80 transition-colors flex items-center justify-between group cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div
                className={`h-8 w-8 rounded-lg ${action.iconBg} ${action.iconColor} flex items-center justify-center shrink-0`}
              >
                {action.icon}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 group-hover:text-slate-900 leading-tight">
                  {action.title}
                </div>
                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                  {action.description}
                </div>
              </div>
            </div>

            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-500 transition-transform group-hover:translate-x-0.5 shrink-0 ml-2"
            >
              <path
                fillRule="evenodd"
                d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                clipRule="evenodd"
              />
            </svg>
          </Link>
        ))}
      </div>
    </div>
  );
}
