"use client";

import React, { useState } from "react";
import Link from "next/link";
import { type SessionUser } from "@/lib/auth";
import { type Agent } from "@/lib/db/schema/agents";

interface AgentClientProps {
  user: SessionUser;
  agent: Agent;
  tenant: {
    id: string;
    username: string;
    email: string;
    phoneNumber: string | null;
    isWhatsAppConnected: boolean;
    wabaId: string | null;
    phoneNumberId: string | null;
  } | null;
  metrics: {
    openChatsCount: number;
    totalContactsCount: number;
    totalCampaignsCount: number;
  };
}

interface ModuleConfig {
  id: string;
  name: string;
  href: string;
  desc: string;
  color: string;
  bgLight: string;
  borderLight: string;
  iconBg: string;
  icon: React.ReactNode;
}

const MODULES: ModuleConfig[] = [
  {
    id: "live_chats",
    name: "Live Chats",
    href: "/agent/chats",
    desc: "Respond to incoming customer inquiries and handle active WhatsApp conversations.",
    color: "text-emerald-600",
    bgLight: "bg-emerald-50/50 hover:bg-emerald-50",
    borderLight: "border-emerald-200/80",
    iconBg: "bg-emerald-500",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5 text-white"
      >
        <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      </svg>
    ),
  },
  {
    id: "contacts",
    name: "Contacts Directory",
    href: "/agent/contacts",
    desc: "Search, view, and organize customer contact lists and saved WhatsApp phonebooks.",
    color: "text-sky-600",
    bgLight: "bg-sky-50/50 hover:bg-sky-50",
    borderLight: "border-sky-200/80",
    iconBg: "bg-sky-500",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5 text-white"
      >
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    id: "campaigns",
    name: "Campaigns",
    href: "/agent/campaigns",
    desc: "Monitor outbound message broadcasts, scheduling, and live delivery statistics.",
    color: "text-indigo-600",
    bgLight: "bg-indigo-50/50 hover:bg-indigo-50",
    borderLight: "border-indigo-200/80",
    iconBg: "bg-indigo-500",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5 text-white"
      >
        <path d="m3 11 18-5v12L3 14v-3z" />
        <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
      </svg>
    ),
  },
  {
    id: "templates",
    name: "Message Templates",
    href: "/agent/templates",
    desc: "Browse approved Meta WhatsApp templates with custom variable placeholders.",
    color: "text-amber-600",
    bgLight: "bg-amber-50/50 hover:bg-amber-50",
    borderLight: "border-amber-200/80",
    iconBg: "bg-amber-500",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5 text-white"
      >
        <rect width="18" height="18" x="3" y="3" rx="2" />
        <path d="M3 9h18" />
        <path d="M9 21V9" />
      </svg>
    ),
  },
  {
    id: "medias",
    name: "Media Library",
    href: "/agent/media",
    desc: "Access business documents, marketing graphics, audio messages, and catalog assets.",
    color: "text-rose-600",
    bgLight: "bg-rose-50/50 hover:bg-rose-50",
    borderLight: "border-rose-200/80",
    iconBg: "bg-rose-500",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5 text-white"
      >
        <rect width="18" height="18" x="3" y="3" rx="2" />
        <circle cx="8.5" cy="8.5" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </svg>
    ),
  },
  {
    id: "flows",
    name: "Automation Flows",
    href: "/agent/flows",
    desc: "Inspect automated chatbot dialogs, trigger conditions, and interactive customer journeys.",
    color: "text-teal-600",
    bgLight: "bg-teal-50/50 hover:bg-teal-50",
    borderLight: "border-teal-200/80",
    iconBg: "bg-teal-500",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="w-5 h-5 text-white"
      >
        <rect width="8" height="8" x="3" y="3" rx="2" />
        <path d="M7 11v4a2 2 0 0 0 2 2h4" />
        <rect width="8" height="8" x="13" y="13" rx="2" />
      </svg>
    ),
  },
];

