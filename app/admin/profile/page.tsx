"use client";

import React, { useState, useEffect } from "react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  IconShield,
  IconCheck,
  IconCopy,
  CopyIconButton,
  getInitials,
} from "@/components/admin/AdminShell";

export default function AdminProfilePage() {
  const { user: contextUser, showToast, copiedField, handleCopy } = useAdmin();

  // Profile Form State
  const [username, setUsername] = useState(contextUser.username || "");
  const [email, setEmail] = useState(contextUser.email || "");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [role, setRole] = useState(contextUser.role || "admin");
  const [status, setStatus] = useState("active");
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  // Password Update State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // Loading States
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSavingGeneral, setIsSavingGeneral] = useState(false);
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  // Active Profile Section Tab
  const [activeTab, setActiveTab] = useState<"general" | "security" | "privileges">("general");

  // Load latest admin details from API
  useEffect(() => {
    async function fetchProfile() {
      setIsLoadingProfile(true);
      try {
        const res = await fetch("/api/admin/profile");
        const json = await res.json();
        if (json.success && json.data) {
          setUsername(json.data.username || "");
          setEmail(json.data.email || "");
          setPhoneNumber(json.data.phoneNumber || "");
          setRole(json.data.role || "admin");
          setStatus(json.data.status || "active");
          setCreatedAt(json.data.createdAt || null);
          setUpdatedAt(json.data.updatedAt || null);
        }
      } catch (err) {
        console.error("Failed to load profile:", err);
      } finally {
        setIsLoadingProfile(false);
      }
    }

    fetchProfile();
  }, []);

  // Save General Profile Info
  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !email.trim()) {
      showToast("Username and Email are required.", "error");
      return;
    }

    setIsSavingGeneral(true);
    try {
      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          email: email.trim(),
          phoneNumber: phoneNumber.trim() || null,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to update profile.");
      }

      showToast(json.message || "Profile updated successfully.");
      if (json.data) {
        setUsername(json.data.username);
        setEmail(json.data.email);
        setPhoneNumber(json.data.phoneNumber || "");
        setUpdatedAt(json.data.updatedAt || new Date().toISOString());
      }
    } catch (err: any) {
      showToast(err.message || "An error occurred while saving.", "error");
    } finally {
      setIsSavingGeneral(false);
    }
  };

  // Save Password Change
  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      showToast("Current password is required.", "error");
      return;
    }

    if (newPassword.length < 8) {
      showToast("New password must be at least 8 characters long.", "error");
      return;
    }

    if (newPassword !== confirmPassword) {
      showToast("New password and confirm password do not match.", "error");
      return;
    }

    setIsSavingPassword(true);
    try {
      const res = await fetch("/api/admin/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to update password.");
      }

      showToast("Master administrator password updated successfully.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      showToast(err.message || "Failed to change password.", "error");
    } finally {
      setIsSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Top Profile Banner */}
      <div className="p-6 sm:p-7 rounded-xl bg-white border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <div className="relative">
            <div className="h-16 w-16 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 text-white flex items-center justify-center font-bold text-xl shadow-md border border-slate-700/50">
              {getInitials(username, email)}
            </div>
            <span
              className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-emerald-500 ring-2 ring-white"
              title="Administrator Active"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                {username || "System Administrator"}
              </h2>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                <IconShield className="w-3 h-3 text-emerald-600" />
                Root Administrator
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono">
              {email}
            </p>
            <p className="text-[11px] text-slate-400">
              Master control authority for DigitalDose WhatsApp Cloud API platform
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <CopyIconButton
            text={contextUser.id}
            label="Admin User ID"
            copiedField={copiedField}
            onCopy={handleCopy}
          />
          <button
            type="button"
            onClick={() => handleCopy(contextUser.id, "Admin User ID")}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer shadow-2xs inline-flex items-center gap-1.5"
          >
            <IconCopy className="w-3.5 h-3.5 text-slate-500" />
            <span>Copy ID</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Identity Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Access Level
            </span>
            <IconShield className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2">
            <span className="text-base font-bold text-slate-900 capitalize">{role}</span>
            <p className="text-[11px] text-emerald-600 font-medium mt-0.5">Unrestricted Access</p>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Account Status
            </span>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </div>
          <div className="mt-2">
            <span className="text-base font-bold text-slate-900 capitalize">{status}</span>
            <p className="text-[11px] text-slate-400 mt-0.5">Verified & Signed</p>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Session Expiry
            </span>
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-slate-400">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div className="mt-2">
            <span className="text-base font-bold text-slate-900">24 Hours</span>
            <p className="text-[11px] text-slate-400 mt-0.5">Rolling Inactivity Window</p>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Token Security
            </span>
            <IconCheck className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2">
            <span className="text-base font-bold text-slate-900 font-mono text-xs">HMAC-SHA256</span>
            <p className="text-[11px] text-slate-400 mt-0.5">Cryptographic Signature</p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("general")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            activeTab === "general"
              ? "bg-slate-900 text-white shadow-2xs font-semibold"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          Administrator Details
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("security")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            activeTab === "security"
              ? "bg-slate-900 text-white shadow-2xs font-semibold"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          Password & Authentication
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("privileges")}
          className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
            activeTab === "privileges"
              ? "bg-slate-900 text-white shadow-2xs font-semibold"
              : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
          }`}
        >
          System Privileges Matrix
        </button>
      </div>

      {/* TAB 1: General Administrator Information */}
      {activeTab === "general" && (
        <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Administrator Information</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Update your administrative profile credentials and primary communication channels.
            </p>
          </div>

          <form onSubmit={handleSaveGeneral} className="space-y-4 max-w-2xl">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Administrator Username</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:ring-1 focus:ring-slate-400 outline-none transition"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Email Address</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  className="w-full px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:ring-1 focus:ring-slate-400 outline-none transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Phone Number (Optional)</label>
                <input
                  type="tel"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:ring-1 focus:ring-slate-400 outline-none transition"
                />
                <p className="text-[10px] text-slate-400">Used for critical infrastructure SMS alerts</p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Role Privilege</label>
                <input
                  type="text"
                  disabled
                  value="Super Administrator (Root)"
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs font-medium text-slate-500 cursor-not-allowed"
                />
              </div>
            </div>

            {createdAt && (
              <div className="pt-2 text-[11px] text-slate-400 space-y-0.5">
                <p>Registered: {new Date(createdAt).toLocaleString()}</p>
                {updatedAt && <p>Last Modified: {new Date(updatedAt).toLocaleString()}</p>}
              </div>
            )}

            <div className="pt-2 flex items-center gap-3">
              <button
                type="submit"
                disabled={isSavingGeneral}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer shadow-2xs disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {isSavingGeneral ? (
                  <>
                    <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <span>Save Changes</span>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 2: Security & Password */}
      {activeTab === "security" && (
        <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Change Administrator Password</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ensure your master administrator account is safeguarded with a high-entropy passphrase.
            </p>
          </div>

          <form onSubmit={handleSavePassword} className="space-y-4 max-w-md">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Current Password</label>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:ring-1 focus:ring-slate-400 outline-none transition"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">New Master Password</label>
              <input
                type={showPassword ? "text" : "password"}
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:ring-1 focus:ring-slate-400 outline-none transition"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Confirm New Password</label>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
                className="w-full px-3 py-2 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium focus:bg-white focus:ring-1 focus:ring-slate-400 outline-none transition"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="showPassword"
                checked={showPassword}
                onChange={(e) => setShowPassword(e.target.checked)}
                className="rounded border-slate-300 text-slate-900 focus:ring-slate-400 h-3.5 w-3.5 cursor-pointer"
              />
              <label htmlFor="showPassword" className="text-xs text-slate-600 cursor-pointer select-none">
                Show Passwords
              </label>
            </div>

            <div className="p-3 rounded-lg bg-amber-50/80 border border-amber-200/70 text-amber-900 text-[11px] space-y-1">
              <p className="font-semibold">Security Requirement:</p>
              <p>Password changes immediately invalidate prior sessions across other devices.</p>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isSavingPassword}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer shadow-2xs disabled:opacity-50 inline-flex items-center gap-1.5"
              >
                {isSavingPassword ? (
                  <>
                    <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <span>Update Password</span>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 3: System Privileges Matrix */}
      {activeTab === "privileges" && (
        <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-6">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">Administrator System Privileges</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified operational roles and system-level capabilities assigned to this master account.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200/80 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Platform Subsystem</th>
                  <th className="px-4 py-3">Access Level</th>
                  <th className="px-4 py-3">Capabilities</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-900">User Management</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <IconCheck className="w-3.5 h-3.5" /> Full Read/Write
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    Query business & regular users, inspect WhatsApp credentials, export audit logs.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-900">Subscription & Plans</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <IconCheck className="w-3.5 h-3.5" /> Full Read/Write
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    Create pricing tiers, allocate tenant quotas, set daily broadcast messaging limits.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-900">WhatsApp Broadcast Engine</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <IconCheck className="w-3.5 h-3.5" /> Super Controller
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    Adaptive rate-limit throttling, pause/resume broadcasts, inspect in-flight queues.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-900">WABA & Meta Ads Integration</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <IconCheck className="w-3.5 h-3.5" /> Master Administrator
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    Verify Meta App Secret signatures, inspect ad accounts, sync WhatsApp catalogs.
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-900">Telemetry & System Health</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <IconCheck className="w-3.5 h-3.5" /> Real-Time Monitor
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    PostgreSQL connection pool ping, Redis BullMQ status, queue backlog inspection.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
