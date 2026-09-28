"use client";

import React, { useState, useEffect, useCallback } from "react";
import { usePathname } from "next/navigation";
import { type SessionUser } from "@/lib/auth";
import { type Agent } from "@/lib/db/schema/agents";
import AgentSidebar from "./AgentSidebar";
import AgentNavbar from "./AgentNavbar";

export interface AgentLayoutClientProps {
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
  children: React.ReactNode;
}

export default function AgentLayoutClient({
  user,
  agent,
  tenant,
  children,
}: AgentLayoutClientProps) {
  const pathname = usePathname();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);

  // Restore collapsed preference from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("agent_sidebar_collapsed");
      if (saved !== null) {
        setIsSidebarCollapsed(saved === "true");
      }
    } catch {}
  }, []);

  const handleToggleCollapse = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("agent_sidebar_collapsed", String(next));
      } catch {}
      return next;
    });
  }, []);

  // Determine if this route requires full-height no-padding container
  // e.g. /agent/chats or /agent/flows/[id] (canvas)
  const isNoPaddingRoute =
    pathname === "/agent/chats" ||
    Boolean(pathname?.startsWith("/agent/flows/") && pathname !== "/agent/flows");

  return (
    <div
      className={`min-h-screen flex bg-slate-50 text-slate-900 selection:bg-emerald-500 selection:text-white ${
        isNoPaddingRoute ? "h-screen max-h-screen overflow-hidden" : ""
      }`}
    >
      {/* Dedicated Agent Sidebar */}
      <AgentSidebar
        agent={agent}
        tenant={tenant}
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Navbar */}
        <AgentNavbar
          agent={agent}
          tenant={tenant}
          onMenuClick={() => setIsMobileMenuOpen(true)}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleCollapse={handleToggleCollapse}
        />

        {/* Page Content */}
        <main
          className={`flex-1 ${
            isNoPaddingRoute
              ? "p-0 h-[calc(100vh-4rem)] min-h-0 flex flex-col overflow-hidden"
              : "p-4 sm:p-6 lg:p-8 space-y-6 overflow-y-auto"
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
