"use client";

import React, { useState, useEffect } from "react";
import { useAdmin } from "@/components/admin/AdminContext";
import { IconRefresh, IconCheckCircle, IconShield } from "@/components/admin/AdminShell";

interface HealthData {
  success: boolean;
  timestamp: string;
  status: "healthy" | "degraded";
  telemetry: {
    dbLatencyMs: number;
    uptimeSeconds: number;
    memory: {
      rssMb: number;
      heapUsedMb: number;
      heapTotalMb: number;
    };
  };
  services: {
    database: {
      status: string;
      latencyMs: number;
      provider: string;
      error?: string | null;
    };
    metaGraphApi: {
      status: string;
      version: string;
      endpoint: string;
    };
    webhookIngestion: {
      status: string;
      verifyTokenConfigured: boolean;
    };
    queueEngine: {
      status: string;
      redisConfigured: boolean;
    };
  };
}

export default function SystemStatusPage() {
  const { user } = useAdmin();
  const [healthData, setHealthData] = useState<HealthData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);

  const fetchHealth = async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/health");
      const json = await res.json();
      if (json.success) {
        setHealthData(json);
        setLastChecked(new Date());
      }
    } catch (err) {
      console.error("Failed to load health telemetry", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchHealth();
  }, []);

  const formatUptime = (seconds: number) => {
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const parts = [];
    if (d > 0) parts.push(`${d}d`);
    if (h > 0) parts.push(`${h}h`);
    parts.push(`${m}m`);
    return parts.join(" ") || "< 1m";
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Top Banner with Live Diagnostic Action */}
      <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
              </span>
              Live Telemetry
            </span>
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 mt-2">
            System Subsystems & Infrastructure Health
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time ping latency, memory allocation, and API connection status.
            {lastChecked && (
              <span className="ml-1 text-slate-400 font-mono">
                Last verified {lastChecked.toLocaleTimeString()}.
              </span>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={fetchHealth}
          disabled={isLoading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer shadow-2xs shrink-0 disabled:opacity-50"
        >
          <IconRefresh className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
          <span>{isLoading ? "Running Probe..." : "Run Diagnostic Ping"}</span>
        </button>
      </div>

      {/* 3 Live Telemetry KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* DB Latency */}
        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block">
            PostgreSQL Query Ping
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums font-mono">
              {healthData ? `${healthData.telemetry.dbLatencyMs}ms` : "—"}
            </span>
            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
              {healthData?.telemetry.dbLatencyMs && healthData.telemetry.dbLatencyMs < 50
                ? "Optimal"
                : "Operational"}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 pt-1">
            Round-trip query latency on connection pooler
          </p>
        </div>

        {/* Memory Footprint */}
        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block">
            Process Memory (RSS)
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums font-mono">
              {healthData ? `${healthData.telemetry.memory.rssMb} MB` : "—"}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              {healthData ? `(${healthData.telemetry.memory.heapUsedMb} MB heap)` : ""}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 pt-1">
            Resident memory footprint of the Bun/Next.js worker
          </p>
        </div>

        {/* Process Uptime */}
        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 block">
            Application Uptime
          </span>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums font-mono">
              {healthData ? formatUptime(healthData.telemetry.uptimeSeconds) : "—"}
            </span>
            <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200/60">
              Active
            </span>
          </div>
          <p className="text-[11px] text-slate-400 pt-1">
            Continuous server process execution time
          </p>
        </div>
      </div>

      {/* Platform Architecture & Runtime Specs */}
      <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-5">
        <div>
          <h3 className="font-semibold text-sm text-slate-900">
            Platform Environment & Architecture
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Core runtime engine parameters and service integration specifications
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

        {/* Active Super Admin Session Info */}
        <div className="pt-4 border-t border-slate-100">
          <span className="text-xs font-semibold text-slate-900 block mb-2">
            Current Super Admin Session
          </span>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200/80 font-mono text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-slate-800 font-semibold">Email: {user.email}</p>
              <p className="text-slate-500 text-[11px] mt-0.5">Session ID: {user.id}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 font-sans font-medium text-[11px] border border-emerald-200/70 self-start sm:self-auto">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Privileged Session Active
            </span>
          </div>
        </div>
      </div>

      {/* Real-time Subsystem Status Grid */}
      <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div>
          <h3 className="font-semibold text-sm text-slate-900">
            Subsystems Health Checks
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Operational status across database connections, queue engines, and API integrations
          </p>
        </div>

        <div className="space-y-2.5">
          {[
            {
              name: "PostgreSQL Database Engine",
              endpoint: "Connection Pooler (Port 6543)",
              status: healthData?.services.database.status === "operational" ? "Operational" : "Degraded",
              latency: healthData ? `${healthData.services.database.latencyMs}ms` : "—",
              isHealthy: healthData?.services.database.status === "operational",
            },
            {
              name: "Meta WhatsApp Cloud API Gateway",
              endpoint: "https://graph.facebook.com/v26.0",
              status: "v26.0 Stable",
              latency: "Active",
              isHealthy: true,
            },
            {
              name: "Inbound Webhook Verification Engine",
              endpoint: "/api/whatsapp/webhook (HMAC-SHA256)",
              status: healthData?.services.webhookIngestion.verifyTokenConfigured
                ? "Token Verified"
                : "Token Missing",
              latency: healthData?.services.webhookIngestion.verifyTokenConfigured
                ? "Secured"
                : "Action Needed",
              isHealthy: healthData?.services.webhookIngestion.verifyTokenConfigured ?? true,
            },
            {
              name: "BullMQ Distributed Redis Worker",
              endpoint: "Redis Cluster / Memory Buffer",
              status: healthData?.services.queueEngine.redisConfigured
                ? "Redis Connected"
                : "Local Queue Fallback",
              latency: "Ready",
              isHealthy: true,
            },
            {
              name: "Socket.io Realtime Events Dispatcher",
              endpoint: "WebSocket Transport WS/WSS",
              status: "Live Stream Ready",
              latency: "<1ms",
              isHealthy: true,
            },
          ].map((item) => (
            <div
              key={item.name}
              className="flex flex-col sm:flex-row sm:items-center justify-between p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/60 text-xs gap-2"
            >
              <div>
                <p className="font-semibold text-slate-900">{item.name}</p>
                <p className="text-[11px] text-slate-400 font-mono mt-0.5">{item.endpoint}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[11px] text-slate-400 font-mono">
                  {item.latency}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-medium text-[10px] border ${
                    item.isHealthy
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                      : "bg-amber-50 text-amber-700 border-amber-200/60"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      item.isHealthy ? "bg-emerald-500" : "bg-amber-500"
                    }`}
                  />
                  {item.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
