"use client";

import React from "react";
import Link from "next/link";
import { type SessionUser } from "@/lib/auth";
import { logoutUser } from "@/lib/auth-actions";
import { cleanupSessionData } from "@/lib/store";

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
  hasActivePlan?: boolean;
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
  hasActivePlan = true,
  actions,
  children,
  className = "",
}: NavbarProps) {
  // 1. "header" variant: Brand, Status, User info & Logout (used in onboarding / landing)
  if (variant === "header") {
    return (
      <header
        className={`sticky top-0 z-30 bg-white border-b border-slate-200/80 ${className}`}
      >
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand */}
          <Link
            href={
              user
                ? user.role === "agent"
                  ? "/agent"
                  : user.role === "admin"
                  ? "/admin"
                  : "/dashboard"
                : "/"
            }
            className="flex items-center gap-2.5 group"
          >
            <img
              src="/logo.png"
              alt="Chatify Logo"
              className="h-9 w-9 object-contain group-hover:scale-105 transition-transform shrink-0"
            />
            <span className="font-bold text-base text-slate-900 tracking-tight">
              {title || "Chatify"}
            </span>
          </Link>

          {/* User profile & Actions */}
          <div className="flex items-center gap-3">
            {user && (
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-lg bg-slate-900 text-white font-medium flex items-center justify-center text-xs uppercase shrink-0">
                  {user.username ? user.username.charAt(0) : "U"}
                </div>
                <div className="hidden sm:flex flex-col text-left leading-tight">
                  <span className="text-xs font-semibold text-slate-800 capitalize">
                    {user.username}
                  </span>
                  <span className="text-[10px] text-slate-400 capitalize">
                    {user.role}
                  </span>
                </div>
              </div>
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
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/50 transition-colors cursor-pointer disabled:opacity-50"
                    title={isDisconnecting ? "Disconnecting..." : "Disconnect WhatsApp"}
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-3.5 h-3.5 text-slate-400"
                    >
                      <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                      <line x1="12" y1="2" x2="12" y2="12" />
                    </svg>
                    <span className="hidden sm:inline">
                      {isDisconnecting ? "Disconnecting..." : "Disconnect"}
                    </span>
                  </button>
                )}

                <form action={logoutUser} onSubmit={() => cleanupSessionData()}>
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
                    title="Log out"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-3.5 h-3.5 text-slate-400"
                    >
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" x2="9" y1="12" y2="12" />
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
        return "WhatsApp Cloud connection & metrics summary";
      case "contacts":
        return "Manage customer phone numbers, tags, and broadcast lists";
      case "campaigns":
        return "Create and track broadcast WhatsApp marketing campaigns";
      case "templates":
        return "Manage and preview WhatsApp message templates";
      case "messages":
        return "Send and manage WhatsApp business conversations";
      case "agents":
        return "Manage team agents and feature permissions";
      case "ads":
        return "Manage Click-to-WhatsApp ad campaigns with 72-hour zero-fee messaging";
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
      className={`h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-30 shrink-0 ${className}`}
    >
      {/* Left: Mobile hamburger menu & Section Header */}
      <div className="flex items-center gap-3 min-w-0">
        {showMenuButton && onMenuClick && (
          <button
            type="button"
            onClick={onMenuClick}
            className="lg:hidden p-2 -ml-1 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Open sidebar menu"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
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

        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight leading-tight truncate">
            {displayTitle}
          </h1>
          <p className="text-xs text-slate-500 hidden sm:block leading-tight mt-0.5 truncate max-w-md">
            {displaySubtitle}
          </p>
        </div>
      </div>

      {/* Right: Actions / Buttons & User Details */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {actions}
        {children}

        {/* Active Free Trial Badge */}
        {hasActivePlan && user?.isTrial && (
          <Link
            href="/plans"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
            title="Your account is currently on a free trial. Click to view subscription plans."
          >
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span>Trial: {user.trialDaysRemaining ?? 0}d left</span>
          </Link>
        )}

        {/* WhatsApp Plan Required Badge */}
        {!isConnected && !hasActivePlan && (
          <Link
            href="/plans"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100 transition-colors"
            title="Can't access WhatsApp without an active subscription plan. Click to view plans."
          >
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
            <span className="hidden md:inline">WhatsApp:</span>
            <span>Plan Required</span>
          </Link>
        )}

        {/* WhatsApp Disconnect Button */}
        {onDisconnect && isConnected && (
          <button
            type="button"
            onClick={onDisconnect}
            disabled={isDisconnecting}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200/80 bg-white text-xs font-medium text-slate-600 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/50 transition-colors cursor-pointer disabled:opacity-50"
            title={isDisconnecting ? "Disconnecting..." : "Disconnect WhatsApp"}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5 text-slate-400"
            >
              <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
              <line x1="12" y1="2" x2="12" y2="12" />
            </svg>
            <span className="hidden sm:inline">
              {isDisconnecting ? "Disconnecting..." : "Disconnect"}
            </span>
          </button>
        )}

        {/* Logged-in User Profile Link */}
        {user && (
          <Link
            href={user.role === "agent" ? "/agent" : "/manage?tab=profile"}
            className="flex items-center gap-2 px-2 py-1 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 transition-colors group shrink-0"
            title={`View Profile: ${user.username || "User"} (${user.role})`}
          >
            <div className="h-7 w-7 rounded-md bg-slate-900 text-white font-medium flex items-center justify-center text-xs uppercase shrink-0">
              {user.username ? user.username.charAt(0) : "U"}
            </div>
            <div className="hidden md:flex flex-col text-left leading-tight pr-1">
              <span className="text-xs font-medium text-slate-800 truncate max-w-[120px] group-hover:text-slate-950">
                {user.username}
              </span>
              <span className="text-[10px] text-slate-400 capitalize">
                {user.role}
              </span>
            </div>
          </Link>
        )}

        {/* Logout Button */}
        <form action={logoutUser} onSubmit={() => cleanupSessionData()} className="inline-flex">
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200/80 bg-white text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Log out"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5 text-slate-400"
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
