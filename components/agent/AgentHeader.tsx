"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutUser } from "@/lib/auth-actions";
import { type Agent } from "@/lib/db/schema/agents";

export interface AgentHeaderProps {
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
}

export default function AgentHeader({ agent, tenant }: AgentHeaderProps) {
  const pathname = usePathname();
  const [isLoggingOut, startLogoutTransition] = useTransition();
  const [agentStatus, setAgentStatus] = useState<"online" | "away">("online");

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  const handleLogout = () => {
    startLogoutTransition(async () => {
      await logoutUser();
    });
  };

  const agentInitial = agent.name ? agent.name.charAt(0).toUpperCase() : "A";

  const navTabs = [
    {
      id: "dashboard",
      label: "Dashboard",
      href: "/agent",
      allowed: true,
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="w-4 h-4 shrink-0"
        >
          <path
            fillRule="evenodd"
            d="M9.293 2.293a1 1 0 011.414 0l7 7A1 1 0 0117 11h-1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-3a1 1 0 00-1-1H9a1 1 0 00-1 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-6H3a1 1 0 01-.707-1.707l7-7z"
            clipRule="evenodd"
          />
        </svg>
      ),
    },
    {
      id: "chats",
      label: "Live Chats",
      href: "/agent/chats",
      allowed: permissions.includes("live_chats"),
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="w-4 h-4 shrink-0"
        >
          <path
            fillRule="evenodd"
            d="M10 2c-4.418 0-8 3.134-8 7 0 1.76.743 3.37 1.97 4.6-.097 1.016-.417 2.13-1.137 3.125a.75.75 0 00.772 1.18c2.083-.414 3.708-1.398 4.706-2.128.536.143 1.104.223 1.689.223 4.418 0 8-3.134 8-7s-3.582-7-8-7z"
            clipRule="evenodd"
          />
        </svg>
      ),
    },
    {
      id: "contacts",
      label: "Contacts",
      href: "/agent/contacts",
      allowed: permissions.includes("contacts"),
      icon: (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 20 20"
          fill="currentColor"
          className="w-4 h-4 shrink-0"
        >
          <path d="M7 8a3 3 0 100-6 3 3 0 000 6zM14.5 9a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM1.615 16.428a1.224 1.224 0 01-.569-1.175 6.002 6.002 0 0111.908 0c.058.467-.172.92-.57 1.174A9.953 9.953 0 017 18a9.953 9.953 0 01-5.385-1.572zM14.5 16h-.106c.07-.297.088-.611.048-.933a7.47 7.47 0 00-1.588-3.755 4.502 4.502 0 015.874 2.636.818.818 0 01-.36.98A7.464 7.464 0 0114.5 16z" />
        </svg>
      ),
    },
    {
      id: "campaigns",
      label: "Campaigns",
      href: "/agent/campaigns",
      allowed: permissions.includes("campaigns"),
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
      allowed: permissions.includes("templates"),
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
          <rect width="18" height="18" x="3" y="3" rx="2" />
          <path d="M3 9h18" />
          <path d="M9 21V9" />
        </svg>
      ),
    },
    {
      id: "media",
      label: "Media",
      href: "/agent/media",
      allowed: permissions.includes("medias"),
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
          <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
        </svg>
      ),
    },
    {
      id: "flows",
      label: "Flows",
      href: "/agent/flows",
      allowed: permissions.includes("flows"),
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
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand & Badge */}
        <div className="flex items-center gap-3 shrink-0">
          <Link href="/agent" className="flex items-center gap-2.5 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-md shadow-emerald-600/20 group-hover:scale-105 transition-transform">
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
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <line x1="19" y1="8" x2="19" y2="14" />
                <line x1="22" y1="11" x2="16" y2="11" />
              </svg>
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-base text-slate-900 tracking-tight leading-tight">
                  Agent Workspace
                </span>
                <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Agent
                </span>
              </div>
              <p className="text-[10px] text-slate-500 hidden sm:block truncate max-w-[200px]">
                Serving:{" "}
                <span className="font-semibold text-slate-700">
                  {tenant?.username || tenant?.email || "Tenant"}
                </span>
              </p>
            </div>
          </Link>
        </div>

        {/* Center: Navigation Tabs */}
        <nav className="hidden md:flex items-center gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/80">
          {navTabs.map((tab) => {
            const isActive =
              tab.href === "/agent"
                ? pathname === "/agent"
                : pathname?.startsWith(tab.href);

            if (!tab.allowed) {
              return (
                <div
                  key={tab.id}
                  title={`Disabled: You do not have permission for ${tab.label}`}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-400/80 opacity-60 cursor-not-allowed select-none bg-slate-50 border border-transparent"
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-3 h-3 text-slate-400 shrink-0 ml-0.5"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              );
            }

            return (
              <Link
                key={tab.id}
                href={tab.href}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-white text-emerald-800 shadow-xs shadow-slate-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right Controls: Availability, WhatsApp Pill & Logout */}
        <div className="flex items-center gap-2.5 shrink-0">
          {/* Availability Pill */}
          <button
            type="button"
            onClick={() =>
              setAgentStatus((prev) => (prev === "online" ? "away" : "online"))
            }
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            title="Click to toggle status"
          >
            <span
              className={`h-2 w-2 rounded-full ${
                agentStatus === "online"
                  ? "bg-emerald-500 animate-pulse"
                  : "bg-amber-400"
              }`}
            />
            <span className="capitalize">{agentStatus}</span>
          </button>

          {/* WhatsApp Status Pill */}
          {tenant?.isWhatsAppConnected ? (
            <div className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span>WABA Online</span>
            </div>
          ) : (
            <div className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 border border-slate-200 text-slate-500">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
              <span>WABA Offline</span>
            </div>
          )}

          {/* Agent Avatar */}
          <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
            <div className="h-8 w-8 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white font-bold flex items-center justify-center text-xs shadow-2xs">
              {agentInitial}
            </div>
            <div className="hidden xl:flex flex-col text-left">
              <span className="text-xs font-semibold text-slate-900 leading-tight">
                {agent.name}
              </span>
              <span className="text-[10px] text-slate-500 leading-tight">
                Agent
              </span>
            </div>
          </div>

          {/* Logout Button */}
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-all shadow-2xs cursor-pointer disabled:opacity-50"
            title="Sign Out"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-slate-400 group-hover:text-red-600"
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
        </div>
      </div>

      {/* Mobile Sub-Navigation Bar */}
      <div className="md:hidden flex items-center gap-1.5 overflow-x-auto border-t border-slate-100 px-3 py-2 bg-slate-50/90 no-scrollbar">
        {navTabs.map((tab) => {
          const isActive =
            tab.href === "/agent"
              ? pathname === "/agent"
              : pathname?.startsWith(tab.href);

          if (!tab.allowed) {
            return (
              <div
                key={tab.id}
                className="flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold text-slate-400 opacity-50 shrink-0 select-none cursor-not-allowed"
              >
                {tab.icon}
                <span>{tab.label}</span>
              </div>
            );
          }

          return (
            <Link
              key={tab.id}
              href={tab.href}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold shrink-0 transition-all ${
                isActive
                  ? "bg-white text-emerald-800 shadow-xs border border-slate-200/80"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </header>
  );
}
