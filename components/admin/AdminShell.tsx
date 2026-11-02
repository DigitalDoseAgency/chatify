"use client";

import React, { useState, useEffect, useTransition, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutUser } from "@/lib/auth-actions";
import { useAdminStore } from "@/lib/store/useAdminStore";
import { cleanupSessionData } from "@/lib/store";
import { useAdmin } from "./AdminContext";
import { formatMessagingTier } from "@/lib/meta/constants";

/* ========================================================================= */
/* Reusable Enterprise SVG Icons & Micro-Components                          */
/* ========================================================================= */

export function IconShield({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

export function IconUsers({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

export function IconCheckCircle({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

export function IconMessageSquare({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

export function IconMegaphone({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m3 11 18-5v12L3 14v-3z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </svg>
  );
}

export function IconCopy({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

export function IconCheck({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

export function IconRefresh({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 21h5v-5" />
    </svg>
  );
}

export function IconSearch({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

export function IconArrowRight({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

export function IconExternalLink({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

export function IconReset({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function IconActivity({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  );
}

export function IconServer({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="20" height="8" x="2" y="2" rx="2" ry="2" />
      <rect width="20" height="8" x="2" y="14" rx="2" ry="2" />
      <line x1="6" x2="6.01" y1="6" y2="6" />
      <line x1="6" x2="6.01" y1="18" y2="18" />
    </svg>
  );
}

export function IconClose({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

export function IconSettings({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function IconCreditCard({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="20" height="14" x="2" y="5" rx="2" />
      <line x1="2" x2="22" y1="10" y2="10" />
    </svg>
  );
}

export function IconUser({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

export function CopyIconButton({
  text,
  label,
  copiedField,
  onCopy,
}: {
  text: string;
  label: string;
  copiedField: string | null;
  onCopy: (text: string, label: string) => void;
}) {
  const isCopied = copiedField === label;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onCopy(text, label);
      }}
      className={`inline-flex items-center justify-center p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0 ${
        isCopied ? "text-emerald-600 bg-emerald-50 hover:text-emerald-700" : ""
      }`}
      title={isCopied ? `Copied ${label}!` : `Copy ${label}`}
    >
      {isCopied ? <IconCheck className="w-3.5 h-3.5 text-emerald-600" /> : <IconCopy className="w-3.5 h-3.5" />}
    </button>
  );
}

export function getInitials(username?: string | null, email?: string) {
  if (username && username.trim()) {
    const parts = username.trim().split(/\s+/);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return username.slice(0, 2).toUpperCase();
  }
  return email ? email.slice(0, 2).toUpperCase() : "AD";
}

/* ========================================================================= */
/* Main Admin Shell Component                                               */
/* ========================================================================= */

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || "";
  const { clearUser } = useAdminStore();
  const {
    user: initialUser,
    usersList,
    metrics,
    isRefreshing,
    handleRefresh,
    selectedUser,
    setSelectedUser,
    toastMessage,
    showToast,
    copiedField,
    handleCopy,
  } = useAdmin();

  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isLoggingOut, startLogoutTransition] = useTransition();
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Close mobile sidebar and user menu on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isMobileSidebarOpen) setIsMobileSidebarOpen(false);
        if (isUserMenuOpen) setIsUserMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileSidebarOpen, isUserMenuOpen]);

  // Close user dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };
    if (isUserMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isUserMenuOpen]);


  const handleLogout = () => {
    cleanupSessionData();
    startLogoutTransition(async () => {
      clearUser();
      await logoutUser();
    });
  };

  const canAccess = (permission?: string) => {
    if (!initialUser) return true;
    if (initialUser.adminRole === "super_admin") return true;
    if (!permission) return true;
    return initialUser.adminPermissions?.includes(permission);
  };

  const navItems = [
    {
      href: "/admin",
      label: "Overview",
      isActive: pathname === "/admin",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
          <rect width="7" height="9" x="3" y="3" rx="1" />
          <rect width="7" height="5" x="14" y="3" rx="1" />
          <rect width="7" height="9" x="14" y="12" rx="1" />
          <rect width="7" height="5" x="3" y="16" rx="1" />
        </svg>
      ),
    },
    ...(canAccess("manage_users")
      ? [
          {
            href: "/admin/users",
            label: "User Management",
            isActive: pathname.startsWith("/admin/users"),
            badge: usersList.length,
            icon: <IconUsers className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    ...(canAccess("manage_subscriptions")
      ? [
          {
            href: "/admin/subscriptions",
            label: "Subscriptions",
            isActive: pathname.startsWith("/admin/subscriptions"),
            icon: (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
                <rect width="20" height="14" x="2" y="5" rx="2" />
                <line x1="2" x2="22" y1="10" y2="10" />
              </svg>
            ),
          },
        ]
      : []),
    ...(canAccess("manage_subscriptions") || canAccess("view_audit_logs")
      ? [
          {
            href: "/admin/email-logs",
            label: "Email Logs",
            isActive: pathname.startsWith("/admin/email-logs"),
            icon: (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            ),
          },
        ]
      : []),
    ...(canAccess("manage_plans")
      ? [
          {
            href: "/admin/plans",
            label: "Plan Catalog",
            isActive: pathname.startsWith("/admin/plans"),
            icon: <IconCreditCard className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    ...(canAccess("manage_waba")
      ? [
          {
            href: "/admin/connections",
            label: "WABA & Meta Ads",
            isActive: pathname.startsWith("/admin/connections") || pathname.startsWith("/admin/waba"),
            badge: metrics.connected,
            icon: <IconMessageSquare className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    ...(canAccess("view_telemetry")
      ? [
          {
            href: "/admin/telemetry",
            label: "Platform Telemetry",
            isActive: pathname.startsWith("/admin/telemetry"),
            icon: <IconActivity className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    ...(canAccess("manage_tickets")
      ? [
          {
            href: "/admin/tickets",
            label: "Support Tickets",
            isActive: pathname.startsWith("/admin/tickets"),
            icon: (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
                <path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
                <path d="M13 5v2" />
                <path d="M13 17v2" />
                <path d="M13 11v2" />
              </svg>
            ),
          },
        ]
      : []),
    ...(canAccess("view_telemetry")
      ? [
          {
            href: "/admin/status",
            label: "System Status",
            isActive: pathname.startsWith("/admin/status"),
            icon: <IconServer className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    ...(canAccess("manage_settings")
      ? [
          {
            href: "/admin/settings",
            label: "Platform Settings",
            isActive: pathname.startsWith("/admin/settings"),
            icon: <IconSettings className="w-4 h-4 shrink-0" />,
          },
        ]
      : []),
    {
      href: "/admin/profile",
      label: "Admin Profile",
      isActive: pathname.startsWith("/admin/profile"),
      icon: <IconUser className="w-4 h-4 shrink-0" />,
    },
    ...(initialUser?.adminRole === "super_admin"
      ? [
          {
            href: "/admin/administrators",
            label: "Administrators",
            isActive: pathname.startsWith("/admin/administrators"),
            icon: (
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            ),
          },
        ]
      : []),
  ];

  // Dynamic Header Title
  const getPageTitle = () => {
    if (pathname.startsWith("/admin/administrators")) return "Administrator Management";
    if (pathname.startsWith("/admin/users")) return "User Management";
    if (pathname.startsWith("/admin/subscriptions")) return "Subscriptions & Revenue";
    if (pathname.startsWith("/admin/email-logs")) return "Email Logs Explorer";
    if (pathname.startsWith("/admin/plans")) return "Plan Management";
    if (pathname.startsWith("/admin/connections") || pathname.startsWith("/admin/waba")) return "WABA & Meta Ads";
    if (pathname.startsWith("/admin/telemetry")) return "Platform Telemetry";
    if (pathname.startsWith("/admin/tickets")) return "Support Tickets";
    if (pathname.startsWith("/admin/status")) return "System Status";
    if (pathname.startsWith("/admin/settings")) return "Platform Settings";
    if (pathname.startsWith("/admin/profile")) return "Admin Profile";
    return "Platform Overview";
  };

  return (
    <div className="min-h-screen bg-slate-50/50 text-slate-900 flex selection:bg-emerald-100 selection:text-emerald-900 font-sans antialiased">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl border text-xs font-medium backdrop-blur-md animate-in slide-in-from-bottom-2 duration-200 ${
            toastMessage.type === "success"
              ? "bg-white text-slate-900 border-slate-200/90"
              : "bg-red-50 text-red-900 border-red-200"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full shrink-0 ${
              toastMessage.type === "success" ? "bg-emerald-500" : "bg-red-500"
            }`}
          />
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Mobile Drawer Overlay */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/20 backdrop-blur-xs lg:hidden animate-in fade-in duration-200"
          onClick={() => setIsMobileSidebarOpen(false)}
        />
      )}

      {/* ========================================================================= */}
      {/* 1. SIDEBAR (Desktop & Mobile Drawer)                                      */}
      {/* ========================================================================= */}
      <aside
        className={`fixed lg:sticky top-0 z-50 h-screen bg-white border-r border-slate-200/80 flex flex-col justify-between transition-all duration-200 ease-in-out ${
          isSidebarCollapsed ? "w-16" : "w-56"
        } ${
          isMobileSidebarOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Top Branding & Nav */}
        <div className="flex-1 flex flex-col min-h-0">
          <div
            className={`h-16 flex items-center border-b border-slate-100 transition-all ${
              isSidebarCollapsed ? "justify-center px-2" : "justify-between px-4"
            }`}
          >
            <Link
              href="/admin"
              className="flex items-center gap-2.5 overflow-hidden group min-w-0"
              title="Chatify Admin"
            >
              <img
                src="/logo.png"
                alt="Chatify Logo"
                className="h-8 w-8 object-contain shrink-0 group-hover:scale-105 transition-transform"
              />
              {!isSidebarCollapsed && (
                <div className="truncate">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-sm text-slate-900 tracking-tight truncate">
                      Chatify
                    </span>
                    <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                      Admin
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 font-medium">
                    Operations Portal
                  </p>
                </div>
              )}
            </Link>

            {/* Desktop Collapse Toggle (Top - shown when expanded) */}
            {!isSidebarCollapsed && (
              <button
                type="button"
                onClick={() => setIsSidebarCollapsed(true)}
                className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                title="Collapse sidebar"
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
                  <path d="m15 18-6-6 6-6" />
                </svg>
              </button>
            )}
          </div>

          {/* Nav Items List with direct Next.js Links */}
          <nav className="p-3 space-y-1 flex-1 overflow-y-auto">
            {navItems.map((item) => {
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={true}
                  onClick={() => setIsMobileSidebarOpen(false)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    item.isActive
                      ? "bg-emerald-50/80 text-[#008069] font-semibold border border-emerald-200/60 shadow-2xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  } ${isSidebarCollapsed ? "justify-center" : ""}`}
                  title={isSidebarCollapsed ? item.label : undefined}
                >
                  <span className={item.isActive ? "text-[#008069]" : "text-slate-400"}>
                    {item.icon}
                  </span>
                  {!isSidebarCollapsed && (
                    <span className="flex-1 text-left truncate">{item.label}</span>
                  )}
                  {!isSidebarCollapsed && item.badge !== undefined && (
                    <span
                      className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-full ${
                        item.isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Sidebar Collapse Toggle (Icon-only) */}
        <div className="p-2 border-t border-slate-100 hidden lg:block">
          <button
            type="button"
            onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            className="w-full flex items-center justify-center h-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-50 transition cursor-pointer"
            title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`w-4 h-4 shrink-0 transition-transform ${isSidebarCollapsed ? "rotate-180" : ""}`}
            >
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M9 3v18" />
              <path d="m14 9-3 3 3 3" />
            </svg>
          </button>
        </div>
      </aside>

      {/* ========================================================================= */}
      {/* 2. MAIN APPLICATION CONTENT AREA                                           */}
      {/* ========================================================================= */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {/* Mobile Sidebar Hamburger Toggle */}
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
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

            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-400 hidden sm:inline">Admin /</span>
                <h1 className="text-sm sm:text-base font-semibold text-slate-900 tracking-tight">
                  {getPageTitle()}
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                DigitalDose Administration Workspace
              </p>
            </div>
          </div>

          {/* Header Action Buttons & Admin Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[11px] font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              <span>All Systems Operational</span>
            </div>

            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition shadow-2xs cursor-pointer disabled:opacity-50"
              title="Refresh platform data"
            >
              <IconRefresh className={`w-3.5 h-3.5 text-slate-500 ${isRefreshing ? "animate-spin text-emerald-600" : ""}`} />
              <span className="hidden sm:inline">{isRefreshing ? "Syncing..." : "Sync Data"}</span>
            </button>

            {/* Subtle Divider */}
            <div className="h-6 w-px bg-slate-200 hidden sm:block" />

            {/* Admin User Details Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                className={`flex items-center gap-2 sm:gap-2.5 p-1 sm:pl-1.5 sm:pr-2.5 sm:py-1 rounded-lg border transition cursor-pointer shadow-2xs ${
                  isUserMenuOpen
                    ? "border-emerald-300 bg-emerald-50/50 ring-2 ring-emerald-500/10"
                    : "border-slate-200/80 bg-white hover:bg-slate-50"
                }`}
                aria-expanded={isUserMenuOpen}
                aria-haspopup="true"
                title="Admin Account Details"
              >
                <div className="relative h-7 w-7 sm:h-8 sm:w-8 shrink-0 rounded-full bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center text-xs font-semibold">
                  {getInitials(initialUser.username, initialUser.email)}
                  <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                </div>
                <div className="hidden sm:flex flex-col text-left leading-tight">
                  <span className="text-xs font-semibold text-slate-900 truncate max-w-[120px]">
                    {initialUser.username || "Admin"}
                  </span>
                  <span className="text-[10px] text-slate-400 capitalize">
                    {initialUser.role || "Administrator"}
                  </span>
                </div>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${
                    isUserMenuOpen ? "rotate-180 text-slate-700" : ""
                  }`}
                >
                  <path
                    fillRule="evenodd"
                    d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>

              {/* Dropdown Menu */}
              {isUserMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 rounded-xl bg-white border border-slate-200/90 shadow-xl z-50 animate-in fade-in zoom-in-95 duration-150 overflow-hidden divide-y divide-slate-100">
                  {/* Admin Details Card Header */}
                  <div className="p-4 bg-slate-50/70">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 shrink-0 rounded-full bg-slate-100 text-slate-800 border border-slate-200 flex items-center justify-center font-bold text-sm">
                        {getInitials(initialUser.username, initialUser.email)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {initialUser.username || "Admin"}
                          </p>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                            {initialUser.role || "Admin"}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5 font-mono">
                          {initialUser.email}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Nav Links */}
                  <div className="p-1.5">
                    <Link
                      href="/admin/profile"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition group"
                    >
                      <IconUser className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors" />
                      <div className="flex-1 text-left">
                        <p className="font-semibold text-slate-800 group-hover:text-emerald-700 transition-colors">Admin Profile</p>
                        <p className="text-[10px] text-slate-400">Account settings & credentials</p>
                      </div>
                    </Link>

                    <Link
                      href="/admin/settings"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition group"
                    >
                      <IconSettings className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors" />
                      <div className="flex-1 text-left">
                        <p className="font-semibold text-slate-800 group-hover:text-emerald-700 transition-colors">Platform Settings</p>
                        <p className="text-[10px] text-slate-400">Environment & webhooks</p>
                      </div>
                    </Link>

                    <Link
                      href="/admin/telemetry"
                      onClick={() => setIsUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition group"
                    >
                      <IconActivity className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 transition-colors" />
                      <div className="flex-1 text-left">
                        <p className="font-semibold text-slate-800 group-hover:text-emerald-700 transition-colors">Platform Telemetry</p>
                        <p className="text-[10px] text-slate-400">System health & latencies</p>
                      </div>
                    </Link>
                  </div>

                  {/* Sign Out Action */}
                  <div className="p-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        handleLogout();
                      }}
                      disabled={isLoggingOut}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer disabled:opacity-50 group"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-4 h-4 text-slate-400 group-hover:text-rose-600 transition-colors"
                      >
                        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                        <polyline points="16 17 21 12 16 7" />
                        <line x1="21" x2="9" y1="12" y2="12" />
                      </svg>
                      <span className="font-semibold">
                        {isLoggingOut ? "Signing out..." : "Sign Out"}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Direct Quick Sign Out Button */}
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-lg border border-slate-200/80 bg-white hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 text-slate-400 flex items-center justify-center transition shadow-2xs cursor-pointer disabled:opacity-50"
              title="Sign Out"
            >
              {isLoggingOut ? (
                <IconRefresh className="w-4 h-4 animate-spin text-rose-600" />
              ) : (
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
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <polyline points="16 17 21 12 16 7" />
                  <line x1="21" x2="9" y1="12" y2="12" />
                </svg>
              )}
            </button>
          </div>
        </header>


        {/* Dynamic Page Body */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>

      {/* ========================================================================= */}
      {/* 3. SLIDE-OVER USER DETAILS DRAWER (Global across all pages)                */}
      {/* ========================================================================= */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
          <div
            className="absolute inset-0 bg-slate-900/20 backdrop-blur-xs transition-opacity"
            onClick={() => setSelectedUser(null)}
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md sm:max-w-lg bg-white shadow-xl border-l border-slate-200 flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200">
              {/* Drawer Header */}
              <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="h-10 w-10 rounded-lg bg-slate-100 text-slate-800 border border-slate-200 flex items-center justify-center font-bold text-sm shrink-0">
                    {getInitials(selectedUser.username, selectedUser.email)}
                  </div>
                  <div className="truncate">
                    <h3 className="font-semibold text-sm text-slate-900 truncate">
                      {selectedUser.username || "Unnamed User"}
                    </h3>
                    <p className="text-xs text-slate-400 truncate font-mono">
                      {selectedUser.email}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide bg-blue-50 text-blue-700 border border-blue-200/60">
                        {selectedUser.role}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium uppercase tracking-wide bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                        {selectedUser.status}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="h-7 w-7 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
                >
                  <IconClose className="w-4 h-4" />
                </button>
              </div>

              {/* Drawer Body Details */}
              <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
                {/* 1. Account Identity */}
                <div className="space-y-2">
                  <h4 className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                    Account Identity
                  </h4>
                  <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">User ID</span>
                      <div className="flex items-center gap-1">
                        <span className="font-mono text-slate-800 font-medium truncate max-w-[180px]">{selectedUser.id}</span>
                        <CopyIconButton
                          text={selectedUser.id}
                          label="User ID"
                          copiedField={copiedField}
                          onCopy={handleCopy}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Contact Phone</span>
                      <span className="font-mono font-medium text-slate-800">
                        {selectedUser.phoneNumber || "None configured"}
                      </span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Member Since</span>
                      <span className="font-medium text-slate-800">
                        {new Date(selectedUser.createdAt).toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Meta WhatsApp Cloud API */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                      WhatsApp Cloud API
                    </h4>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border ${
                        selectedUser.isWhatsAppConnected
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                          : "bg-slate-100 text-slate-500 border-slate-200/60"
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${selectedUser.isWhatsAppConnected ? "bg-emerald-500" : "bg-slate-400"}`} />
                      {selectedUser.isWhatsAppConnected ? "Connected" : "Disconnected"}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">WABA ID</span>
                      {selectedUser.wabaId ? (
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-slate-800 font-medium">{selectedUser.wabaId}</span>
                          <CopyIconButton
                            text={selectedUser.wabaId}
                            label="WABA ID"
                            copiedField={copiedField}
                            onCopy={handleCopy}
                          />
                        </div>
                      ) : (
                        <span className="text-slate-400 font-mono">—</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Phone Number ID</span>
                      {selectedUser.phoneNumberId ? (
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-slate-800 font-medium">{selectedUser.phoneNumberId}</span>
                          <CopyIconButton
                            text={selectedUser.phoneNumberId}
                            label="Phone Number ID"
                            copiedField={copiedField}
                            onCopy={handleCopy}
                          />
                        </div>
                      ) : (
                        <span className="text-slate-400 font-mono">—</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Meta Tier</span>
                      <span className="font-semibold text-slate-800 text-xs">
                        {formatMessagingTier(selectedUser.messageLimitByMeta).badge}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 3. Meta Ads & Marketing API */}
                <div className="space-y-2">
                  <h4 className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                    Meta Ads & CAPI
                  </h4>

                  <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Ad Account ID</span>
                      {selectedUser.adAccountId ? (
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-blue-700 font-medium">{selectedUser.adAccountId}</span>
                          <CopyIconButton
                            text={selectedUser.adAccountId}
                            label="Ad Account ID"
                            copiedField={copiedField}
                            onCopy={handleCopy}
                          />
                        </div>
                      ) : (
                        <span className="text-slate-400 font-mono">Not configured</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Facebook Page ID</span>
                      {selectedUser.facebookPageId ? (
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-slate-800 font-medium">{selectedUser.facebookPageId}</span>
                          <CopyIconButton
                            text={selectedUser.facebookPageId}
                            label="Page ID"
                            copiedField={copiedField}
                            onCopy={handleCopy}
                          />
                        </div>
                      ) : (
                        <span className="text-slate-400 font-mono">Not configured</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Meta Dataset (Pixel)</span>
                      {selectedUser.metaDatasetId ? (
                        <div className="flex items-center gap-1">
                          <span className="font-mono text-slate-800 font-medium">{selectedUser.metaDatasetId}</span>
                          <CopyIconButton
                            text={selectedUser.metaDatasetId}
                            label="Dataset ID"
                            copiedField={copiedField}
                            onCopy={handleCopy}
                          />
                        </div>
                      ) : (
                        <span className="text-slate-400 font-mono">Not configured</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Dedicated Token</span>
                      <span
                        className={`font-medium ${
                          selectedUser.hasMetaAdsToken
                            ? "text-emerald-700"
                            : "text-slate-400"
                        }`}
                      >
                        {selectedUser.hasMetaAdsToken ? "Configured" : "None (uses default)"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* 4. Commerce & Telemetry Metrics */}
                <div className="space-y-2">
                  <h4 className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                    Activity & Features
                  </h4>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="p-3 rounded-lg bg-slate-50/75 border border-slate-200/70">
                      <span className="text-slate-400 block text-[10px] font-medium uppercase">Contacts</span>
                      <span className="text-lg font-bold tracking-tight text-slate-900 mt-0.5 block tabular-nums">
                        {selectedUser.totalContacts.toLocaleString()}
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50/75 border border-slate-200/70">
                      <span className="text-slate-400 block text-[10px] font-medium uppercase">Campaigns</span>
                      <span className="text-lg font-bold tracking-tight text-slate-900 mt-0.5 block tabular-nums">
                        {selectedUser.totalCampaigns.toLocaleString()}
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50/75 border border-slate-200/70">
                      <span className="text-slate-400 block text-[10px] font-medium uppercase">In-Chat Cart</span>
                      <span className="text-xs font-semibold text-slate-800 mt-0.5 block">
                        {selectedUser.isCartEnabled ? "Enabled" : "Disabled"}
                      </span>
                    </div>

                    <div className="p-3 rounded-lg bg-slate-50/75 border border-slate-200/70">
                      <span className="text-slate-400 block text-[10px] font-medium uppercase">Catalog View</span>
                      <span className="text-xs font-semibold text-slate-800 mt-0.5 block">
                        {selectedUser.isCatalogVisible ? "Visible" : "Hidden"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Drawer Footer Actions */}
              <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-3">
                <Link
                  href={`/admin/users/${selectedUser.id}`}
                  onClick={() => setSelectedUser(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#008069] hover:bg-[#006a57] text-white font-medium text-xs transition cursor-pointer shadow-2xs"
                >
                  <span>Full Profile & Campaigns</span>
                  <IconArrowRight className="w-3.5 h-3.5" />
                </Link>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const dump = JSON.stringify(selectedUser, null, 2);
                      navigator.clipboard.writeText(dump);
                      showToast("User JSON copied to clipboard!");
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition cursor-pointer shadow-2xs"
                  >
                    Copy JSON
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
