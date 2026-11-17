"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type SessionUser } from "@/lib/auth";
import { type BusinessCredential } from "@/lib/db/schema";

export interface NavItem {
  id: string;
  label: string;
  href?: string;
  icon?: React.ReactNode;
  badge?: string | number;
  badgeVariant?: "emerald" | "amber" | "slate" | "red";
}

export interface SidebarProps {
  user: SessionUser;
  credential?: BusinessCredential | null;
  activeTab?: string;
  onTabChange?: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
  items?: NavItem[];
  className?: string;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  onDisconnect?: () => void;
  isDisconnecting?: boolean;
  hasActivePlan?: boolean;
}

const DEFAULT_NAV_ITEMS: NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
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
    id: "live-chats",
    label: "Live Chats",
    href: "/live-chats",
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
    label: "Contact",
    href: "/contacts",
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
    label: "Campaign",
    href: "/campaigns",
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
    label: "Template",
    href: "/templates",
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
    id: "catalog",
    label: "Catalog",
    href: "/catalog",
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
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    ),
  },

  {
    id: "flows",
    label: "Flows",
    href: "/flows",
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
  {
    id: "ads",
    label: "Ads",
    href: "/ads",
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
        <rect width="18" height="14" x="3" y="5" rx="2" />
        <path d="M7 15v-4.5a1.5 1.5 0 0 1 3 0v4.5" />
        <path d="M7 13h3" />
        <path d="M14 9v6h1a2 2 0 0 0 2 -2v-2a2 2 0 0 0 -2 -2z" />
      </svg>
    ),
  },
  {
    id: "manage",
    label: "Manage",
    href: "/manage",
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
        <path d="M4 21v-7" />
        <path d="M4 10V3" />
        <path d="M12 21v-9" />
        <path d="M12 8V3" />
        <path d="M20 21v-5" />
        <path d="M20 12V3" />
        <path d="M1 14h6" />
        <path d="M9 8h6" />
        <path d="M17 16h6" />
      </svg>
    ),
  },
  {
    id: "tickets",
    label: "Support",
    href: "/tickets",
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
        <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
        <path d="M13 5v2" />
        <path d="M13 17v2" />
        <path d="M13 11v2" />
      </svg>
    ),
  },
  {
    id: "plans",
    label: "Plans & Pricing",
    href: "/plans",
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
        <rect width="20" height="14" x="2" y="5" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
      </svg>
    ),
  },
];