export default function AgentClient({
  agent,
  tenant,
  metrics,
}: AgentClientProps) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  const showToast = (text: string) => {
    setToastMessage(text);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    showToast(`Copied ${label} to clipboard!`);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-800 text-xs font-semibold animate-in slide-in-from-bottom-3 duration-200">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Content Area */}
      <div className="max-w-7xl w-full mx-auto space-y-6">
        {/* Welcome Banner */}
        <div className="relative rounded-3xl bg-gradient-to-r from-emerald-800 via-teal-900 to-slate-900 p-6 sm:p-8 text-white overflow-hidden shadow-xl shadow-emerald-950/10">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 backdrop-blur-md">
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                  Agent Session Active
                </span>
                <span className="text-xs text-slate-300">
                  Tenant: {tenant?.username || tenant?.email}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Welcome, {agent.name}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
                You are logged into your dedicated agent workspace. Access customer
                support channels, audience phonebooks, and communication tools assigned
                by your administrator.
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 shrink-0">
              {permissions.includes("live_chats") && (
                <Link
                  href="/agent/chats"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold shadow-lg shadow-emerald-500/25 transition-all transform active:scale-95"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 2c-4.418 0-8 3.134-8 7 0 1.76.743 3.37 1.97 4.6-.097 1.016-.417 2.13-1.137 3.125a.75.75 0 00.772 1.18c2.083-.414 3.708-1.398 4.706-2.128.536.143 1.104.223 1.689.223 4.418 0 8-3.134 8-7s-3.582-7-8-7z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Open Live Chats</span>
                </Link>
              )}

              {permissions.includes("contacts") && (
                <Link
                  href="/agent/contacts"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold border border-white/20 backdrop-blur-md transition-all"
                >
                  <span>Search Contacts</span>
                </Link>
              )}
            </div>
          </div>

          {/* Decorative Background Blob */}
          <div className="absolute -right-16 -bottom-16 w-80 h-80 bg-emerald-400/10 rounded-full blur-3xl pointer-events-none" />
        </div>

        {/* KPI Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Card 1: Account Status */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Account Status
            </p>
            <div className="mt-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Active Agent
              </span>
              <span className="text-xs text-slate-400">Verified</span>
            </div>
          </div>

          {/* Card 2: Permitted Modules */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Assigned Modules
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-2xl font-bold text-slate-900">
                {permissions.length}{" "}
                <span className="text-xs font-normal text-slate-500">/ 6 modules</span>
              </span>
              <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                Granted
              </span>
            </div>
          </div>

          {/* Card 3: Contextual Chats */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Live Conversations
            </p>
            <div className="mt-2 flex items-baseline justify-between">
              {permissions.includes("live_chats") ? (
                <>
                  <span className="text-2xl font-bold text-slate-900">
                    {metrics.openChatsCount}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                    In Inbox
                  </span>
                </>
              ) : (
                <>
                  <span className="text-sm font-semibold text-slate-400">
                    Not Assigned
                  </span>
                  <span className="text-xs text-slate-400">Locked</span>
                </>
              )}
            </div>
          </div>

          {/* Card 4: WhatsApp Cloud Connection */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              WhatsApp Integration
            </p>
            <div className="mt-2 flex items-center justify-between">
              {tenant?.isWhatsAppConnected ? (
                <>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg">
                    Meta Cloud API Online
                  </span>
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                </>
              ) : (
                <>
                  <span className="text-xs font-medium text-slate-500 bg-slate-100 px-2 py-1 rounded-lg">
                    Pending Tenant Link
                  </span>
                  <span className="h-2 w-2 rounded-full bg-slate-400" />
                </>
              )}
            </div>
          </div>
        </div>

        {/* Assigned Modules Workspace Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-900 tracking-tight">
                Module Workspaces
              </h2>
              <p className="text-xs text-slate-500">
                Launch directly into assigned operational panels based on your permissions
              </p>
            </div>
            <div className="text-xs text-slate-400">
              {permissions.length} accessible module{permissions.length !== 1 ? "s" : ""}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {MODULES.map((mod) => {
              const isPermitted = permissions.includes(mod.id);

              return (
                <div
                  key={mod.id}
                  className={`rounded-2xl p-5 border transition-all relative overflow-hidden flex flex-col justify-between ${
                    isPermitted
                      ? "bg-white border-slate-200/90 shadow-2xs hover:shadow-md hover:border-slate-300"
                      : "bg-slate-50/60 border-slate-200/60 opacity-65"
                  }`}
                >
                  <div>
                    {/* Top Row: Icon & Status Badge */}
                    <div className="flex items-center justify-between mb-3">
                      <div
                        className={`h-10 w-10 rounded-xl ${
                          isPermitted ? mod.iconBg : "bg-slate-300"
                        } flex items-center justify-center shadow-xs`}
                      >
                        {mod.icon}
                      </div>

                      {isPermitted ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Authorized
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-slate-100 text-slate-500 border border-slate-200">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="w-3 h-3 text-slate-400"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
                              clipRule="evenodd"
                            />
                          </svg>
                          Locked
                        </span>
                      )}
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-sm font-bold text-slate-900 mb-1">
                      {mod.name}
                    </h3>
                    <p className="text-xs text-slate-500 leading-relaxed mb-4">
                      {mod.desc}
                    </p>
                  </div>

                  {/* Action Link / Locked Indicator */}
                  <div className="pt-2 border-t border-slate-100">
                    {isPermitted ? (
                      <Link
                        href={mod.href}
                        className="inline-flex items-center justify-between w-full text-xs font-bold text-emerald-600 hover:text-emerald-700 transition-colors group cursor-pointer"
                      >
                        <span>Open {mod.name}</span>
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          className="w-4 h-4 transform group-hover:translate-x-0.5 transition-transform"
                        >
                          <path
                            fillRule="evenodd"
                            d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                            clipRule="evenodd"
                          />
                        </svg>
                      </Link>
                    ) : (
                      <div className="flex items-center justify-between w-full text-xs font-medium text-slate-400 select-none py-0.5">
                        <span className="inline-flex items-center gap-1.5">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="w-3.5 h-3.5 text-slate-400"
                          >
                            <path
                              fillRule="evenodd"
                              d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
                              clipRule="evenodd"
                            />
                          </svg>
                          <span>Access Disabled</span>
                        </span>
                        <span className="text-[10px] text-slate-400 italic">No permission</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Details Row: Agent Account & Parent Business Tenant */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
          {/* Card 1: Agent Account Credentials & Profile */}
          <div className="rounded-3xl bg-white border border-slate-200/90 shadow-2xs p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4"
                  >
                    <path
                      fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-5.5-2.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM10 12a5.99 5.99 0 00-4.793 2.39A6.483 6.483 0 0010 16.5a6.483 6.483 0 004.793-2.11A5.99 5.99 0 0010 12z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Agent Profile
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Your authenticated credentials and assigned profile
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                Agent Role
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Agent Name</span>
                <span className="font-semibold text-slate-900">{agent.name}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Email Address</span>
                <span className="font-mono text-slate-800">{agent.email}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Phone Number</span>
                <span className="text-slate-800">{agent.phoneNumber || "—"}</span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Account ID</span>
                <button
                  type="button"
                  onClick={() => handleCopy(agent.id, "Agent ID")}
                  className="font-mono text-[11px] text-slate-600 hover:text-emerald-600 transition-colors flex items-center gap-1 cursor-pointer"
                  title="Click to copy ID"
                >
                  <span>{agent.id.slice(0, 16)}...</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-3 h-3 text-slate-400"
                  >
                    <path d="M7 3.5A1.5 1.5 0 018.5 2h3.879a1.5 1.5 0 011.06.44l3.122 3.12a1.5 1.5 0 01.439 1.061V16.5A1.5 1.5 0 0115.5 18h-7A1.5 1.5 0 017 16.5v-13z" />
                  </svg>
                </button>
              </div>
              <div className="pt-2">
                <span className="text-[11px] font-semibold text-slate-600 block mb-1.5">
                  Granted Module Permissions:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {permissions.map((p) => (
                    <span
                      key={p}
                      className="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-medium"
                    >
                      {p.replace("_", " ")}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Parent Business Tenant Information */}
          <div className="rounded-3xl bg-white border border-slate-200/90 shadow-2xs p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4"
                  >
                    <path
                      fillRule="evenodd"
                      d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4zm3 1h2v2H7V5zm2 4H7v2h2V9zm2-4h2v2h-2V5zm2 4h-2v2h2V9z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Business Tenant
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    The organization you are serving and handling customer chats for
                  </p>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                Primary Tenant
              </span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Business Name</span>
                <span className="font-semibold text-slate-900">
                  {tenant?.username || "—"}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Business Email</span>
                <span className="font-mono text-slate-800">
                  {tenant?.email || "—"}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">WABA Account ID</span>
                <span className="font-mono text-slate-700">
                  {tenant?.wabaId || "Not Connected"}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-slate-50">
                <span className="text-slate-500">Phone Number ID</span>
                <span className="font-mono text-slate-700">
                  {tenant?.phoneNumberId || "Not Connected"}
                </span>
              </div>
              <div className="pt-2">
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 flex items-center gap-2">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4 text-emerald-600 shrink-0"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>
                    Your chat actions and message responses directly route through this
                    business tenant&apos;s verified Meta WhatsApp Cloud API credentials.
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
