"use client";

import React, { useState, useTransition } from "react";
import { createAdministratorAction } from "@/app/admin/administrators/actions";

export interface AddAdministratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ADMIN_PERMISSION_OPTIONS = [
  { key: "manage_users", label: "User Management" },
  { key: "manage_subscriptions", label: "Subscriptions & Billing" },
  { key: "manage_plans", label: "Plan Catalog" },
  { key: "manage_waba", label: "Meta WABA & Connections" },
  { key: "manage_tickets", label: "Support Tickets" },
  { key: "view_telemetry", label: "Platform Telemetry" },
  { key: "view_audit_logs", label: "View Audit Logs" },
  { key: "manage_settings", label: "Platform Settings" },
] as const;

export const ROLE_PRESETS = [
  {
    name: "Customer Support",
    permissions: ["manage_tickets", "manage_users"],
  },
  {
    name: "Billing Manager",
    permissions: ["manage_subscriptions", "manage_plans"],
  },
  {
    name: "Operations & DevOps",
    permissions: ["manage_waba", "view_telemetry", "view_audit_logs"],
  },
  {
    name: "Full Admin",
    permissions: ADMIN_PERMISSION_OPTIONS.map((p) => p.key),
  },
];

/**
 * Client-side cryptographic random password generator
 */
function generateRandomPassword(length = 14): string {
  const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*()_+";
  let pwd = "";
  const randomValues = new Uint32Array(length);
  window.crypto.getRandomValues(randomValues);
  for (let i = 0; i < length; i++) {
    pwd += chars[randomValues[i] % chars.length];
  }
  return pwd;
}