export default function Sidebar({
  user,
  credential,
  activeTab,
  onTabChange,
  isOpen,
  onClose,
  items: propItems,
  className = "",
  isCollapsed: propIsCollapsed,
  onToggleCollapse: propOnToggleCollapse,
  onDisconnect,
  isDisconnecting = false,
  hasActivePlan = true,
}: SidebarProps) {
  const pathname = usePathname();
  const rawItems = propItems || DEFAULT_NAV_ITEMS;
  const items = React.useMemo(() => {
    if (user?.role === "agent") {
      return rawItems
        .filter((item) => item.id !== "agents")
        .map((item) =>
          item.id === "dashboard" ? { ...item, href: "/agent" } : item,
        );
    }
    return rawItems;
  }, [rawItems, user?.role]);

  const [internalCollapsed, setInternalCollapsed] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = localStorage.getItem("whatsapp_portal_sidebar_collapsed");
      if (saved !== null) {
        setInternalCollapsed(saved === "true");
      }
    } catch {}
  }, []);

  const isCollapsed =
    propIsCollapsed !== undefined ? propIsCollapsed : internalCollapsed;

  const handleToggleCollapse = React.useCallback(() => {
    if (propOnToggleCollapse) {
      propOnToggleCollapse();
    } else {
      setInternalCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem(
            "whatsapp_portal_sidebar_collapsed",
            String(next),
          );
        } catch {}
        return next;
      });
    }
  }, [propOnToggleCollapse]);

  // Keyboard shortcut Ctrl+B or Cmd+B to toggle collapse
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        handleToggleCollapse();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleToggleCollapse]);

  const isConnected = Boolean(
    credential &&
    credential.wabaId &&
    credential.phoneNumberId &&
    credential.accessToken &&
    credential.status !== "disconnected",
  );

  const phoneSnippet = credential?.phoneNumberId
    ? `...${credential.phoneNumberId.slice(-4)}`
    : "Active";

  const [unreadLiveChats, setUnreadLiveChats] = React.useState<number>(0);

  React.useEffect(() => {
    let isMounted = true;
    fetch("/api/conversations?limit=1")
      .then((r) => r.json())
      .then((d) => {
        if (isMounted && typeof d.meta?.totalUnread === "number") {
          setUnreadLiveChats(d.meta.totalUnread);
        }
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [pathname]);

  return (
    <>
      {/* Mobile Sidebar Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden transition-opacity duration-300"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Main Sidebar Drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 h-screen max-h-screen bg-white border-r border-slate-200/90 flex flex-col transition-all duration-300 ease-in-out lg:sticky lg:top-0 lg:translate-x-0 overflow-hidden shrink-0 ${
          isOpen ? "translate-x-0" : "-translate-x-full"
        } ${isCollapsed ? "w-64 lg:w-16" : "w-56"} ${className}`}
      >
        {/* Brand Header & Top Collapse Toggle */}
        <div
          className={`h-16 ${
            isCollapsed
              ? "px-2 justify-center"
              : "px-3.5 justify-between"
          } flex items-center border-b border-slate-100 shrink-0 transition-all duration-300`}
        >
          <Link
            href="/dashboard"
            onClick={onClose}
            className="flex items-center gap-2 group min-w-0"
            title="Chatify"
          >
            <img
              src="/logo.png"
              alt="Chatify Logo"
              className="h-8 w-8 object-contain shadow-xs shadow-emerald-500/20 group-hover:scale-105 transition-transform shrink-0"
            />
            {!isCollapsed && (
              <div className="flex flex-col whitespace-nowrap min-w-0">
                <span className="font-bold text-base text-slate-900 tracking-tight leading-none">
                  Chatify
                </span>
              </div>
            )}
          </Link>

          {/* Desktop Collapse / Expand Toggle shifted to Top Header */}
          <button
            type="button"
            onClick={handleToggleCollapse}
            className="hidden lg:flex text-slate-400 hover:text-slate-700 p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            title={
              isCollapsed
                ? "Expand sidebar (Ctrl+B)"
                : "Collapse sidebar (Ctrl+B)"
            }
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

        {/* WhatsApp Connection Status Badge */}
        <div
          className={`shrink-0 transition-all duration-300 ${isCollapsed ? "pt-2.5 pb-1 flex justify-center" : "px-2.5 pt-2.5 pb-1"}`}
        >
          {isCollapsed ? (
            isConnected ? (
              <div
                className="h-8 w-8 rounded-lg border flex items-center justify-center transition-colors bg-emerald-50/80 border-emerald-200/70 text-emerald-800"
                title={`WhatsApp: Connected (${phoneSnippet})`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>
            ) : !hasActivePlan ? (
              <Link
                href="/plans"
                className="h-8 w-8 rounded-lg border flex items-center justify-center transition-colors bg-rose-50 border-rose-200/70 text-rose-800 hover:bg-rose-100"
                title="WhatsApp: Not Connected - Subscription Plan Required (Click to view plans)"
              >
                <span className="h-2 w-2 rounded-full bg-rose-500"></span>
              </Link>
            ) : (
              <div
                className="h-8 w-8 rounded-lg border flex items-center justify-center transition-colors bg-amber-50 border-amber-200/70 text-amber-800"
                title="WhatsApp: Not Connected"
              >
                <span className="h-2 w-2 rounded-full bg-amber-400"></span>
              </div>
            )
          ) : isConnected ? (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-emerald-50/80 border border-emerald-200/70 text-emerald-800 text-xs font-semibold">
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="truncate">Connected ({phoneSnippet})</span>
            </div>
          ) : !hasActivePlan ? (
            <Link
              href="/plans?expired=true"
              className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200/70 text-rose-800 text-xs font-semibold hover:bg-rose-100 transition-colors group cursor-pointer"
              title={
                user?.isTrialExpired
                  ? "Free trial expired. Subscribe to restore WhatsApp features."
                  : "Can't access WhatsApp without an active subscription plan. Click to view plans."
              }
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2 w-2 rounded-full bg-rose-500 shrink-0"></span>
                <span className="truncate">
                  {user?.isTrialExpired ? "Trial Expired" : "Not Connected"}
                </span>
              </div>
              <span className="text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.5 bg-rose-200/70 text-rose-800 rounded shrink-0">
                {user?.isTrialExpired ? "Upgrade" : "Plan Req."}
              </span>
            </Link>
          ) : (
            <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-800 text-xs font-semibold">
              <span className="h-2 w-2 rounded-full bg-amber-400 shrink-0"></span>
              <span className="truncate">Not Connected</span>
            </div>
          )}

          {/* Active Free Trial Status in Sidebar */}
          {hasActivePlan && user?.isTrial && !isCollapsed && (
            <div className="mt-1.5">
              <Link
                href="/plans"
                className="flex items-center justify-between gap-1 px-2 py-1 rounded-md bg-emerald-50/70 border border-emerald-200/60 text-emerald-800 text-[10px] font-semibold hover:bg-emerald-100 transition-colors"
                title="Account on Free Trial. Click to manage."
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                  <span className="truncate">Free Trial</span>
                </div>
                <span className="font-bold text-[10px] text-emerald-700 font-mono shrink-0">
                  {user.trialDaysRemaining ?? 0}d left
                </span>
              </Link>
            </div>
          )}
        </div>

        {/* Navigation Menu with independent vertical scrollbar */}
        <nav
          className={`flex-1 min-h-0 ${isCollapsed ? "px-1.5" : "px-2"} py-2 space-y-1 overflow-y-auto overflow-x-hidden transition-all duration-300`}
        >
          {items.map((item) => {
            const isActive = activeTab
              ? activeTab === item.id
              : item.href
                ? item.href === "/dashboard"
                  ? pathname === "/dashboard" || pathname === "/"
                  : Boolean(pathname?.startsWith(item.href))
                : false;

            const hasLiveChatBadge =
              item.id === "live-chats" && unreadLiveChats > 0;
            const hasCustomBadge = item.badge !== undefined;

            const isLocked = !hasActivePlan && item.id !== "plans" && item.id !== "tickets";
            const targetHref = isLocked ? "/plans?expired=true" : item.href;

            const buttonContent = (
              <>
                <div
                  className={`flex items-center ${
                    isCollapsed ? "justify-center relative" : "gap-2.5"
                  } min-w-0 ${
                    isActive
                      ? "text-white"
                      : isLocked
                      ? "text-slate-400 group-hover:text-slate-600"
                      : "text-slate-500 group-hover:text-emerald-700"
                  }`}
                >
                  {item.icon}
                  {!isCollapsed && (
                    <span className="truncate text-sm font-medium">
                      {item.label}
                    </span>
                  )}
                  {isCollapsed && (hasLiveChatBadge || hasCustomBadge) && (
                    <span className="absolute -top-1 -right-1.5 h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-white animate-pulse" />
                  )}
                </div>

                {!isCollapsed &&
                  (isLocked ? (
                    <span title="Locked - Subscription plan required" className="shrink-0 ml-auto flex items-center">
                      <svg
                        className="w-3.5 h-3.5 text-slate-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                        />
                      </svg>
                    </span>
                  ) : item.id === "plans" && !hasActivePlan ? (
                    <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-700 shrink-0 ml-auto animate-pulse">
                      Required
                    </span>
                  ) : hasLiveChatBadge ? (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full transition-colors ${
                        isActive
                          ? "bg-white/20 text-white font-mono"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200/70 font-mono"
                      }`}
                    >
                      {unreadLiveChats}
                    </span>
                  ) : (
                    hasCustomBadge && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full transition-colors ${
                          isActive
                            ? "bg-white/20 text-white font-mono"
                            : "bg-slate-100 text-slate-600 font-mono"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )
                  ))}
              </>
            );

            const classNameStr = `w-full flex items-center group ${
              isCollapsed
                ? "justify-center px-1.5 py-2"
                : "justify-between px-2.5 py-1.5"
            } rounded-lg text-sm transition-all duration-150 cursor-pointer ${
              isActive
                ? "bg-[#075e54] text-white shadow-xs font-semibold hover:bg-[#064e46]"
                : isLocked
                ? "text-slate-400 hover:bg-slate-100/80 hover:text-slate-700 font-medium"
                : "text-slate-600 hover:bg-emerald-50/70 hover:text-emerald-950 font-medium"
            }`;

            if (targetHref) {
              return (
                <Link
                  key={item.id}
                  href={targetHref}
                  onClick={() => {
                    if (onTabChange) onTabChange(item.id);
                    onClose();
                  }}
                  title={isCollapsed ? (isLocked ? `${item.label} (Subscription required)` : item.label) : undefined}
                  className={classNameStr}
                >
                  {buttonContent}
                </Link>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (onTabChange) onTabChange(item.id);
                  onClose();
                }}
                title={isCollapsed ? item.label : undefined}
                className={classNameStr}
              >
                {buttonContent}
              </button>
            );
          })}
        </nav>
        {/* Sidebar Footer - Disconnect WhatsApp */}
        {onDisconnect && isConnected && (
          <div
            className={`${isCollapsed ? "p-1.5" : "p-2"} border-t border-slate-100 shrink-0 bg-white transition-all duration-300`}
          >
            {isCollapsed ? (
              <button
                type="button"
                onClick={onDisconnect}
                disabled={isDisconnecting}
                title={
                  isDisconnecting ? "Disconnecting..." : "Disconnect WhatsApp"
                }
                className="h-8 w-8 mx-auto flex items-center justify-center rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 border border-slate-200 hover:border-red-200 bg-white transition-all shadow-2xs cursor-pointer group disabled:opacity-60"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-4 h-4 text-slate-400 group-hover:text-red-500 transition-colors"
                >
                  <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                  <line x1="12" y1="2" x2="12" y2="12" />
                </svg>
              </button>
            ) : (
              <button
                type="button"
                onClick={onDisconnect}
                disabled={isDisconnecting}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:text-red-600 hover:bg-red-50 border border-slate-200 hover:border-red-200 bg-white transition-all shadow-2xs cursor-pointer group disabled:opacity-60"
                title="Disconnect WhatsApp Business Account"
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
                <span className="truncate">
                  {isDisconnecting ? "Disconnecting..." : "Disconnect WhatsApp"}
                </span>
              </button>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
