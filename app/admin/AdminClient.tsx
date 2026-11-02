"use client";

import React, { useState, useEffect, useTransition, useMemo } from "react";
import Link from "next/link";
import { useAdminStore } from "@/lib/store/useAdminStore";
import { type SessionUser } from "@/lib/auth";
import { logoutUser } from "@/lib/auth-actions";
import { type AdminUserDetails } from "@/lib/db/queries/users";
import { formatMessagingTier } from "@/lib/meta/constants";

interface AdminClientProps {
  initialUser: SessionUser;
  initialUsers: AdminUserDetails[];
}

type AdminTab = "overview" | "users" | "connections" | "telemetry" | "settings";

/* ========================================================================= */
/* Reusable Enterprise Inline SVG Icons & Micro-Components                  */
/* ========================================================================= */

function IconShield({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function IconUsers({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function IconCheckCircle({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </svg>
  );
}

function IconMessageSquare({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

function IconMegaphone({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m3 11 18-5v12L3 14v-3z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </svg>
  );
}

function IconCopy({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

function IconCheck({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function IconRefresh({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 21h5v-5" />
    </svg>
  );
}

function IconSearch({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function IconArrowRight({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function IconExternalLink({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M15 3h6v6" />
      <path d="M10 14 21 3" />
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    </svg>
  );
}

function IconReset({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

function IconActivity({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
    </svg>
  );
}

function IconServer({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <rect width="20" height="8" x="2" y="2" rx="2" ry="2" />
      <rect width="20" height="8" x="2" y="14" rx="2" ry="2" />
      <line x1="6" x2="6.01" y1="6" y2="6" />
      <line x1="6" x2="6.01" y1="18" y2="18" />
    </svg>
  );
}

function IconClose({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

function CopyIconButton({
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

export default function AdminClient({
  initialUser,
  initialUsers = [],
}: AdminClientProps) {
  const { setUser, clearUser } = useAdminStore();
  const [isLoggingOut, startLogoutTransition] = useTransition();

  // Navigation & Layout state
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Users data & live refresh state
  const [usersList, setUsersList] = useState<AdminUserDetails[]>(initialUsers);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedWhatsAppStatus, setSelectedWhatsAppStatus] = useState<string>("all");

  // Selected User Modal / Drawer
  const [selectedUser, setSelectedUser] = useState<AdminUserDetails | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Notification Toast
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 3000);
  };

  useEffect(() => {
    setUser(initialUser);
  }, [initialUser, setUser]);

  // Close modal on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (selectedUser) setSelectedUser(null);
        if (isMobileSidebarOpen) setIsMobileSidebarOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [selectedUser, isMobileSidebarOpen]);

  const handleLogout = () => {
    startLogoutTransition(async () => {
      clearUser();
      await logoutUser();
    });
  };

  // Live Refresh from API
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/admin/users");
      if (!res.ok) throw new Error("Failed to load users");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setUsersList(json.data);
        showToast("Platform data refreshed successfully.");
      } else {
        throw new Error(json.error || "Invalid response");
      }
    } catch (err) {
      console.error("Refresh error:", err);
      showToast("Failed to refresh platform data.", "error");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    showToast(`Copied ${fieldName} to clipboard!`);
    setTimeout(() => setCopiedField(null), 2500);
  };

  // Avatar initials helper
  const getInitials = (username?: string | null, email?: string) => {
    if (username && username.trim()) {
      const parts = username.trim().split(/\s+/);
      if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
      }
      return username.slice(0, 2).toUpperCase();
    }
    return email ? email.slice(0, 2).toUpperCase() : "AD";
  };

  // KPI Metrics calculations
  const metrics = useMemo(() => {
    const total = usersList.length;
    const active = usersList.filter((u) => u.status === "active").length;
    const business = usersList.filter((u) => u.role === "business").length;
    const connected = usersList.filter((u) => u.isWhatsAppConnected).length;
    const withMetaAds = usersList.filter((u) => u.hasMetaAdsToken || u.adAccountId).length;
    const totalContacts = usersList.reduce((sum, u) => sum + (u.totalContacts || 0), 0);
    const totalCampaigns = usersList.reduce((sum, u) => sum + (u.totalCampaigns || 0), 0);
    const connectionRate = total > 0 ? Math.round((connected / total) * 100) : 0;

    return {
      total,
      active,
      business,
      connected,
      withMetaAds,
      totalContacts,
      totalCampaigns,
      connectionRate,
    };
  }, [usersList]);

  // Filtered Users List
  const filteredUsers = useMemo(() => {
    return usersList.filter((u) => {
      // Search matching across username, email, phone, id, wabaId
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = u.username?.toLowerCase().includes(q);
        const matchesEmail = u.email?.toLowerCase().includes(q);
        const matchesPhone = u.phoneNumber?.toLowerCase().includes(q);
        const matchesId = u.id?.toLowerCase().includes(q);
        const matchesWaba = u.wabaId?.toLowerCase().includes(q);
        const matchesAdAccount = u.adAccountId?.toLowerCase().includes(q);

        if (!matchesName && !matchesEmail && !matchesPhone && !matchesId && !matchesWaba && !matchesAdAccount) {
          return false;
        }
      }

      // Role filter
      if (selectedRole !== "all" && u.role !== selectedRole) {
        return false;
      }

      // Status filter
      if (selectedStatus !== "all" && u.status !== selectedStatus) {
        return false;
      }

      // WhatsApp status filter
      if (selectedWhatsAppStatus === "connected" && !u.isWhatsAppConnected) {
        return false;
      }
      if (selectedWhatsAppStatus === "disconnected" && u.isWhatsAppConnected) {
        return false;
      }

      return true;
    });
  }, [usersList, searchQuery, selectedRole, selectedStatus, selectedWhatsAppStatus]);

  // Navigation definitions
  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: string | number }[] = [
    {
      id: "overview",
      label: "Overview",
      icon: (
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 shrink-0">
          <rect width="7" height="9" x="3" y="3" rx="1" />
          <rect width="7" height="5" x="14" y="3" rx="1" />
          <rect width="7" height="9" x="14" y="12" rx="1" />
          <rect width="7" height="5" x="3" y="16" rx="1" />
        </svg>
      ),
    },
    {
      id: "users",
      label: "User Directory",
      badge: usersList.length,
      icon: <IconUsers className="w-4 h-4 shrink-0" />,
    },
    {
      id: "connections",
      label: "WABA & Meta Ads",
      badge: metrics.connected,
      icon: <IconMessageSquare className="w-4 h-4 shrink-0" />,
    },
    {
      id: "telemetry",
      label: "Platform Telemetry",
      icon: <IconActivity className="w-4 h-4 shrink-0" />,
    },
    {
      id: "settings",
      label: "System Status",
      icon: <IconServer className="w-4 h-4 shrink-0" />,
    },
  ];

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
          isSidebarCollapsed ? "w-20" : "w-64"
        } ${
          isMobileSidebarOpen
            ? "translate-x-0"
            : "-translate-x-full lg:translate-x-0"
        }`}
      >
        {/* Top Branding */}
        <div>
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100">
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

            {/* Desktop Collapse Toggle */}
            <button
              type="button"
              onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
              className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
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
                className={`w-4 h-4 transition-transform ${isSidebarCollapsed ? "rotate-180" : ""}`}
              >
                <path d="m15 18-6-6 6-6" />
              </svg>
            </button>
          </div>

          {/* Nav Items List */}
          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setIsMobileSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    isActive
                      ? "bg-slate-100 text-slate-900 font-semibold shadow-2xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  } ${isSidebarCollapsed ? "justify-center" : ""}`}
                  title={isSidebarCollapsed ? item.label : undefined}
                >
                  <span className={isActive ? "text-slate-900" : "text-slate-400"}>
                    {item.icon}
                  </span>
                  {!isSidebarCollapsed && (
                    <span className="flex-1 text-left truncate">{item.label}</span>
                  )}
                  {!isSidebarCollapsed && item.badge !== undefined && (
                    <span
                      className={`text-[10px] font-mono font-medium px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Section: Portal Link & Admin Profile */}
        <div className="p-3 border-t border-slate-100 space-y-2">
          {/* Switch to Regular User/Business Portal */}
          <Link
            href="/"
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition shadow-2xs ${
              isSidebarCollapsed ? "justify-center" : ""
            }`}
            title="Open WhatsApp Portal dashboard"
          >
            <IconExternalLink className="w-3.5 h-3.5 text-slate-500 shrink-0" />
            {!isSidebarCollapsed && <span className="truncate">Client Portal View</span>}
          </Link>

          {/* Admin User Info & Logout */}
          <div className="pt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 overflow-hidden">
              <div className="h-7 w-7 shrink-0 rounded-full bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center text-[11px] font-semibold">
                {getInitials(initialUser.username, initialUser.email)}
              </div>
              {!isSidebarCollapsed && (
                <div className="truncate">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {initialUser.username || "Admin"}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    {initialUser.email}
                  </p>
                </div>
              )}
            </div>

            {/* Logout Icon Button */}
            <button
              type="button"
              onClick={handleLogout}
              disabled={isLoggingOut}
              className="h-7 w-7 shrink-0 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 flex items-center justify-center transition cursor-pointer disabled:opacity-50"
              title="Sign Out"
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
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" x2="9" y1="12" y2="12" />
              </svg>
            </button>
          </div>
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
                  {activeTab === "overview" && "Platform Overview"}
                  {activeTab === "users" && "User Directory"}
                  {activeTab === "connections" && "WABA & Meta Ads"}
                  {activeTab === "telemetry" && "Platform Telemetry"}
                  {activeTab === "settings" && "System Status"}
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                DigitalDose Administration Workspace
              </p>
            </div>
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition shadow-2xs cursor-pointer disabled:opacity-50"
            >
              <IconRefresh className={`w-3.5 h-3.5 text-slate-500 ${isRefreshing ? "animate-spin text-emerald-600" : ""}`} />
              <span>{isRefreshing ? "Syncing..." : "Sync Data"}</span>
            </button>
          </div>
        </header>

        {/* Dynamic Tab Body Container */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* ========================================================================= */}
          {/* TAB 1: OVERVIEW DASHBOARD                                                 */}
          {/* ========================================================================= */}
          {activeTab === "overview" && (
            <div className="space-y-6 animate-in fade-in-50 duration-200">
              {/* Executive Summary Card (Light, Premium Theme) */}
              <div className="p-6 sm:p-7 rounded-xl bg-white border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Operations Console
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900">
                    Welcome back, {initialUser.username || "Admin"}
                  </h2>
                  <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
                    Monitor tenant registrations, inspect WhatsApp Cloud API connections, review Click to WhatsApp ad credentials, and verify platform telemetry in real time.
                  </p>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveTab("users")}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer shadow-2xs"
                  >
                    View All Users
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("connections")}
                    className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer border border-slate-200 shadow-2xs"
                  >
                    WABA Integrations
                  </button>
                </div>
              </div>

              {/* 4 Primary Metric Tiles */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Total Users */}
                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Total Accounts
                    </span>
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-slate-50 border border-slate-200/60 text-slate-600">
                      <IconUsers className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {metrics.total}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      registered
                    </span>
                  </div>
                </div>

                {/* Active Users */}
                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Active Users
                    </span>
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-emerald-50 border border-emerald-200/60 text-emerald-700">
                      <IconCheckCircle className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {metrics.active}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                      {metrics.total > 0 ? `${Math.round((metrics.active / metrics.total) * 100)}%` : "0%"}
                    </span>
                  </div>
                </div>

                {/* Connected WABA */}
                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      WhatsApp Connected
                    </span>
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-emerald-50 border border-emerald-200/60 text-emerald-700">
                      <IconMessageSquare className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {metrics.connected}
                    </span>
                    <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                      {metrics.connectionRate}% rate
                    </span>
                  </div>
                </div>

                {/* Meta Ads Configured */}
                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                      Meta Ads Active
                    </span>
                    <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-blue-50 border border-blue-200/60 text-blue-700">
                      <IconMegaphone className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {metrics.withMetaAds}
                    </span>
                    <span className="text-xs text-slate-400 font-medium">
                      businesses
                    </span>
                  </div>
                </div>
              </div>

              {/* Middle Section: Platform Health & Quick Directory */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* System Infrastructure Health */}
                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                      System Services Health
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                      </span>
                      Operational
                    </span>
                  </div>

                  <div className="space-y-2 pt-1">
                    {[
                      { name: "Meta Graph API", status: "v26.0 Connected", code: "graph.facebook.com" },
                      { name: "PostgreSQL Database", status: "Pooler Active", code: "Port 6543" },
                      { name: "BullMQ Queue Engine", status: "Concurrency 5", code: "Redis ioredis" },
                      { name: "Webhook Ingestion", status: "Signature Verified", code: "/api/whatsapp/webhook" },
                    ].map((svc) => (
                      <div
                        key={svc.name}
                        className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60 text-xs"
                      >
                        <div>
                          <p className="font-medium text-slate-800">{svc.name}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{svc.code}</p>
                        </div>
                        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-white border border-slate-200/80 text-emerald-700 font-mono">
                          {svc.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Recently Registered Accounts (Last 5) */}
                <div className="lg:col-span-2 p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
                        Recent Registrations
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        Latest accounts onboarded to the platform
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("users")}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition"
                    >
                      <span>View all</span>
                      <IconArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100">
                    {usersList.slice(0, 5).map((user) => (
                      <div
                        key={user.id}
                        className="py-2.5 flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3 overflow-hidden">
                          <div className="h-8 w-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center text-xs font-semibold shrink-0">
                            {getInitials(user.username, user.email)}
                          </div>
                          <div className="truncate">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {user.username || "Unnamed User"}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate font-mono">
                              {user.email}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${
                              user.isWhatsAppConnected
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                                : "bg-slate-100 text-slate-500 border border-slate-200/60"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${user.isWhatsAppConnected ? "bg-emerald-500" : "bg-slate-400"}`} />
                            {user.isWhatsAppConnected ? "WABA Linked" : "Not Linked"}
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedUser(user)}
                            className="px-2.5 py-1 rounded-md border border-slate-200/80 hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer shadow-2xs"
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 2: USER DIRECTORY                                                     */}
          {/* ========================================================================= */}
          {activeTab === "users" && (
            <div className="space-y-4 animate-in fade-in-50 duration-200">
              {/* Search & Filter Toolbar */}
              <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  {/* Search Input */}
                  <div className="flex-1 relative">
                    <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search by name, email, phone, user ID, or WABA ID..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium placeholder:text-slate-400 outline-hidden focus:bg-white focus:ring-1 focus:ring-slate-400 focus:border-slate-400 transition"
                    />
                  </div>

                  {/* Role Filter */}
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    className="px-2.5 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-hidden focus:bg-white cursor-pointer"
                  >
                    <option value="all">All Roles</option>
                    <option value="business">Business</option>
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                  </select>

                  {/* Status Filter */}
                  <select
                    value={selectedStatus}
                    onChange={(e) => setSelectedStatus(e.target.value)}
                    className="px-2.5 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-hidden focus:bg-white cursor-pointer"
                  >
                    <option value="all">All Statuses</option>
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>

                  {/* WhatsApp Status Filter */}
                  <select
                    value={selectedWhatsAppStatus}
                    onChange={(e) => setSelectedWhatsAppStatus(e.target.value)}
                    className="px-2.5 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-hidden focus:bg-white cursor-pointer"
                  >
                    <option value="all">All WABA States</option>
                    <option value="connected">Connected Only</option>
                    <option value="disconnected">Not Connected</option>
                  </select>

                  {/* Clear Filters */}
                  {(searchQuery || selectedRole !== "all" || selectedStatus !== "all" || selectedWhatsAppStatus !== "all") && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedRole("all");
                        setSelectedStatus("all");
                        setSelectedWhatsAppStatus("all");
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer shrink-0 border border-slate-200/80"
                    >
                      <IconReset className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
                  <span>
                    Showing <strong className="font-semibold text-slate-800">{filteredUsers.length}</strong> of <strong className="font-semibold text-slate-800">{usersList.length}</strong> accounts
                  </span>
                </div>
              </div>

              {/* Users Table */}
              <div className="rounded-xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Account</th>
                        <th className="px-4 py-3">Role & Status</th>
                        <th className="px-4 py-3">WhatsApp WABA</th>
                        <th className="px-4 py-3">Meta Ads</th>
                        <th className="px-4 py-3">Contacts / Campaigns</th>
                        <th className="px-4 py-3">Created</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredUsers.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                            No accounts match your current filters.
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => (
                          <tr
                            key={u.id}
                            className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                            onClick={() => setSelectedUser(u)}
                          >
                            {/* User Identity */}
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center font-semibold text-xs shrink-0">
                                  {getInitials(u.username, u.email)}
                                </div>
                                <div className="truncate max-w-[200px]">
                                  <span className="font-semibold text-slate-900 block truncate">
                                    {u.username || "—"}
                                  </span>
                                  <span className="text-[11px] text-slate-400 block truncate font-mono">
                                    {u.email}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Role / Status */}
                            <td className="px-4 py-3">
                              <div className="flex flex-col gap-1 items-start">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-medium tracking-wide uppercase ${
                                    u.role === "admin"
                                      ? "bg-purple-50 text-purple-700 border border-purple-200/60"
                                      : u.role === "business"
                                      ? "bg-blue-50 text-blue-700 border border-blue-200/60"
                                      : "bg-slate-100 text-slate-700 border border-slate-200/60"
                                  }`}
                                >
                                  {u.role}
                                </span>
                                <span className="inline-flex items-center gap-1.5 text-[10px] font-medium text-slate-500">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      u.status === "active" ? "bg-emerald-500" : "bg-slate-300"
                                    }`}
                                  />
                                  {u.status}
                                </span>
                              </div>
                            </td>

                            {/* WhatsApp WABA */}
                            <td className="px-4 py-3">
                              {u.isWhatsAppConnected ? (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 text-emerald-700 font-medium text-[11px]">
                                    <IconCheck className="w-3 h-3 text-emerald-600" />
                                    <span>Connected</span>
                                  </span>
                                  <span className="text-[10px] text-slate-500 font-mono block truncate max-w-[130px] bg-slate-100/70 px-1 py-0.5 rounded border border-slate-200/40">
                                    {u.phoneNumberId || u.wabaId}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-slate-400 text-[11px]">
                                  Not linked
                                </span>
                              )}
                            </td>

                            {/* Meta Ads */}
                            <td className="px-4 py-3">
                              {u.adAccountId ? (
                                <div className="space-y-0.5">
                                  <span className="inline-flex items-center gap-1 text-blue-700 font-medium text-[11px]">
                                    <IconMegaphone className="w-3 h-3 text-blue-600" />
                                    <span className="font-mono">{u.adAccountId.startsWith("act_") ? u.adAccountId : `act_${u.adAccountId}`}</span>
                                  </span>
                                  {u.facebookPageId && (
                                    <span className="text-[10px] text-slate-400 block truncate max-w-[120px] font-mono">
                                      Page: {u.facebookPageId}
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400 text-[11px]">
                                  None
                                </span>
                              )}
                            </td>

                            {/* Usage Stats */}
                            <td className="px-4 py-3">
                              <div className="text-[11px] text-slate-700 font-medium space-y-0.5">
                                <span className="tabular-nums">{u.totalContacts.toLocaleString()} contacts</span>
                                <span className="text-slate-400 text-[10px] block tabular-nums">
                                  {u.totalCampaigns.toLocaleString()} campaigns
                                </span>
                              </div>
                            </td>

                            {/* Registered */}
                            <td className="px-4 py-3 text-slate-500 text-[11px] whitespace-nowrap">
                              {new Date(u.createdAt).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </td>

                            {/* Actions */}
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedUser(u);
                                }}
                                className="px-2.5 py-1 rounded-md border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition cursor-pointer shadow-2xs"
                              >
                                View Details
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 3: WABA & META ADS INTEGRATION VIEW                                   */}
          {/* ========================================================================= */}
          {activeTab === "connections" && (
            <div className="space-y-4 animate-in fade-in-50 duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block mb-1">
                    Connected WhatsApp Numbers
                  </span>
                  <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {metrics.connected}
                  </span>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Active Phone Number & WABA IDs
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block mb-1">
                    Meta Marketing API Tenants
                  </span>
                  <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {metrics.withMetaAds}
                  </span>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Configured for Click-to-WhatsApp ads
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
                  <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block mb-1">
                    Platform Adoption Rate
                  </span>
                  <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {metrics.connectionRate}%
                  </span>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Of tenants connected to WhatsApp Cloud API
                  </p>
                </div>
              </div>

              {/* Connections Detail Table */}
              <div className="rounded-xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
                <div className="p-4 border-b border-slate-100">
                  <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-900">
                    Tenant WhatsApp & Meta Cloud Credentials
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Live credential bindings and commerce visibility settings
                  </p>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Business User</th>
                        <th className="px-4 py-3">WABA ID</th>
                        <th className="px-4 py-3">Phone Number ID</th>
                        <th className="px-4 py-3">Ad Account ID</th>
                        <th className="px-4 py-3">Facebook Page ID</th>
                        <th className="px-4 py-3">Commerce Settings</th>
                        <th className="px-4 py-3 text-right">Inspect</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {usersList
                        .filter((u) => u.isWhatsAppConnected || u.adAccountId)
                        .map((u) => (
                          <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="px-4 py-3">
                              <span className="font-semibold text-slate-900 block truncate">
                                {u.username || u.email}
                              </span>
                              <span className="text-[11px] text-slate-400 block truncate font-mono">
                                {u.email}
                              </span>
                            </td>

                            <td className="px-4 py-3 font-mono text-[11px]">
                              {u.wabaId ? (
                                <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200/60 px-1.5 py-0.5 rounded">
                                  <span className="text-slate-700">{u.wabaId}</span>
                                  <CopyIconButton
                                    text={u.wabaId}
                                    label={`WABA-${u.id}`}
                                    copiedField={copiedField}
                                    onCopy={handleCopy}
                                  />
                                </div>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>

                            <td className="px-4 py-3 font-mono text-[11px]">
                              {u.phoneNumberId ? (
                                <div className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200/60 px-1.5 py-0.5 rounded">
                                  <span className="text-slate-700">{u.phoneNumberId}</span>
                                  <CopyIconButton
                                    text={u.phoneNumberId}
                                    label={`Phone-${u.id}`}
                                    copiedField={copiedField}
                                    onCopy={handleCopy}
                                    />
                                </div>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>

                            <td className="px-4 py-3 font-mono text-[11px]">
                              {u.adAccountId ? (
                                <span className="text-blue-700 font-medium">
                                  {u.adAccountId}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>

                            <td className="px-4 py-3 font-mono text-[11px]">
                              {u.facebookPageId ? (
                                <span className="text-slate-700">
                                  {u.facebookPageId}
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>

                            <td className="px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                    u.isCartEnabled
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                                      : "bg-slate-50 text-slate-400 border-slate-200/60"
                                  }`}
                                >
                                  Cart: {u.isCartEnabled ? "ON" : "OFF"}
                                </span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[10px] font-medium border ${
                                    u.isCatalogVisible
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                                      : "bg-slate-50 text-slate-400 border-slate-200/60"
                                  }`}
                                >
                                  Catalog: {u.isCatalogVisible ? "ON" : "OFF"}
                                </span>
                              </div>
                            </td>

                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => setSelectedUser(u)}
                                className="px-2.5 py-1 rounded-md border border-slate-200/80 hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer shadow-2xs"
                              >
                                View
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 4: PLATFORM TELEMETRY                                                 */}
          {/* ========================================================================= */}
          {activeTab === "telemetry" && (
            <div className="space-y-4 animate-in fade-in-50 duration-200">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-2">
                  <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
                    Total Audience Reach
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {metrics.totalContacts.toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-400">contacts</span>
                  </div>
                  <p className="text-xs text-slate-500 pt-1 leading-relaxed">
                    Aggregate customer telephone records stored across all tenant databases.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-2">
                  <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
                    Broadcast Campaigns
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {metrics.totalCampaigns.toLocaleString()}
                    </span>
                    <span className="text-xs text-slate-400">campaigns</span>
                  </div>
                  <p className="text-xs text-slate-500 pt-1 leading-relaxed">
                    Total template marketing and transactional campaigns executed.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-2">
                  <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider block">
                    Avg. Density / Tenant
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {metrics.business > 0
                        ? Math.round(metrics.totalContacts / metrics.business)
                        : 0}
                    </span>
                    <span className="text-xs text-slate-400">contacts/business</span>
                  </div>
                  <p className="text-xs text-slate-500 pt-1 leading-relaxed">
                    Average contact list volume per registered business workspace.
                  </p>
                </div>
              </div>

              {/* Role Distribution Summary */}
              <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
                <h3 className="font-semibold text-xs uppercase tracking-wider text-slate-900">
                  Tenant Role Distribution
                </h3>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-4 rounded-lg bg-blue-50/50 border border-blue-200/50">
                    <span className="text-xs font-semibold text-blue-700 block">Business</span>
                    <span className="text-2xl font-bold tracking-tight text-slate-900 mt-1 block tabular-nums">
                      {usersList.filter((u) => u.role === "business").length}
                    </span>
                  </div>
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/60">
                    <span className="text-xs font-semibold text-slate-700 block">Agents & Users</span>
                    <span className="text-2xl font-bold tracking-tight text-slate-900 mt-1 block tabular-nums">
                      {usersList.filter((u) => u.role === "user").length}
                    </span>
                  </div>
                  <div className="p-4 rounded-lg bg-purple-50/50 border border-purple-200/50">
                    <span className="text-xs font-semibold text-purple-700 block">Super Admins</span>
                    <span className="text-2xl font-bold tracking-tight text-slate-900 mt-1 block tabular-nums">
                      {usersList.filter((u) => u.role === "admin").length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ========================================================================= */}
          {/* TAB 5: SYSTEM & ENVIRONMENT STATUS                                        */}
          {/* ========================================================================= */}
          {activeTab === "settings" && (
            <div className="space-y-4 animate-in fade-in-50 duration-200">
              <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-5">
                <div>
                  <h3 className="font-semibold text-sm text-slate-900">
                    Platform Environment & Architecture
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Core runtime engine parameters and service integration states
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-1">
                    <span className="font-semibold text-slate-500 block text-[11px]">Runtime Engine</span>
                    <span className="font-semibold text-slate-900 block">Next.js 16.3.3 / Bun 1.3.5</span>
                    <span className="text-slate-400 text-[11px] block">React 19.2.8 with React Server Components</span>
                  </div>

                  <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-1">
                    <span className="font-semibold text-slate-500 block text-[11px]">Meta Graph API Version</span>
                    <span className="font-semibold text-slate-900 block">v26.0 (Production Stable)</span>
                    <span className="text-slate-400 text-[11px] block">WhatsApp Cloud API & Marketing API</span>
                  </div>

                  <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-1">
                    <span className="font-semibold text-slate-500 block text-[11px]">Database Layer</span>
                    <span className="font-semibold text-slate-900 block">PostgreSQL 15+ / Supabase Pooler</span>
                    <span className="text-slate-400 text-[11px] block">Drizzle ORM v1.0.0-rc.4 Typed Schemas</span>
                  </div>

                  <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-1">
                    <span className="font-semibold text-slate-500 block text-[11px]">Background Queues</span>
                    <span className="font-semibold text-slate-900 block">BullMQ v5.41.6 + Redis v7</span>
                    <span className="text-slate-400 text-[11px] block">Socket.io Multi-Instance Pub/Sub</span>
                  </div>
                </div>

                {/* Active Session Info */}
                <div className="pt-4 border-t border-slate-100">
                  <span className="text-xs font-semibold text-slate-900 block mb-2">
                    Current Super Admin Session
                  </span>
                  <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 font-mono text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-slate-800 font-semibold">Email: {initialUser.email}</p>
                      <p className="text-slate-500 text-[11px] mt-0.5">Session ID: {initialUser.id}</p>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 font-sans font-medium text-[11px] border border-emerald-200/70 self-start sm:self-auto">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      Privileged Session Active
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ========================================================================= */}
      {/* 3. SLIDE-OVER USER DETAILS DRAWER                                          */}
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
                <button
                  type="button"
                  onClick={() => {
                    const dump = JSON.stringify(selectedUser, null, 2);
                    navigator.clipboard.writeText(dump);
                    showToast("User JSON copied to clipboard!");
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition cursor-pointer shadow-2xs"
                >
                  Copy JSON Record
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="px-3.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-700 font-medium text-xs transition cursor-pointer shadow-2xs"
                >
                  Close Drawer
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
