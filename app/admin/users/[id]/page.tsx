"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  IconUsers,
  IconCheckCircle,
  IconMessageSquare,
  IconMegaphone,
  getInitials,
  CopyIconButton,
} from "@/components/admin/AdminShell";
import type { AdminUserCampaign } from "@/lib/db/queries/campaigns";
import { formatMessagingTier } from "@/lib/meta/constants";
import { DeleteUserModal } from "@/components/admin/DeleteUserModal";
import { InvoiceModal } from "@/components/billing/InvoiceModal";

export default function UserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const userId = params?.id as string;

  const { user, usersList, handleCopy, copiedField, showToast, deleteUser } = useAdmin();
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Campaign state
  const [campaigns, setCampaigns] = useState<AdminUserCampaign[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState<boolean>(true);
  const [campaignSearch, setCampaignSearch] = useState<string>("");
  const [campaignStatusFilter, setCampaignStatusFilter] = useState<string>("all");

  // User Details & Invoicing
  const [userDetails, setUserDetails] = useState<any>(null);
  const [isLoadingUserDetails, setIsLoadingUserDetails] = useState(true);
  const [viewingInvoice, setViewingInvoice] = useState<any | null>(null);

  // Fetch user details including subscription
  const fetchUserDetails = useCallback(async () => {
    if (!userId) return;
    setIsLoadingUserDetails(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}`);
      if (!res.ok) throw new Error("Failed to load user details");
      const json = await res.json();
      if (json.success && json.data) {
        setUserDetails(json.data);
      }
    } catch (err) {
      console.error("Failed to load user details:", err);
    } finally {
      setIsLoadingUserDetails(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchUserDetails();
  }, [fetchUserDetails]);

  // Fetch campaigns for this user
  const fetchUserCampaigns = useCallback(async () => {
    if (!userId) return;
    setIsLoadingCampaigns(true);
    try {
      const res = await fetch(`/api/admin/users/${userId}/campaigns`);
      if (!res.ok) throw new Error("Failed to load campaigns");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setCampaigns(json.data);
      }
    } catch (err) {
      console.error("Failed to load user campaigns:", err);
      showToast("Failed to load user campaigns.", "error");
    } finally {
      setIsLoadingCampaigns(false);
    }
  }, [userId, showToast]);

  useEffect(() => {
    fetchUserCampaigns();
  }, [fetchUserCampaigns]);

  // Filtered campaigns
  const filteredCampaigns = useMemo(() => {
    return campaigns.filter((c) => {
      if (campaignStatusFilter !== "all" && c.status !== campaignStatusFilter) {
        return false;
      }
      if (campaignSearch.trim()) {
        const query = campaignSearch.toLowerCase().trim();
        const nameMatch = c.name?.toLowerCase().includes(query);
        const idMatch = c.id?.toLowerCase().includes(query);
        return nameMatch || idMatch;
      }
      return true;
    });
  }, [campaigns, campaignStatusFilter, campaignSearch]);

  // Find target user from admin state
  const targetUser = usersList.find((u) => u.id === userId);

  if (!targetUser) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/admin/users" className="hover:text-slate-800 transition">
            Users
          </Link>
          <span>/</span>
          <span className="font-mono text-slate-800">{userId}</span>
        </div>

        <div className="p-12 rounded-xl bg-white border border-slate-200 text-center space-y-3">
          <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
            <IconUsers className="w-5 h-5" />
          </div>
          <h2 className="text-base font-bold text-slate-900">User Account Not Found</h2>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            No registered user with ID <code className="font-mono text-slate-700 bg-slate-100 px-1 py-0.5 rounded">{userId}</code> exists.
          </p>
          <div className="pt-2">
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#008069] text-white text-xs font-semibold hover:bg-[#00705c] transition"
            >
              Back to Users Directory
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const subDetails = userDetails?.subscriptionDetails;

  return (
    <div className="space-y-6">
      {/* Top Header & Breadcrumbs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition shadow-2xs"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-slate-500">
              <path d="m12 19-7-7 7-7" />
              <path d="M19 12H5" />
            </svg>
            <span>Back to Users</span>
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-semibold text-slate-800">{targetUser.username || "User Details"}</span>
          <span className="font-mono text-[11px] text-slate-400">({targetUser.id.slice(0, 8)}…)</span>
        </div>

        {/* Header Action Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={`/admin/subscriptions?search=${encodeURIComponent(targetUser.email)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-800 transition shadow-2xs"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-emerald-700">
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </svg>
            <span>View Subscription</span>
          </Link>

          {user.id !== targetUser.id && (
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 transition cursor-pointer shadow-2xs"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-red-600">
                <path d="M3 6h18" />
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
              </svg>
              <span>Delete User</span>
            </button>
          )}
        </div>
      </div>

      {/* User Profile Banner */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-12 w-12 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-bold text-base shrink-0">
            {getInitials(targetUser.username, targetUser.email)}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg font-bold text-slate-900">
                {targetUser.username || "Unnamed User"}
              </h2>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                  targetUser.role === "admin"
                    ? "bg-purple-50 text-purple-700 border border-purple-200"
                    : targetUser.role === "business"
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : "bg-slate-100 text-slate-700 border border-slate-200"
                }`}
              >
                {targetUser.role}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border ${
                  targetUser.status === "active"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${targetUser.status === "active" ? "bg-emerald-500" : "bg-slate-400"}`} />
                <span className="capitalize">{targetUser.status}</span>
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">
              {targetUser.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
              targetUser.isWhatsAppConnected
                ? "bg-emerald-50 text-emerald-700 border-emerald-200 font-medium"
                : "bg-slate-100 text-slate-600 border-slate-200"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${targetUser.isWhatsAppConnected ? "bg-emerald-500" : "bg-slate-400"}`} />
            {targetUser.isWhatsAppConnected ? "WABA Connected" : "WABA Disconnected"}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border ${
              targetUser.hasMetaAdsToken || targetUser.adAccountId
                ? "bg-blue-50 text-blue-700 border-blue-200 font-medium"
                : "bg-slate-100 text-slate-600 border-slate-200"
            }`}
          >
            <IconMegaphone className="w-3.5 h-3.5" />
            {targetUser.hasMetaAdsToken || targetUser.adAccountId ? "Meta Ads Configured" : "No Meta Ads"}
          </span>
        </div>
      </div>

      {/* 4 Summary Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Contacts */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
            Total Contacts
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {(targetUser.totalContacts || 0).toLocaleString()}
            </span>
            <span className="text-xs text-slate-400">subscribers</span>
          </div>
        </div>

        {/* Total Campaigns */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
            Campaigns Executed
          </span>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {(targetUser.totalCampaigns || 0).toLocaleString()}
            </span>
            <span className="text-xs text-slate-400">broadcasts</span>
          </div>
        </div>

        {/* WhatsApp WABA */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
            WhatsApp WABA ID
          </span>
          <div className="mt-2 flex items-center gap-1 font-mono text-sm font-semibold text-slate-800">
            <span className="truncate max-w-[140px]">{targetUser.wabaId || "Not Linked"}</span>
            {targetUser.wabaId && (
              <CopyIconButton
                text={targetUser.wabaId}
                label="WABA ID"
                copiedField={copiedField}
                onCopy={handleCopy}
              />
            )}
          </div>
        </div>

        {/* Meta Ad Account */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
            Meta Ad Account
          </span>
          <div className="mt-2 flex items-center gap-1 font-mono text-sm font-semibold text-slate-800">
            <span className="truncate max-w-[140px]">{targetUser.adAccountId || "Unlinked"}</span>
            {targetUser.adAccountId && (
              <CopyIconButton
                text={targetUser.adAccountId}
                label="Ad Account ID"
                copiedField={copiedField}
                onCopy={handleCopy}
              />
            )}
          </div>
        </div>
      </div>

      {/* Two-Column Details Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Card 1: Account Profile & Identity */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-3">
          <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Account Profile
            </h3>
            <span className="text-[11px] text-slate-400">Identity Details</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">User ID</span>
              <div className="flex items-center gap-1">
                <span className="font-mono text-slate-800 truncate max-w-[180px]">{targetUser.id}</span>
                <CopyIconButton
                  text={targetUser.id}
                  label="User ID"
                  copiedField={copiedField}
                  onCopy={handleCopy}
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">Username</span>
              <span className="font-semibold text-slate-900">{targetUser.username || "—"}</span>
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">Email Address</span>
              <div className="flex items-center gap-1">
                <span className="font-mono text-slate-800">{targetUser.email}</span>
                <CopyIconButton
                  text={targetUser.email}
                  label="Email"
                  copiedField={copiedField}
                  onCopy={handleCopy}
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">Phone Number</span>
              <div className="flex items-center gap-1">
                <span className="font-mono text-slate-800">
                  {targetUser.phoneNumber || "None configured"}
                </span>
                {targetUser.phoneNumber && (
                  <CopyIconButton
                    text={targetUser.phoneNumber}
                    label="Phone"
                    copiedField={copiedField}
                    onCopy={handleCopy}
                  />
                )}
              </div>
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">Registered Date</span>
              <span className="font-medium text-slate-800">
                {targetUser.createdAt ? new Date(targetUser.createdAt).toLocaleDateString(undefined, {
                  dateStyle: "medium",
                }) : "—"}
              </span>
            </div>
          </div>
        </div>

        {/* Card 2: WhatsApp & Meta Setup */}
        <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-3">
          <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              WhatsApp & Meta Setup
            </h3>
            <span className="text-[11px] text-slate-400">Integration</span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">WABA ID</span>
              {targetUser.wabaId ? (
                <div className="flex items-center gap-1 font-mono text-slate-800">
                  <span>{targetUser.wabaId}</span>
                  <CopyIconButton
                    text={targetUser.wabaId}
                    label="WABA ID"
                    copiedField={copiedField}
                    onCopy={handleCopy}
                  />
                </div>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">Phone Number ID</span>
              {targetUser.phoneNumberId ? (
                <div className="flex items-center gap-1 font-mono text-slate-800">
                  <span>{targetUser.phoneNumberId}</span>
                  <CopyIconButton
                    text={targetUser.phoneNumberId}
                    label="Phone Number ID"
                    copiedField={copiedField}
                    onCopy={handleCopy}
                  />
                </div>
              ) : (
                <span className="text-slate-400">—</span>
              )}
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">Messaging Limit</span>
              <span className="font-semibold text-slate-800">
                {formatMessagingTier(targetUser.messageLimitByMeta).badge}
              </span>
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">Meta Ad Account ID</span>
              {targetUser.adAccountId ? (
                <div className="flex items-center gap-1 font-mono text-blue-700 font-semibold">
                  <span>{targetUser.adAccountId}</span>
                  <CopyIconButton
                    text={targetUser.adAccountId}
                    label="Ad Account ID"
                    copiedField={copiedField}
                    onCopy={handleCopy}
                  />
                </div>
              ) : (
                <span className="text-slate-400">Not configured</span>
              )}
            </div>

            <div className="flex items-center justify-between p-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 font-medium">In-Chat Cart</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                  targetUser.isCartEnabled
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {targetUser.isCartEnabled ? "Enabled" : "Disabled"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Subscription & Billing Section */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Subscription & Payments
            </h3>
            {subDetails?.subscription?.status && (
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  subDetails.subscription.status === "active"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-blue-50 text-blue-700 border border-blue-200"
                }`}
              >
                {subDetails.subscription.status}
              </span>
            )}
          </div>

          <Link
            href={`/admin/subscriptions?search=${encodeURIComponent(targetUser.email)}`}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 hover:underline"
          >
            Manage in Subscriptions &rarr;
          </Link>
        </div>

        {isLoadingUserDetails ? (
          <div className="p-8 text-center text-slate-400 space-y-2">
            <span className="w-5 h-5 rounded-full border-2 border-slate-200 border-t-[#008069] animate-spin inline-block" />
            <p className="text-xs">Loading subscription details...</p>
          </div>
        ) : !subDetails ? (
          <div className="p-6 text-center text-slate-500 space-y-2">
            <p className="font-semibold text-xs text-slate-700">No active subscription found</p>
            <p className="text-[11px] text-slate-400">This account has not subscribed to a platform plan yet.</p>
            <div className="pt-1">
              <Link
                href="/admin/plans?tab=allocations"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#008069] text-white text-xs font-semibold hover:bg-[#00705c] transition"
              >
                Assign Plan
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {/* 4 Overview Mini Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Assigned Plan</span>
                <p className="font-bold text-slate-900 text-sm mt-0.5 truncate">
                  {subDetails.plan?.name || "Standard Plan"}
                </p>
                <span className="text-[11px] text-slate-500 font-mono block">
                  {subDetails.plan ? (parseFloat(subDetails.plan.price) === 0 ? "Free" : `₹${subDetails.plan.price} / ${subDetails.plan.billingCycle}`) : "—"}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Subscribed Date</span>
                <p className="font-bold text-slate-900 text-sm mt-0.5">
                  {subDetails.subscribedAt ? new Date(subDetails.subscribedAt).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }) : "—"}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Amount Paid</span>
                <p className="font-bold text-emerald-700 text-base mt-0.5 tabular-nums">
                  ₹{(subDetails.totalPaid || 0).toFixed(2)}
                </p>
                <span className="text-[10px] text-slate-400 block">
                  {subDetails.invoicesCount || 0} {subDetails.invoicesCount === 1 ? "invoice" : "invoices"}
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-400 block">Status / Renewal</span>
                <p className="font-bold text-slate-900 text-sm mt-0.5 capitalize">
                  {subDetails.subscription?.status || "Active"}
                </p>
                <span className="text-[10px] text-slate-500 block truncate">
                  {subDetails.subscription?.currentPeriodEnd
                    ? `Renews ${new Date(subDetails.subscription.currentPeriodEnd).toLocaleDateString()}`
                    : "Active"}
                </span>
              </div>
            </div>

            {/* Invoices Table */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 block">
                Payment Invoices ({subDetails.invoices?.length || 0})
              </span>

              <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
                {(!subDetails.invoices || subDetails.invoices.length === 0) ? (
                  <div className="p-4 text-center text-xs text-slate-400">
                    No payment invoices recorded yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Reference</th>
                          <th className="py-2.5 px-3">Description</th>
                          <th className="py-2.5 px-3">Amount</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Invoice</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {subDetails.invoices.map((inv: any) => {
                          const invAmt = parseFloat(inv.amountPaid || inv.amountDue || "0");
                          const paidDate = inv.paidAt || inv.createdAt;

                          return (
                            <tr key={inv.id} className="hover:bg-slate-50/60">
                              <td className="py-2 px-3 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                                {paidDate ? new Date(paidDate).toLocaleDateString() : "—"}
                              </td>
                              <td className="py-2 px-3 font-mono text-[11px] text-slate-800">
                                <span className="truncate max-w-[130px] block">{inv.providerInvoiceId}</span>
                              </td>
                              <td className="py-2 px-3 text-slate-700">
                                {subDetails.plan?.name ? `${subDetails.plan.name} Subscription` : "Subscription Invoice"}
                              </td>
                              <td className="py-2 px-3 font-bold text-slate-900 tabular-nums">
                                ₹{invAmt.toFixed(2)}
                              </td>
                              <td className="py-2 px-3">
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                    inv.status === "paid"
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                      : "bg-amber-50 text-amber-700 border border-amber-200"
                                  }`}
                                >
                                  {inv.status}
                                </span>
                              </td>
                              <td className="py-2 px-3 text-right">
                                <button
                                  type="button"
                                  onClick={() => setViewingInvoice(inv)}
                                  className="text-xs text-emerald-700 hover:text-emerald-800 hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
                                >
                                  <span>View Invoice</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Broadcast Campaigns Section */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
              Broadcast Campaigns ({campaigns.length})
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={campaignSearch}
              onChange={(e) => setCampaignSearch(e.target.value)}
              placeholder="Search campaigns..."
              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs bg-slate-50 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-slate-400"
            />
            <select
              value={campaignStatusFilter}
              onChange={(e) => setCampaignStatusFilter(e.target.value)}
              className="px-2 py-1 rounded-lg border border-slate-200 text-xs bg-slate-50 text-slate-700 focus:bg-white outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>

        {isLoadingCampaigns && campaigns.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400 space-y-1">
            <span className="w-5 h-5 rounded-full border-2 border-slate-200 border-t-[#008069] animate-spin inline-block" />
            <p>Loading campaigns...</p>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            {campaigns.length === 0 ? "No campaigns created by this user yet." : "No campaigns match your filter."}
          </div>
        ) : (
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[10px] font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3">Campaign</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Targeting</th>
                    <th className="py-2.5 px-3">Dispatched / Total</th>
                    <th className="py-2.5 px-3">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredCampaigns.map((c) => {
                    const stats = c.stats || { total: 0, sent: 0, delivered: 0, read: 0 };
                    const deliveredTotal = (stats.delivered || 0) + (stats.sent || 0);

                    return (
                      <tr key={c.id} className="hover:bg-slate-50/60">
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-900 block">{c.name}</span>
                          <span className="font-mono text-[10px] text-slate-400">{c.id.slice(0, 8)}…</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              c.status === "active"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : c.status === "completed"
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : c.status === "pending"
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${c.status === "active" ? "bg-emerald-500" : "bg-slate-400"}`} />
                            {c.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 capitalize">
                          {c.gender || "All"} {c.ageRange ? `· ${c.ageRange} yrs` : ""}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 font-mono">
                          {deliveredTotal} / {(stats.total || 0).toLocaleString()}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 whitespace-nowrap">
                          {c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Danger Zone */}
      {user.id !== targetUser.id && (
        <div className="p-4 rounded-xl bg-red-50/40 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-bold text-red-900 uppercase tracking-wider">
              Danger Zone: Account Deletion
            </h4>
            <p className="text-xs text-red-700 mt-0.5">
              Permanently remove this account and all connected resources.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-xs transition cursor-pointer shadow-2xs inline-flex items-center gap-1.5 self-start sm:self-center"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
              <path d="M3 6h18" />
              <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
              <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            </svg>
            <span>Delete User</span>
          </button>
        </div>
      )}

      {/* Delete User Confirmation Modal */}
      <DeleteUserModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        user={targetUser}
        onConfirm={async (id: string) => {
          const success = await deleteUser(id);
          if (success) {
            router.push("/admin/users");
          }
          return success;
        }}
      />

      {/* Invoice Detail Modal */}
      {viewingInvoice && (
        <InvoiceModal
          isOpen={Boolean(viewingInvoice)}
          onClose={() => setViewingInvoice(null)}
          invoice={viewingInvoice}
          customer={{
            name: targetUser?.username || "Subscriber",
            email: targetUser?.email || undefined,
            phone: targetUser?.phoneNumber || undefined,
          }}
          plan={subDetails?.plan}
          subscription={subDetails?.subscription}
        />
      )}
    </div>
  );
}
