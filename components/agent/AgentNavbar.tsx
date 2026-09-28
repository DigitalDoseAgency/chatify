"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type Agent } from "@/lib/db/schema/agents";

export interface AgentNavbarProps {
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
  onMenuClick: () => void;
  isSidebarCollapsed: boolean;
  onToggleCollapse: () => void;
}

export default function AgentNavbar({
  agent,
  tenant,
  onMenuClick,
  isSidebarCollapsed,
  onToggleCollapse,
}: AgentNavbarProps) {
  const pathname = usePathname();

  // Dynamic breadcrumb / title based on pathname
  const pageInfo = React.useMemo(() => {
    if (pathname === "/agent") {
      return { title: "Agent Dashboard", section: "Overview" };
    }
    if (pathname?.startsWith("/agent/chats")) {
      return { title: "Live Conversations", section: "Chats" };
    }
    if (pathname?.startsWith("/agent/contacts")) {
      return { title: "Contacts Directory", section: "Audience" };
    }
    if (pathname?.startsWith("/agent/campaigns")) {
      return { title: "Broadcast Campaigns", section: "Marketing" };
    }
    if (pathname?.startsWith("/agent/templates")) {
      return { title: "Message Templates", section: "Content" };
    }
    if (pathname?.startsWith("/agent/media") || pathname?.startsWith("/agent/medias")) {
      return { title: "Media Library", section: "Assets" };
    }
    if (pathname?.startsWith("/agent/flows")) {
      return { title: "Automation Flows", section: "Chatbots" };
    }
    return { title: "Agent Workspace", section: "Portal" };
  }, [pathname]);

  const agentInitial = agent.name ? agent.name.charAt(0).toUpperCase() : "A";

  return (
    <header className="h-16 border-b border-slate-200/90 bg-white/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 shrink-0">
      {/* Left side: Hamburger on mobile, Desktop collapse, Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        {/* Mobile menu trigger */}
        <button
          type="button"
          onClick={onMenuClick}
          className="lg:hidden p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          aria-label="Open sidebar navigation"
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
            <line x1="4" x2="20" y1="12" y2="12" />
            <line x1="4" x2="20" y1="6" y2="6" />
            <line x1="4" x2="20" y1="18" y2="18" />
          </svg>
        </button>

        {/* Desktop collapse / expand toggle */}
        <button
          type="button"
          onClick={onToggleCollapse}
          className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          title={isSidebarCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-4 h-4"
          >
            {isSidebarCollapsed ? (
              <path d="m9 18 6-6-6-6" />
            ) : (
              <path d="m15 18-6-6 6-6" />
            )}
          </svg>
        </button>

        {/* Page Title & Breadcrumb */}
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <span>Agent Portal</span>
            <span>/</span>
            <span className="text-emerald-600 font-semibold">{pageInfo.section}</span>
          </div>
          <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate leading-tight">
            {pageInfo.title}
          </h1>
        </div>
      </div>

      {/* Right side: Tenant Badge & Meta Status Pill */}
      <div className="flex items-center gap-2.5 shrink-0">
        {/* Serving Tenant attribution pill */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
          <span className="text-[11px] text-slate-500 font-medium">Serving:</span>
          <span className="font-semibold text-slate-800 truncate max-w-[140px]" title={tenant?.username || tenant?.email || ""}>
            {tenant?.username || tenant?.email || "Tenant"}
          </span>
          <span
            className={`h-2 w-2 rounded-full ${
              tenant?.isWhatsAppConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-400"
            }`}
            title={tenant?.isWhatsAppConnected ? "WhatsApp Cloud API Online" : "WhatsApp Disconnected"}
          />
        </div>

        {/* Quick Links shortcut */}
        <div className="flex items-center gap-1">
          {pathname !== "/agent/chats" && (
            <Link
              href="/agent/chats"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-semibold border border-emerald-200/70 transition-colors"
              title="Open Live Chats"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5"
              >
                <path
                  fillRule="evenodd"
                  d="M10 2c-4.418 0-8 3.134-8 7 0 1.76.743 3.37 1.97 4.6-.097 1.016-.417 2.13-1.137 3.125a.75.75 0 00.772 1.18c2.083-.414 3.708-1.398 4.706-2.128.536.143 1.104.223 1.689.223 4.418 0 8-3.134 8-7s-3.582-7-8-7z"
                  clipRule="evenodd"
                />
              </svg>
              <span className="hidden md:inline">Live Chats</span>
            </Link>
          )}

          {pathname !== "/agent/contacts" && (
            <Link
              href="/agent/contacts"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
              title="Open Contacts"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-slate-500"
              >
                <path d="M7 8a3 3 0 100-6 3 3 0 000 6zM14.5 9a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM1.615 16.428a1.224 1.224 0 01-.569-1.175 6.002 6.002 0 0111.908 0c.058.467-.172.92-.57 1.174A9.953 9.953 0 017 18a9.953 9.953 0 01-5.385-1.572zM14.5 16h-.106c.07-.297.088-.611.048-.933a7.47 7.47 0 00-1.588-3.755 4.502 4.502 0 015.874 2.636.818.818 0 01-.36.98A7.464 7.464 0 0114.5 16z" />
              </svg>
              <span className="hidden md:inline">Contacts</span>
            </Link>
          )}
        </div>

        {/* Small Agent Avatar */}
        <div
          className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center font-bold text-xs shadow-xs"
          title={`Signed in as ${agent.name}`}
        >
          {agentInitial}
        </div>
      </div>
    </header>
  );
}
