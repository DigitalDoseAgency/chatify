"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  IconSearch,
  IconReset,
  IconMegaphone,
  IconUsers,
  IconCheckCircle,
  IconMessageSquare,
  getInitials,
} from "@/components/admin/AdminShell";
import { DeleteUserModal, type DeleteUserTarget } from "@/components/admin/DeleteUserModal";

export default function UserManagementPage() {
  const router = useRouter();
  const { user, usersList, metrics, showToast, deleteUser } = useAdmin();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRole, setSelectedRole] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedWhatsAppStatus, setSelectedWhatsAppStatus] = useState<string>("all");
  const [userToDelete, setUserToDelete] = useState<DeleteUserTarget | null>(null);

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(10);

  // Filtered Users List
  const filteredUsers = useMemo(() => {
    return usersList.filter((u) => {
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

      if (selectedRole !== "all" && u.role !== selectedRole) {
        return false;
      }

      if (selectedStatus !== "all" && u.status !== selectedStatus) {
        return false;
      }

      if (selectedWhatsAppStatus === "connected" && !u.isWhatsAppConnected) {
        return false;
      }
      if (selectedWhatsAppStatus === "disconnected" && u.isWhatsAppConnected) {
        return false;
      }

      return true;
    });
  }, [usersList, searchQuery, selectedRole, selectedStatus, selectedWhatsAppStatus]);

  // Reset to first page on filter change
  const handleFilterChange = (setter: (val: string) => void, value: string) => {
    setter(value);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedRole("all");
    setSelectedStatus("all");
    setSelectedWhatsAppStatus("all");
    setCurrentPage(1);
  };

  // Paged items
  const totalPages = Math.max(1, Math.ceil(filteredUsers.length / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, filteredUsers.length);
  const pagedUsers = filteredUsers.slice(startIndex, endIndex);

  // Export Filtered Records to CSV
  const handleExportFilteredCsv = () => {
    try {
      const headers = ["ID", "Username", "Email", "Phone", "Role", "Status", "WABA Connected", "Ad Account", "Contacts", "Campaigns", "Registered"];
      const rows = filteredUsers.map((u) => [
        u.id,
        `"${(u.username || "").replace(/"/g, '""')}"`,
        u.email,
        u.phoneNumber || "",
        u.role,
        u.status,
        u.isWhatsAppConnected ? "Connected" : "Disconnected",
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
      link.setAttribute("download", `users-export-${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Exported ${filteredUsers.length} user records.`);
    } catch (err) {
      console.error("Export error", err);
      showToast("Failed to export CSV.", "error");
    }
  };

  const hasActiveFilters = searchQuery || selectedRole !== "all" || selectedStatus !== "all" || selectedWhatsAppStatus !== "all";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            User Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Overview of user accounts, roles, and connected integrations.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportFilteredCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition shadow-2xs cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-slate-500">
              <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
              <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
            </svg>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Accounts */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Accounts
            </span>
            <div className="w-7 h-7 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-600">
              <IconUsers className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.total}
            </span>
            <span className="text-xs text-slate-500">users</span>
          </div>
        </div>

        {/* Active Users */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Active Users
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <IconCheckCircle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.active}
            </span>
            <span className="text-xs font-semibold text-emerald-700">
              {metrics.total > 0 ? `${Math.round((metrics.active / metrics.total) * 100)}% active` : "0%"}
            </span>
          </div>
        </div>

        {/* WhatsApp Connected */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              WhatsApp Linked
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <IconMessageSquare className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.connected}
            </span>
            <span className="text-xs text-slate-500">
              {metrics.connectionRate}% connected
            </span>
          </div>
        </div>

        {/* Meta Ads */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Meta Ads Ready
            </span>
            <div className="w-7 h-7 rounded-lg bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-700">
              <IconMegaphone className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.withMetaAds}
            </span>
            <span className="text-xs text-slate-500">accounts</span>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          {/* Search Input */}
          <div className="flex-1 relative">
            <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by name, email, phone, or ID..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-4 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium placeholder:text-slate-400 outline-none focus:bg-white focus:ring-1 focus:ring-slate-400 focus:border-slate-400 transition"
            />
          </div>

          {/* Role Filter */}
          <select
            value={selectedRole}
            onChange={(e) => handleFilterChange(setSelectedRole, e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
          >
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="business">Business</option>
            <option value="user">User</option>
          </select>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => handleFilterChange(setSelectedStatus, e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

          {/* WhatsApp Status Filter */}
          <select
            value={selectedWhatsAppStatus}
            onChange={(e) => handleFilterChange(setSelectedWhatsAppStatus, e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
          >
            <option value="all">All WhatsApp States</option>
            <option value="connected">Connected Only</option>
            <option value="disconnected">Disconnected Only</option>
          </select>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer shrink-0 border border-slate-200"
            >
              <IconReset className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 px-0.5">
          <span>
            Showing <strong className="font-semibold text-slate-800">{filteredUsers.length}</strong> of <strong className="font-semibold text-slate-800">{usersList.length}</strong> accounts
          </span>
          {totalPages > 1 && (
            <span>
              Page <strong className="font-semibold text-slate-800">{currentPage}</strong> of <strong className="font-semibold text-slate-800">{totalPages}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Users Table */}
      <div className="rounded-xl bg-white border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Account</th>
                <th className="px-4 py-3">Role & Status</th>
                <th className="px-4 py-3">WhatsApp WABA</th>
                <th className="px-4 py-3">Meta Ads</th>
                <th className="px-4 py-3">Contacts / Campaigns</th>
                <th className="px-4 py-3">Registered</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedUsers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                    <p className="font-medium text-slate-700">No accounts match your current filters.</p>
                    <p className="text-[11px] text-slate-400 mt-1">Try clearing filters or searching with a different keyword.</p>
                  </td>
                </tr>
              ) : (
                pagedUsers.map((u) => (
                  <tr
                    key={u.id}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                    onClick={() => router.push(`/admin/users/${u.id}`)}
                  >
                    {/* User Identity */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-semibold text-xs shrink-0">
                          {getInitials(u.username, u.email)}
                        </div>
                        <div className="truncate max-w-[200px]">
                          <span className="font-semibold text-slate-900 block truncate">
                            {u.username || "—"}
                          </span>
                          <span className="text-[11px] text-slate-500 block truncate font-mono">
                            {u.email}
                          </span>
                        </div>
                      </div>
                    </td>

                    {/* Role / Status */}
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-1 items-start">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase ${
                            u.role === "admin"
                              ? "bg-purple-50 text-purple-700 border border-purple-200"
                              : u.role === "business"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : "bg-slate-100 text-slate-700 border border-slate-200"
                          }`}
                        >
                          {u.role}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.status === "active" ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          <span className="capitalize">{u.status}</span>
                        </span>
                      </div>
                    </td>

                    {/* WhatsApp Status */}
                    <td className="px-4 py-3">
                      <div className="space-y-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border ${
                            u.isWhatsAppConnected
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              u.isWhatsAppConnected ? "bg-emerald-500" : "bg-slate-400"
                            }`}
                          />
                          {u.isWhatsAppConnected ? "Connected" : "Disconnected"}
                        </span>
                        {u.wabaId && (
                          <span className="block text-[10px] text-slate-500 font-mono truncate max-w-[130px]">
                            {u.wabaId}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Meta Ads Status */}
                    <td className="px-4 py-3">
                      {u.hasMetaAdsToken || u.adAccountId ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700">
                            <IconMegaphone className="w-3 h-3" />
                            <span>Configured</span>
                          </span>
                          {u.adAccountId && (
                            <span className="block text-[10px] text-slate-500 font-mono truncate max-w-[120px]">
                              {u.adAccountId}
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
                        <span className="tabular-nums font-mono">{(u.totalContacts || 0).toLocaleString()} contacts</span>
                        <span className="text-slate-500 text-[10px] block tabular-nums font-mono">
                          {(u.totalCampaigns || 0).toLocaleString()} campaigns
                        </span>
                      </div>
                    </td>

                    {/* Registered */}
                    <td className="px-4 py-3 text-slate-600 text-[11px] whitespace-nowrap font-mono">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString(undefined, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      }) : "—"}
                    </td>

                    {/* Actions */}
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5 justify-end">
                        <Link
                          href={`/admin/subscriptions?search=${encodeURIComponent(u.email)}`}
                          onClick={(e) => e.stopPropagation()}
                          className="px-2 py-1 rounded-md border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-medium text-[11px] transition cursor-pointer shadow-2xs inline-flex items-center gap-1"
                          title="View user subscription, plan, and payments"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3 h-3 text-emerald-700">
                            <rect width="18" height="18" x="3" y="3" rx="2" />
                            <path d="M3 9h18" />
                            <path d="M9 21V9" />
                          </svg>
                          <span>Plan</span>
                        </Link>
                        <Link
                          href={`/admin/users/${u.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition cursor-pointer shadow-2xs inline-flex items-center"
                        >
                          View Details
                        </Link>
                        {user.id !== u.id && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setUserToDelete(u);
                            }}
                            className="p-1.5 rounded-md border border-slate-200 bg-white hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-slate-400 font-medium text-xs transition cursor-pointer shadow-2xs inline-flex items-center"
                            title="Delete user"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                              <path d="M3 6h18" />
                              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {filteredUsers.length > 0 && (
          <div className="p-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
            <div className="flex items-center gap-2">
              <span>Showing {startIndex + 1}–{endIndex} of {filteredUsers.length} records</span>
              <span className="text-slate-300">|</span>
              <div className="flex items-center gap-1.5">
                <span>Per page:</span>
                <select
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="px-2 py-0.5 rounded bg-white border border-slate-200 text-xs text-slate-700 font-medium outline-none cursor-pointer"
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
              >
                Previous
              </button>
              <span className="px-2 text-xs font-semibold text-slate-700">
                {currentPage} / {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete User Confirmation Modal */}
      <DeleteUserModal
        isOpen={Boolean(userToDelete)}
        onClose={() => setUserToDelete(null)}
        user={userToDelete}
        onConfirm={deleteUser}
      />
    </div>
  );
}
