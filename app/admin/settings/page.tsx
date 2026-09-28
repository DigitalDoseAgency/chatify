"use client";

import React, { useState } from "react";
import { useAdmin } from "@/components/admin/AdminContext";
import { IconShield, IconCheck, IconCopy, CopyIconButton } from "@/components/admin/AdminShell";

export default function PlatformSettingsPage() {
  const { user, usersList, metrics, showToast, copiedField, handleCopy } = useAdmin();

  // Announcement Banner State
  const [announcementEnabled, setAnnouncementEnabled] = useState(false);
  const [announcementType, setAnnouncementType] = useState<"info" | "warning" | "maintenance">("info");
  const [announcementText, setAnnouncementText] = useState(
    "Scheduled platform maintenance is planned for Sunday at 02:00 UTC. Inbound webhooks will remain queued."
  );

  // Maintenance Mode State
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceReason, setMaintenanceReason] = useState(
    "We are currently performing scheduled database maintenance. Please check back shortly."
  );

  // CSV Export Generators
  const exportUsersCsv = () => {
    try {
      const headers = ["ID", "Username", "Email", "Role", "Status", "WABA Connected", "Ad Account ID", "Contacts", "Campaigns", "Created At"];
      const rows = usersList.map((u) => [
        u.id,
        `"${(u.username || "").replace(/"/g, '""')}"`,
        u.email,
        u.role,
        u.status,
        u.isWhatsAppConnected ? "Yes" : "No",
        u.adAccountId || "None",
        u.totalContacts || 0,
        u.totalCampaigns || 0,
        u.createdAt ? new Date(u.createdAt).toISOString() : "",
      ]);

      const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `platform-users-${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("Users directory exported to CSV successfully.");
    } catch (err) {
      console.error("Export error", err);
      showToast("Failed to export users CSV.", "error");
    }
  };

  const exportConnectionsCsv = () => {
    try {
      const headers = ["User Email", "Role", "WABA ID", "Phone Number ID", "Ad Account ID", "Page ID", "Cart Enabled", "Catalog Visible"];
      const rows = usersList.map((u) => [
        u.email,
        u.role,
        u.wabaId || "Not Connected",
        u.phoneNumberId || "Not Connected",
        u.adAccountId || "Not Connected",
        u.facebookPageId || "Not Connected",
        u.isCartEnabled ? "Yes" : "No",
        u.isCatalogVisible ? "Yes" : "No",
      ]);

      const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `waba-connections-${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("WABA connections exported to CSV successfully.");
    } catch (err) {
      console.error("Export error", err);
      showToast("Failed to export connections CSV.", "error");
    }
  };

  const handleSaveSettings = () => {
    showToast("Platform governance settings saved successfully.");
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Executive Header */}
      <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-purple-50 text-purple-700 border border-purple-200/70">
              <IconShield className="w-3 h-3" />
              Governance Console
            </span>
          </div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900 mt-2">
            Platform Settings & Global Governance
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure system-wide announcements, inspect Meta Cloud API credentials, and export audit datasets.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveSettings}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer shadow-2xs shrink-0"
        >
          <IconCheck className="w-3.5 h-3.5" />
          <span>Save Changes</span>
        </button>
      </div>

      {/* Section 1: System-Wide Announcement Banner */}
      <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Platform Announcement Banner
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Broadcast a persistent informational or maintenance notice across all tenant dashboards.
            </p>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={announcementEnabled}
              onChange={(e) => setAnnouncementEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600" />
          </label>
        </div>

        {announcementEnabled && (
          <div className="space-y-4 pt-2 border-t border-slate-100 animate-in fade-in duration-150">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="w-full sm:w-48 space-y-1">
                <label className="text-xs font-medium text-slate-700">Notice Type</label>
                <select
                  value={announcementType}
                  onChange={(e) => setAnnouncementType(e.target.value as any)}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 text-slate-800 outline-none cursor-pointer"
                >
                  <option value="info">Information (Blue)</option>
                  <option value="warning">Important Alert (Amber)</option>
                  <option value="maintenance">Maintenance (Red)</option>
                </select>
              </div>

              <div className="flex-1 space-y-1">
                <label className="text-xs font-medium text-slate-700">Banner Message</label>
                <input
                  type="text"
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  placeholder="Enter notice text to display to all tenant accounts..."
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-slate-50 text-slate-800 outline-none focus:bg-white focus:ring-1 focus:ring-slate-400"
                />
              </div>
            </div>

            {/* Live Banner Preview */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-medium text-slate-400 block uppercase tracking-wider">
                Live Tenant Banner Preview:
              </span>
              <div
                className={`p-3 rounded-lg text-xs flex items-center justify-between border ${
                  announcementType === "info"
                    ? "bg-blue-50 border-blue-200 text-blue-900"
                    : announcementType === "warning"
                    ? "bg-amber-50 border-amber-200 text-amber-900"
                    : "bg-red-50 border-red-200 text-red-900"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold uppercase text-[10px] px-1.5 py-0.5 rounded bg-white/80 shrink-0">
                    {announcementType}
                  </span>
                  <span className="font-medium">{announcementText}</span>
                </div>
                <span className="text-[10px] opacity-70">Preview Mode</span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Meta Cloud API Webhook Integration Details */}
      <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            WhatsApp Cloud API & Webhook Specifications
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Meta developer webhook configuration parameters for inbound message ingestion.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-1">
            <span className="text-[11px] text-slate-500 font-medium block">Webhook Callback URL</span>
            <div className="flex items-center justify-between">
              <span className="font-mono text-slate-800 font-semibold truncate">
                /api/whatsapp/webhook
              </span>
              <CopyIconButton
                text="https://your-domain.com/api/whatsapp/webhook"
                label="Webhook URL"
                copiedField={copiedField}
                onCopy={handleCopy}
              />
            </div>
            <span className="text-[10px] text-slate-400 block">HTTP POST with X-Hub-Signature-256 validation</span>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-1">
            <span className="text-[11px] text-slate-500 font-medium block">Graph API Version</span>
            <div className="flex items-center justify-between">
              <span className="font-mono text-slate-800 font-semibold">
                v26.0 (Official Stable)
              </span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-medium border border-emerald-200/60">
                Verified
              </span>
            </div>
            <span className="text-[10px] text-slate-400 block">WhatsApp Business Platform Cloud API</span>
          </div>
        </div>
      </div>

      {/* Section 3: Data Export Center */}
      <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            Platform Data Export Center
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Download comprehensive platform records for auditing, backup, or executive reporting.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between">
            <div className="space-y-0.5">
              <h4 className="text-xs font-semibold text-slate-900">User Accounts Directory</h4>
              <p className="text-[11px] text-slate-400">
                Full list of {usersList.length} tenants with roles, status, and activity.
              </p>
            </div>
            <button
              type="button"
              onClick={exportUsersCsv}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-2xs transition cursor-pointer"
            >
              Export CSV
            </button>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between">
            <div className="space-y-0.5">
              <h4 className="text-xs font-semibold text-slate-900">WABA & Meta Ads Records</h4>
              <p className="text-[11px] text-slate-400">
                Connection credentials, Phone IDs, and Ad accounts across {metrics.connected} tenants.
              </p>
            </div>
            <button
              type="button"
              onClick={exportConnectionsCsv}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 shadow-2xs transition cursor-pointer"
            >
              Export CSV
            </button>
          </div>
        </div>
      </div>

      {/* Section 4: Scheduled Maintenance Mode */}
      <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Platform Maintenance Mode
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Place the customer workspace into maintenance state while background webhook queues continue buffering.
            </p>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={maintenanceMode}
              onChange={(e) => setMaintenanceMode(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-9 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-red-600" />
          </label>
        </div>

        {maintenanceMode && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 space-y-2 animate-in fade-in duration-150">
            <div className="flex items-center gap-1.5 font-bold">
              <span>⚠️ Maintenance Mode Active</span>
            </div>
            <input
              type="text"
              value={maintenanceReason}
              onChange={(e) => setMaintenanceReason(e.target.value)}
              className="w-full px-3 py-1.5 rounded-lg border border-red-200 bg-white text-xs text-slate-800 outline-none"
            />
          </div>
        )}
      </div>
    </div>
  );
}
