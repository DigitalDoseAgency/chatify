"use client";

import React from "react";
import Link from "next/link";
import {
  useAdmin,
} from "@/components/admin/AdminContext";
import {
  IconUsers,
  IconCheckCircle,
  IconMessageSquare,
  IconMegaphone,
  IconArrowRight,
  IconSettings,
  getInitials,
} from "@/components/admin/AdminShell";
import AdminOverviewCharts from "@/components/admin/AdminOverviewCharts";

export default function AdminOverviewPage() {
  const { user, usersList, metrics } = useAdmin();
  const [healthPing, setHealthPing] = React.useState<{ dbLatencyMs?: number; status?: string } | null>(null);

  React.useEffect(() => {
    fetch("/api/admin/health")
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setHealthPing({
            dbLatencyMs: d.telemetry?.dbLatencyMs,
            status: d.status,
          });
        }
      })
      .catch(() => {});
  }, []);

  return (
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
            Welcome back, {user.username || "Admin"}
          </h2>
          <p className="text-xs text-slate-500 max-w-xl leading-relaxed">
            Monitor tenant registrations, inspect WhatsApp Cloud API connections, review Click to WhatsApp ad credentials, and verify platform telemetry in real time.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <Link
            href="/admin/users"
            className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer shadow-2xs inline-flex items-center gap-1.5"
          >
            <IconUsers className="w-3.5 h-3.5" />
            <span>View All Users</span>
          </Link>
          <Link
            href="/admin/connections"
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer border border-slate-200 shadow-2xs inline-flex items-center gap-1.5"
          >
            <IconMessageSquare className="w-3.5 h-3.5" />
            <span>WABA Integrations</span>
          </Link>
          <Link
            href="/admin/settings"
            className="px-3.5 py-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer border border-slate-200 shadow-2xs inline-flex items-center gap-1.5"
          >
            <IconSettings className="w-3.5 h-3.5 text-slate-500" />
            <span>Settings</span>
          </Link>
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

      {/* Platform Analytics & Telemetry Charts (Recharts) */}
      <AdminOverviewCharts />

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
              {
                name: "PostgreSQL Database",
                status:
                  healthPing?.dbLatencyMs !== undefined
                    ? `${healthPing.dbLatencyMs}ms ping`
                    : "Pooler Active",
                code: "Port 6543",
              },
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

          <div className="pt-2 border-t border-slate-100">
            <Link
              href="/admin/status"
              className="text-[11px] font-medium text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 transition"
            >
              View live subsystem telemetry <IconArrowRight className="w-3 h-3" />
            </Link>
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
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 transition"
            >
              <span>View all</span>
              <IconArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="divide-y divide-slate-100">
            {usersList.slice(0, 5).map((u) => (
              <div
                key={u.id}
                className="py-2.5 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="h-8 w-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center text-xs font-semibold shrink-0">
                    {getInitials(u.username, u.email)}
                  </div>
                  <div className="truncate">
                    <p className="text-xs font-semibold text-slate-900 truncate">
                      {u.username || "Unnamed User"}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate font-mono">
                      {u.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium ${
                      u.isWhatsAppConnected
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                        : "bg-slate-100 text-slate-500 border border-slate-200/60"
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full ${u.isWhatsAppConnected ? "bg-emerald-500" : "bg-slate-400"}`} />
                    {u.isWhatsAppConnected ? "WABA Linked" : "Not Linked"}
                  </span>
                  <Link
                    href={`/admin/users/${u.id}`}
                    className="px-2.5 py-1 rounded-md border border-slate-200/80 hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer shadow-2xs inline-flex items-center"
                  >
                    Details
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
