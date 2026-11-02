"use client";

import React, { useState, useTransition } from "react";
import { type AdministratorRecord } from "@/lib/db/queries/users";
import { AddAdministratorModal } from "./AddAdministratorModal";
import {
  deleteAdministratorAction,
  updateAdministratorAction,
  resetAdministratorPasswordAction,
} from "@/app/admin/administrators/actions";

interface AdministratorsViewProps {
  initialAdmins: AdministratorRecord[];
  currentUserId: string;
}

export function AdministratorsView({
  initialAdmins,
  currentUserId,
}: AdministratorsViewProps) {
  const [adminsList, setAdminsList] = useState<AdministratorRecord[]>(initialAdmins);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedAdminForEdit, setSelectedAdminForEdit] = useState<AdministratorRecord | null>(null);
  const [selectedAdminForReset, setSelectedAdminForReset] = useState<AdministratorRecord | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastType, setToastType] = useState<"success" | "error">("success");
  const [isPending, startTransition] = useTransition();

  const showToast = (msg: string, type: "success" | "error" = "success") => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleDelete = (admin: AdministratorRecord) => {
    if (admin.id === currentUserId) {
      showToast("You cannot delete your own administrator account.", "error");
      return;
    }

    if (
      !confirm(
        `Are you sure you want to delete administrator "${admin.username}" (${admin.email})? This action cannot be undone.`
      )
    ) {
      return;
    }

    startTransition(async () => {
      const res = await deleteAdministratorAction(admin.id);
      if (res.success) {
        setAdminsList((prev) => prev.filter((a) => a.id !== admin.id));
        showToast("Administrator deleted successfully.");
      } else {
        showToast(res.error || "Failed to delete administrator.", "error");
      }
    });
  };

  const handleToggleStatus = (admin: AdministratorRecord) => {
    if (admin.id === currentUserId) {
      showToast("You cannot deactivate your own account.", "error");
      return;
    }

    const nextStatus = admin.status === "active" ? "inactive" : "active";
    startTransition(async () => {
      const formData = new FormData();
      formData.append("id", admin.id);
      formData.append("adminRole", admin.adminRole);
      formData.append("status", nextStatus);
      formData.append("adminPermissions", JSON.stringify(admin.adminPermissions));

      const res = await updateAdministratorAction(formData);
      if (res.success) {
        setAdminsList((prev) =>
          prev.map((a) => (a.id === admin.id ? { ...a, status: nextStatus } : a))
        );
        showToast(`Administrator ${nextStatus === "active" ? "activated" : "deactivated"}.`);
      } else {
        showToast(res.error || "Failed to update status.", "error");
      }
    });
  };

  const handleResetPasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAdminForReset) return;
    if (!newPassword || newPassword.length < 8) {
      showToast("Password must be at least 8 characters long.", "error");
      return;
    }

    startTransition(async () => {
      const formData = new FormData();
      formData.append("id", selectedAdminForReset.id);
      formData.append("password", newPassword);
      formData.append("mustChangePassword", "true");

      const res = await resetAdministratorPasswordAction(formData);
      if (res.success) {
        showToast(`Password reset for ${selectedAdminForReset.email}.`);
        setSelectedAdminForReset(null);
        setNewPassword("");
      } else {
        showToast(res.error || "Failed to reset password.", "error");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg border text-xs font-medium shadow-lg flex items-center gap-2 ${
            toastType === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {toastType === "success" ? (
            <svg className="w-4 h-4 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
            </svg>
          ) : (
            <svg className="w-4 h-4 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          )}
          {toastMessage}
        </div>
      )}

      {/* Header with Title and Add Button */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-800">Administrator Management</h1>
          <p className="text-xs text-slate-500 mt-1">
            Provision, monitor, and configure permissions for platform administrators.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsAddModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-medium transition shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          Add Administrator
        </button>
      </div>

      {/* Administrators Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Administrator</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Permissions</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {adminsList.map((admin) => {
                const isCurrentUser = admin.id === currentUserId;
                const isSuper = admin.adminRole === "super_admin";

                return (
                  <tr key={admin.id} className="hover:bg-slate-50/70 transition">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center font-bold text-slate-700 text-xs shrink-0">
                          {admin.username ? admin.username.slice(0, 2).toUpperCase() : "AD"}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                            {admin.username}
                            {isCurrentUser && (
                              <span className="text-[10px] font-medium bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded border border-slate-200">
                                You
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {admin.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      {isSuper ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                          <svg className="w-3 h-3 text-purple-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                          </svg>
                          Super Admin
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Standard Admin
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 max-w-xs">
                      {isSuper ? (
                        <span className="text-slate-500 text-[11px] italic">
                          All Permissions (Unrestricted)
                        </span>
                      ) : admin.adminPermissions?.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {admin.adminPermissions.map((perm) => (
                            <span
                              key={perm}
                              className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded border border-slate-200"
                            >
                              {perm.replace("manage_", "").replace("view_", "")}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-amber-600 text-[11px]">No modules assigned</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4">
                      {admin.status === "active" ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                          Inactive
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedAdminForReset(admin)}
                          title="Reset Password"
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-slate-100 rounded transition"
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                          </svg>
                        </button>

                        {!isCurrentUser && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleStatus(admin)}
                              title={admin.status === "active" ? "Deactivate" : "Activate"}
                              className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded transition"
                            >
                              {admin.status === "active" ? (
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                </svg>
                              ) : (
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(admin)}
                              title="Delete Administrator"
                              className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition"
                            >
                              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                              </svg>
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Modal */}
      <AddAdministratorModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => {
          // Refreshed server side on close
        }}
      />

      {/* Reset Password Modal */}
      {selectedAdminForReset && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-sm font-semibold text-slate-800">
              Reset Password for {selectedAdminForReset.username}
            </h3>
            <p className="text-xs text-slate-500">
              Enter a new password for this administrator.
            </p>

            <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  New Password (min 8 characters)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full text-xs px-3 py-2 border rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedAdminForReset(null)}
                  className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-3 py-1.5 text-xs bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition"
                >
                  Save Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
