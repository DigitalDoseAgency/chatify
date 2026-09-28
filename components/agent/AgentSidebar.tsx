"use client";

import React, { useState, useEffect, useMemo, useCallback, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutUser } from "@/lib/auth-actions";
import { type Agent } from "@/lib/db/schema/agents";

export interface AgentSidebarProps {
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
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  className?: string;
}

interface AgentNavItem {
  id: string;
  label: string;
  href: string;
  permission?: string;
  icon: React.ReactNode;
  badge?: string | number;
}

export default function AgentSidebar({
  agent,
  tenant,
  isOpen,
  onClose,
  isCollapsed,
  onToggleCollapse,
  className = "",
}: AgentSidebarProps) {
  const pathname = usePathname();
  const [isLoggingOut, startLogoutTransition] = useTransition();
  const [agentStatus, setAgentStatus] = useState<"online" | "away">("online");
  const [unreadLiveChats, setUnreadLiveChats] = useState<number>(0);

  const permissions = useMemo(() => {
    return Array.isArray(agent.permissions)
      ? (agent.permissions as string[])
      : [];
  }, [agent.permissions]);

  // Periodically fetch live chats unread count
  useEffect(() => {
    let isMounted = true;
    const fetchUnread = () => {
      fetch("/api/conversations?limit=1")
        .then((r) => r.json())
        .then((d) => {
          if (isMounted && typeof d.meta?.totalUnread === "number") {
            setUnreadLiveChats(d.meta.totalUnread);
          }
        })
        .catch(() => {});
    };

    fetchUnread();
    const interval = setInterval(fetchUnread, 15000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [pathname]);

  // Keyboard shortcut Ctrl+B or Cmd+B to toggle collapse
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        onToggleCollapse();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onToggleCollapse]);

  const handleLogout = () => {
    startLogoutTransition(async () => {
      await logoutUser();
    });
  };

  const agentInitial = agent.name ? agent.name.charAt(0).toUpperCase() : "A";

  const navItems: AgentNavItem[] = [
    {
      id: "dashboard",
      label: "Dashboard",
      href: "/agent",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 shrink-0"
        >
          <rect width="7" height="9" x="3" y="3" rx="1" />
          <rect width="7" height="5" x="14" y="3" rx="1" />
          <rect width="7" height="9" x="14" y="12" rx="1" />
          <rect width="7" height="5" x="3" y="16" rx="1" />
        </svg>
      ),
    },
    {
      id: "chats",
      label: "Live Chats",
      href: "/agent/chats",
      permission: "live_chats",
      badge: unreadLiveChats > 0 ? unreadLiveChats : undefined,
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 shrink-0"
        >
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
      ),
    },
    {
      id: "contacts",
      label: "Contacts",
      href: "/agent/contacts",
      permission: "contacts",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 shrink-0"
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
      label: "Campaigns",
      href: "/agent/campaigns",
      permission: "campaigns",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 shrink-0"
        >
          <path d="m3 11 18-5v12L3 14v-3z" />
          <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
        </svg>
      ),
    },
    {
      id: "templates",
      label: "Templates",
      href: "/agent/templates",
      permission: "templates",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 shrink-0"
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
      id: "media",
      label: "Media Library",
      href: "/agent/media",
      permission: "medias",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 shrink-0"
        >
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
      ),
    },
    {
      id: "flows",
      label: "Automation Flows",
      href: "/agent/flows",
      permission: "flows",
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="w-4 h-4 shrink-0"
        >
          <rect width="8" height="8" x="3" y="3" rx="2" />
          <path d="M7 11v4a2 2 0 0 0 2 2h4" />
          <rect width="8" height="8" x="13" y="13" rx="2" />
        </svg>
      ),
    },
  ];

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden transition-opacity duration-300"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Main Agent Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 h-screen max-h-screen bg-white border-r border-slate-200/90 flex flex-col transition-all duration-300 ease-in-out lg:sticky lg:top-0 lg:translate-x-0 overflow-hidden shrink-0 ${
          isOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full"
        } ${isCollapsed ? "w-64 lg:w-16" : "w-56"} ${className}`}
      >
        {/* Brand Header */}
        <div
          className={`h-16 ${
            isCollapsed ? "px-2 justify-center" : "px-3.5 justify-between"
          } flex items-center border-b border-slate-100 shrink-0 transition-all duration-300`}
        >
          <Link
            href="/agent"
            onClick={onClose}
            className="flex items-center gap-2.5 group min-w-0"
            title="Chatify - Agent Workspace"
          >
            <img
              src="/logo.png"
              alt="Chatify Logo"
              className="h-9 w-9 rounded-xl object-cover shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform shrink-0"
            />
            {!isCollapsed && (
              <div className="flex flex-col whitespace-nowrap min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-sm text-slate-900 tracking-tight leading-none">
                    Chatify
                  </span>
                  <span className="px-1.5 py-0.2 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/80 text-[10px] font-bold uppercase tracking-wider">
                    Agent
                  </span>
                </div>
                <span className="text-[10px] font-semibold text-emerald-600 tracking-wide mt-0.5">
                  Workspace
                </span>
              </div>
            )}
          </Link>

          {/* Desktop Collapse Toggle Button */}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title={isCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4 text-slate-500"
            >
              {isCollapsed ? (
                <path d="m9 18 6-6-6-6" />
              ) : (
                <path d="m15 18-6-6 6-6" />
              )}
            </svg>
          </button>

          {/* Mobile Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close sidebar"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-5 h-5"
            >
              <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>

        {/* Tenant Attribution & Meta WABA Status Card */}
        <div className={`shrink-0 transition-all duration-300 ${isCollapsed ? "pt-3 pb-1 flex justify-center" : "px-3 pt-3 pb-2"}`}>
          {isCollapsed ? (
            <div
              className={`h-9 w-9 rounded-xl border flex items-center justify-center transition-colors ${
                tenant?.isWhatsAppConnected
                  ? "bg-emerald-50/90 border-emerald-200/80 text-emerald-800"
                  : "bg-amber-50 border-amber-200/80 text-amber-800"
              }`}
              title={
                tenant?.isWhatsAppConnected
                  ? `Tenant: ${tenant?.username || tenant?.email} (WABA Online)`
                  : `Tenant: ${tenant?.username || tenant?.email} (WABA Offline)`
              }
            >
              {tenant?.isWhatsAppConnected ? (
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                </span>
              ) : (
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400"></span>
              )}
            </div>
          ) : (
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                  Serving Tenant
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md text-[9px] font-bold ${
                    tenant?.isWhatsAppConnected
                      ? "bg-emerald-100/80 text-emerald-700"
                      : "bg-amber-100/80 text-amber-700"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      tenant?.isWhatsAppConnected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                    }`}
                  />
                  {tenant?.isWhatsAppConnected ? "Connected" : "Offline"}
                </span>
              </div>
              <p
                className="text-xs font-semibold text-slate-900 truncate"
                title={tenant?.username || tenant?.email || "Tenant Organization"}
              >
                {tenant?.username || tenant?.email || "Tenant Organization"}
              </p>
            </div>
          )}
        </div>

        {/* Agent Presence Status Toggle */}
        <div className={`shrink-0 transition-all duration-300 ${isCollapsed ? "py-1 flex justify-center" : "px-3 py-1"}`}>
          {isCollapsed ? (
            <button
              type="button"
              onClick={() => setAgentStatus((s) => (s === "online" ? "away" : "online"))}
              className={`h-8 w-8 rounded-xl flex items-center justify-center border transition-all cursor-pointer ${
                agentStatus === "online"
                  ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                  : "bg-amber-50 border-amber-200 text-amber-700"
              }`}
              title={`Agent Status: ${agentStatus === "online" ? "Online (Click to toggle)" : "Away (Click to toggle)"}`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  agentStatus === "online" ? "bg-emerald-500" : "bg-amber-500"
                }`}
              />
            </button>
          ) : (
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 rounded-full ${
                    agentStatus === "online" ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                <span className="text-[11px] font-medium text-slate-700">
                  {agentStatus === "online" ? "Available Online" : "Away / Inactive"}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAgentStatus((s) => (s === "online" ? "away" : "online"))}
                className="text-[10px] font-bold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
              >
                Switch
              </button>
            </div>
          )}
        </div>

        {/* Navigation Items List with Scrollbar */}
        <nav
          className={`flex-1 min-h-0 ${
            isCollapsed ? "px-2" : "px-3"
          } py-2 space-y-1 overflow-y-auto overflow-x-hidden transition-all duration-300`}
        >
          {navItems.map((item) => {
            const hasPermission = !item.permission || permissions.includes(item.permission);
            const isExact = item.href === "/agent";
            const isActive = isExact
              ? pathname === "/agent"
              : Boolean(pathname?.startsWith(item.href));

            const hasBadge = Boolean(item.badge);

            const content = (
              <>
                <div
                  className={`flex items-center ${
                    isCollapsed ? "justify-center relative" : "gap-3"
                  } min-w-0`}
                >
                  {item.icon}
                  {!isCollapsed && (
                    <span className="truncate flex-1 text-left">{item.label}</span>
                  )}
                  {isCollapsed && hasBadge && (
                    <span className="absolute -top-1 -right-1.5 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse" />
                  )}
                </div>

                {!isCollapsed && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!hasPermission && (
                      <span
                        className="text-slate-400"
                        title="Permission required: Contact administrator"
                      >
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
                      </span>
                    )}
                    {hasPermission && hasBadge && (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-emerald-100 text-emerald-700"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </div>
                )}
              </>
            );

            // Permitted item
            if (hasPermission) {
              const activeClass = isActive
                ? "bg-emerald-500 text-white shadow-sm shadow-emerald-500/25"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900";

              return (
                <Link
                  key={item.id}
                  href={item.href}
                  onClick={onClose}
                  title={isCollapsed ? item.label : undefined}
                  className={`w-full flex items-center ${
                    isCollapsed
                      ? "justify-center px-2 py-2.5"
                      : "justify-between px-3 py-2.5"
                  } rounded-xl text-xs font-semibold transition-all duration-150 cursor-pointer ${activeClass}`}
                >
                  {content}
                </Link>
              );
            }

            // Locked / unpermitted item
            return (
              <div
                key={item.id}
                title={
                  isCollapsed
                    ? `${item.label} (Locked - No Permission)`
                    : "Access Disabled: Contact administrator to grant permission"
                }
                className={`w-full flex items-center ${
                  isCollapsed
                    ? "justify-center px-2 py-2.5"
                    : "justify-between px-3 py-2.5"
                } rounded-xl text-xs font-semibold text-slate-400/80 bg-slate-50/50 cursor-not-allowed select-none transition-colors`}
              >
                {content}
              </div>
            );
          })}
        </nav>

        {/* Sidebar Footer: Agent Profile & Logout Button */}
        <div
          className={`${
            isCollapsed ? "p-2" : "p-3"
          } border-t border-slate-100 shrink-0 bg-white transition-all duration-300 space-y-2`}
        >
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-2">
              <div
                className="h-8 w-8 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold text-xs"
                title={`${agent.name} (${agent.email}) - Agent`}
              >
                {agentInitial}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                title={isLoggingOut ? "Logging out..." : "Sign Out"}
                className="h-8 w-8 flex items-center justify-center rounded-xl text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 hover:border-red-200 transition-all cursor-pointer disabled:opacity-60"
              >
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
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 p-2 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                  {agentInitial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 truncate leading-tight">
                    {agent.name}
                  </p>
                  <p className="text-[10px] text-slate-500 truncate" title={agent.email}>
                    {agent.email}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-red-600 hover:bg-red-50 border border-slate-200 hover:border-red-200 bg-white transition-all cursor-pointer disabled:opacity-60"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-3.5 h-3.5 text-slate-400 hover:text-red-500"
                >
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" y1="12" x2="9" y2="12" />
                </svg>
                <span>{isLoggingOut ? "Signing out..." : "Sign Out"}</span>
              </button>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