export function AddAdministratorModal({
  isOpen,
  onClose,
  onSuccess,
}: AddAdministratorModalProps) {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [adminRole, setAdminRole] = useState<"super_admin" | "admin">("admin");
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([
    "manage_tickets",
    "manage_users",
  ]);
  const [errorMessage, setErrorMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  // Created credentials state for instant handoff
  const [createdCredentials, setCreatedCredentials] = useState<{
    email: string;
    username: string;
    passwordPlain: string;
    adminRole: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleGeneratePassword = () => {
    const newPwd = generateRandomPassword(14);
    setPassword(newPwd);
    setShowPassword(true);
  };

  const togglePermission = (permKey: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(permKey)
        ? prev.filter((k) => k !== permKey)
        : [...prev, permKey]
    );
  };

  const handleCopyCredentials = () => {
    if (!createdCredentials) return;
    const loginUrl = `${window.location.origin}/login`;
    const text = `WhatsApp Portal Administrator Credentials:\nURL: ${loginUrl}\nEmail: ${createdCredentials.email}\nPassword: ${createdCredentials.passwordPlain}\nRole: ${createdCredentials.adminRole === "super_admin" ? "Super Admin" : "Standard Admin"}`;

    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    });
  };

  const getWhatsAppShareUrl = () => {
    if (!createdCredentials) return "#";
    const loginUrl = `${window.location.origin}/login`;
    const message = `Hello ${createdCredentials.username},\nHere are your administrator login credentials for the WhatsApp Portal:\n🔗 *Login URL:* ${loginUrl}\n✉️ *Email:* ${createdCredentials.email}\n🔑 *Password:* ${createdCredentials.passwordPlain}`;
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage("");

    if (!username.trim()) {
      setErrorMessage("Please enter an administrator name.");
      return;
    }
    if (!email.trim()) {
      setErrorMessage("Please enter an email address.");
      return;
    }
    if (!password || password.length < 8) {
      setErrorMessage("Password must be at least 8 characters long.");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("username", username.trim());
      formData.append("email", email.trim().toLowerCase());
      formData.append("password", password);
      formData.append("adminRole", adminRole);
      formData.append("mustChangePassword", "false");
      formData.append("adminPermissions", JSON.stringify(selectedPermissions));

      const res = await createAdministratorAction(formData);
      if (!res.success) {
        setErrorMessage(res.error || "Failed to create administrator.");
      } else {
        setCreatedCredentials({
          email: email.trim().toLowerCase(),
          username: username.trim(),
          passwordPlain: password,
          adminRole,
        });
        if (onSuccess) onSuccess();
      }
    });
  };

  const handleClose = () => {
    setUsername("");
    setEmail("");
    setPassword("");
    setErrorMessage("");
    setCreatedCredentials(null);
    setCopied(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        className="relative w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-white">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              {createdCredentials ? "Administrator Created" : "Add Administrator"}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {createdCredentials
                ? "Account ready. Copy or share credentials directly."
                : "Set credentials and configure access permissions."}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Content Body */}
        {createdCredentials ? (
          /* Credentials Success Card */
          <div className="p-5 space-y-3.5">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex items-center gap-2.5">
              <div className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <div className="text-xs text-emerald-800 font-medium">
                Account created and ready for immediate login.
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
              <div className="flex justify-between items-center py-0.5 border-b border-slate-200">
                <span className="text-slate-500">Role</span>
                <span className="font-semibold text-slate-800">
                  {createdCredentials.adminRole === "super_admin"
                    ? "Super Admin"
                    : "Standard Admin"}
                </span>
              </div>
              <div className="flex justify-between items-center py-0.5 border-b border-slate-200">
                <span className="text-slate-500">Email</span>
                <span className="font-mono text-slate-800 font-medium">{createdCredentials.email}</span>
              </div>
              <div className="flex justify-between items-center py-0.5">
                <span className="text-slate-500">Password</span>
                <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                  {createdCredentials.passwordPlain}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleCopyCredentials}
                className={`flex-1 py-2 px-3 rounded-lg font-medium text-xs flex items-center justify-center gap-1.5 border transition ${
                  copied
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-indigo-600 hover:bg-indigo-700 border-indigo-600 text-white"
                }`}
              >
                {copied ? (
                  <>
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                    </svg>
                    Credentials Copied!
                  </>
                ) : (
                  <>
                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                    </svg>
                    Copy Credentials
                  </>
                )}
              </button>

              <a
                href={getWhatsAppShareUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-medium text-xs flex items-center justify-center gap-1.5 transition"
              >
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.299.144.347.491 1.2.534 1.288.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.303c-.087.087-.179.182-.077.356.102.174.453.747.972 1.21.669.596 1.233.78 1.407.867.174.087.275.072.376-.044.101-.116.433-.506.549-.679.116-.173.232-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.043.073.043.42-.101.825z" />
                </svg>
                Share via WhatsApp
              </a>
            </div>

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          /* Input Form */
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-5 overflow-y-auto space-y-3.5">
              {errorMessage && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-xs rounded-lg flex items-center gap-2">
                  <svg className="w-4 h-4 shrink-0 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {errorMessage}
                </div>
              )}

              {/* Name & Email in 2 columns */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-slate-900 bg-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Email <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="e.g. rahul@company.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-slate-900 bg-white"
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-700">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-[11px] text-indigo-600 hover:text-indigo-800 font-medium inline-flex items-center gap-1"
                  >
                    <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Generate Strong
                  </button>
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full text-xs px-3 py-2 pr-14 rounded-lg border border-slate-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500 text-slate-900 font-mono bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[11px] text-slate-500 hover:text-slate-700 font-medium px-1.5 py-0.5 rounded"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {/* Role Radio */}
              <div className="pt-1">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Role
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label
                    className={`p-2.5 rounded-lg border cursor-pointer flex items-center gap-2.5 transition ${
                      adminRole === "admin"
                        ? "border-indigo-500 bg-indigo-50/50 text-indigo-900"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="adminRole"
                      value="admin"
                      checked={adminRole === "admin"}
                      onChange={() => setAdminRole("admin")}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <div className="text-xs font-semibold">Standard Admin</div>
                      <div className="text-[11px] text-slate-500">Custom modular access</div>
                    </div>
                  </label>

                  <label
                    className={`p-2.5 rounded-lg border cursor-pointer flex items-center gap-2.5 transition ${
                      adminRole === "super_admin"
                        ? "border-indigo-500 bg-indigo-50/50 text-indigo-900"
                        : "border-slate-200 hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <input
                      type="radio"
                      name="adminRole"
                      value="super_admin"
                      checked={adminRole === "super_admin"}
                      onChange={() => setAdminRole("super_admin")}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <div>
                      <div className="text-xs font-semibold">Super Admin</div>
                      <div className="text-[11px] text-slate-500">Full platform access</div>
                    </div>
                  </label>
                </div>
              </div>

              {/* Permissions Section (visible when Standard Admin) */}
              {adminRole === "admin" && (
                <div className="pt-2 border-t border-slate-100 space-y-2">
                  <label className="block text-xs font-medium text-slate-700">
                    Permissions
                  </label>

                  <div className="grid grid-cols-2 gap-1.5 max-h-44 overflow-y-auto p-0.5">
                    {ADMIN_PERMISSION_OPTIONS.map((opt) => {
                      const isChecked = selectedPermissions.includes(opt.key);
                      return (
                        <label
                          key={opt.key}
                          className={`px-2.5 py-2 rounded-lg border flex items-center gap-2 cursor-pointer transition ${
                            isChecked
                              ? "border-indigo-300 bg-indigo-50/40 text-indigo-950 font-medium"
                              : "border-slate-200 hover:bg-slate-50 text-slate-700"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => togglePermission(opt.key)}
                            className="h-3.5 w-3.5 text-indigo-600 focus:ring-indigo-500 border-slate-300 rounded"
                          />
                          <span className="text-xs truncate">{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleClose}
                disabled={isPending}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200/70 rounded-lg transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-4 py-1.5 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition flex items-center gap-1.5 disabled:opacity-50"
              >
                {isPending ? (
                  <>
                    <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Creating...
                  </>
                ) : (
                  "Create Administrator"
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
