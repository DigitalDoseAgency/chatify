"use client";

import React from "react";
import Link from "next/link";
import { type SessionUser } from "@/lib/auth";
import { logoutUser } from "@/lib/auth-actions";

export interface NavbarProps {
  /**
   * Style variant of the navbar.
   * - "dashboard": Top bar for the dashboard with mobile menu trigger, section titles, and quick actions.
   * - "header": Top navigation bar with branding, status pill, user avatar, and logout button.
   */
  variant?: "dashboard" | "header";
  title?: string;
  subtitle?: string;
  activeTab?: string;
  onMenuClick?: () => void;
  showMenuButton?: boolean;
  onSwitchAccount?: () => void;
  onDisconnect?: () => void;
  isConnecting?: boolean;
  isDisconnecting?: boolean;
  user?: SessionUser;
  isConnected?: boolean;
  actions?: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  isSidebarCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

export default function Navbar({
  variant = "dashboard",
  title,
  subtitle,
  activeTab,
  onMenuClick,
  showMenuButton = true,
  onSwitchAccount,
  onDisconnect,
  isConnecting = false,
  isDisconnecting = false,
  user,
  isConnected = false,
  actions,
  children,
  className = "",
  isSidebarCollapsed = false,
  onToggleCollapse,
}: NavbarProps) {
  // 1. "header" variant: Brand, Status, User info & Logout
  if (variant === "header") {
    return (
      <header
        className={`sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200 shadow-xs ${className}`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="relative block shrink-0">
              <img
                src="/logo.png"
                alt="Chatify Logo"
                className="h-10 w-10 rounded-xl object-cover shadow-md shadow-emerald-500/20"
              />
            </div>
            <span className="font-bold text-lg 2xl:text-xl text-slate-900 tracking-tight">
              {title || "Chatify"}
            </span>
          </div>

          {/* User profile & Actions */}
          <div className="flex items-center gap-3 sm:gap-4">
            {isConnected ? (
              <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs 2xl:text-sm font-semibold border bg-emerald-50 border-emerald-200 text-emerald-700">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <span>Connected</span>
              </div>
            ) : (
              <div className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs 2xl:text-sm font-semibold border bg-slate-100 border-slate-200 text-slate-600">
                <span className="h-2 w-2 rounded-full bg-amber-400" />
                <span>Not Connected</span>
              </div>
            )}

            {user && (
              <>
                <div className="hidden sm:flex flex-col items-end">
                  <span className="text-sm 2xl:text-base font-semibold text-slate-800 capitalize">
                    {user.username}
                  </span>
                  <span className="text-xs 2xl:text-sm text-slate-500 capitalize">
                    Role: {user.role}
                  </span>
                </div>

                <div className="h-9 w-9 rounded-full bg-emerald-600/10 border border-emerald-500/30 text-emerald-700 font-bold flex items-center justify-center text-sm uppercase">
                  {user.username ? user.username.charAt(0) : "U"}
                </div>
              </>
            )}

            {children || actions ? (
              <>{children || actions}</>
            ) : (
              <div className="flex items-center gap-2">
                {onDisconnect && isConnected && (
                  <button
                    type="button"
                    onClick={onDisconnect}
                    disabled={isDisconnecting}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-xs font-medium text-amber-800 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-all shadow-xs cursor-pointer disabled:opacity-60"
                    title={isDisconnecting ? "Disconnecting WhatsApp..." : "Disconnect WhatsApp"}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-3.5 h-3.5 text-amber-600 hover:text-red-500 transition-colors"
                    >
                      <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                      <line x1="12" y1="2" x2="12" y2="12" />
                    </svg>
                    <span className="hidden sm:inline">
                      {isDisconnecting ? "Disconnecting..." : "Disconnect"}
                    </span>
                  </button>
                )}

                <form action={logoutUser}>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-all shadow-xs cursor-pointer"
                    title="Log out"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="w-4 h-4"
                    >
                      <path
                        fillRule="evenodd"
                        d="M3 4.25A2.25 2.25 0 015.25 2h5.5A2.25 2.25 0 0113 4.25v2a.75.75 0 01-1.5 0v-2a.75.75 0 00-.75-.75h-5.5a.75.75 0 00-.75.75v11.5c0 .414.336.75.75.75h5.5a.75.75 0 00.75-.75v-2a.75.75 0 011.5 0v2A2.25 2.25 0 0110.75 18h-5.5A2.25 2.25 0 013 15.75V4.25z"
                        clipRule="evenodd"
                      />
                      <path
                        fillRule="evenodd"
                        d="M19 10a.75.75 0 00-.75-.75H8.704l2.47-2.47a.75.75 0 10-1.06-1.06l-3.75 3.75a.75.75 0 000 1.06l3.75 3.75a.75.75 0 101.06-1.06l-2.47-2.47H18.25A.75.75 0 0019 10z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span className="hidden sm:inline">Logout</span>
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </header>
    );
  }

  // 2. "dashboard" variant: Topbar with title, hamburger menu, and account actions
  const getTabTitle = () => {
    if (title) return title;
    switch (activeTab) {
      case "dashboard":
        return "Dashboard Overview";
      case "contacts":
        return "Contacts & Audience";
      case "campaigns":
        return "Campaign Manager";
      case "templates":
        return "Message Templates";
      case "medias":
        return "Media Library";
      case "messages":
        return "Messages Center";
      case "agents":
        return "Agents Management";
      case "ads":
        return "Meta WhatsApp Ads";
      case "manage":
        return "Account & WhatsApp Management";
      default:
        return "Chatify";
    }
  };

  const getTabSubtitle = () => {
    if (subtitle) return subtitle;
    switch (activeTab) {
      case "dashboard":
        return "WhatsApp Cloud API connection & metrics summary";
      case "contacts":
        return "Manage customer phone numbers, tags, and broadcast lists";
      case "campaigns":
        return "Create and track broadcast WhatsApp marketing campaigns";
      case "templates":
        return "Manage and preview WhatsApp message templates";
      case "medias":
        return "Upload and manage media files for WhatsApp campaigns";
      case "messages":
        return "Send and manage WhatsApp business conversations";
      case "agents":
        return "Manage team agents and feature permissions";
      case "ads":
        return "Manage Click to WhatsApp ad campaigns with 72-hour zero-fee messaging";
      case "manage":
        return "Manage your WhatsApp Business account, credentials, and settings";
      default:
        return "Manage your WhatsApp Business operations";
    }
  };

  const displayTitle = getTabTitle();
  const displaySubtitle = getTabSubtitle();

  return (
    <header
      className={`h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shrink-0 ${className}`}
    >
      {/* Left: Mobile hamburger menu & Section Header */}
      <div className="flex items-center gap-3 min-w-0">
        {showMenuButton && onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            className="lg:hidden p-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Open sidebar menu"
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
              <line x1="3" y1="12" x2="21" y2="12"></line>
              <line x1="3" y1="6" x2="21" y2="6"></line>
              <line x1="3" y1="18" x2="21" y2="18"></line>
            </svg>
          </button>
        )}

        {/* Desktop Sidebar Collapse Toggle */}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="hidden lg:flex p-2 text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            title={isSidebarCollapsed ? "Expand sidebar (Ctrl+B)" : "Collapse sidebar (Ctrl+B)"}
            aria-label={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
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
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M9 3v18" />
              {isSidebarCollapsed ? (
                <path d="m14 9 3 3-3 3" />
              ) : (
                <path d="m16 15-3-3 3-3" />
              )}
            </svg>
          </button>
        )}

        <div className="min-w-0">
          <h1 className="text-base sm:text-lg xl:text-xl 2xl:text-2xl font-bold text-slate-900 capitalize truncate">
            {displayTitle}
          </h1>
          <p className="text-xs xl:text-sm 2xl:text-base text-slate-500 hidden sm:block truncate">
            {displaySubtitle}
          </p>
        </div>
      </div>

      {/* Right: Actions / Buttons & User Details */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {actions}
        {children}

        {/* WhatsApp Disconnect Button */}
        {onDisconnect && isConnected && (
          <button
            type="button"
            onClick={onDisconnect}
            disabled={isDisconnecting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200/90 bg-white text-xs font-semibold text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-all shadow-2xs cursor-pointer group disabled:opacity-60"
            title={isDisconnecting ? "Disconnecting..." : "Disconnect WhatsApp"}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5 text-slate-400 group-hover:text-red-500 transition-colors"
            >
              <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
              <line x1="12" y1="2" x2="12" y2="12" />
            </svg>
            <span className="hidden sm:inline">
              {isDisconnecting ? "Disconnecting..." : "Disconnect"}
            </span>
          </button>
        )}

        {/* Logged-in Username & Role Profile Details Button */}
        {user && (
          <Link
            href={user.role === "agent" ? "/agent" : "/manage?tab=profile"}
            className="flex items-center gap-2 px-2 py-1 rounded-xl bg-slate-50 hover:bg-slate-100/90 border border-slate-200/80 transition-all cursor-pointer group shrink-0"
            title={`View Profile: ${user.username || "User"} (${user.role})`}
          >
            <div className="h-7 w-7 rounded-lg bg-[#075e54] text-white font-bold flex items-center justify-center text-xs uppercase shadow-2xs shrink-0">
              {user.username ? user.username.charAt(0) : "U"}
            </div>
            <div className="hidden md:flex flex-col text-left leading-tight">
              <span className="text-xs font-semibold text-slate-800 capitalize truncate max-w-[110px] group-hover:text-emerald-700">
                {user.username}
              </span>
              <span className="text-[10px] text-slate-400 capitalize font-medium">
                {user.role}
              </span>
            </div>
          </Link>
        )}

        {/* Top Navbar Logout Button */}
        <form action={logoutUser} className="inline-flex">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200/90 bg-white text-xs font-semibold text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-all shadow-2xs cursor-pointer group"
            title="Log out"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5 text-slate-400 group-hover:text-red-500 transition-colors"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" x2="9" y1="12" y2="12" />
            </svg>
            <span className="hidden sm:inline">Logout</span>
          </button>
        </form>
      </div>
    </header>
  );
}
