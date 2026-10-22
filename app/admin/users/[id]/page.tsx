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
  IconCopy,
  IconCheck,
  IconArrowRight,
  IconRefresh,
  IconSearch,
  IconClose,
  IconExternalLink,
  getInitials,
  CopyIconButton,
} from "@/components/admin/AdminShell";
import type { AdminUserCampaign } from "@/lib/db/queries/campaigns";
import { formatMessagingTier } from "@/lib/meta/constants";
import { DeleteUserModal } from "@/components/admin/DeleteUserModal";

/* ========================================================================= */
/* SVG Icons for User Details Page                                           */
/* ========================================================================= */

function IconArrowLeft({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  );
}

function IconShoppingBag({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
      <path d="M3 6h18" />
      <path d="M16 10a4 4 0 0 1-8 0" />
    </svg>
  );
}

function IconShieldCheck({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

function IconCode({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  );
}

export default function UserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const userId = params?.id as string;

  const { user, usersList, handleCopy, copiedField, showToast, deleteUser } = useAdmin();
  const [showRawJson, setShowRawJson] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Campaign state and metrics
  const [campaigns, setCampaigns] = useState<AdminUserCampaign[]>([]);
  const [isLoadingCampaigns, setIsLoadingCampaigns] = useState<boolean>(true);
  const [campaignSearch, setCampaignSearch] = useState<string>("");
  const [campaignStatusFilter, setCampaignStatusFilter] = useState<string>("all");
  const [inspectingCampaign, setInspectingCampaign] = useState<AdminUserCampaign | null>(null);
  const [inspectRawJson, setInspectRawJson] = useState<boolean>(false);

  // User Details (includes Plan & Subscription from /api/admin/users/[id])
  const [userDetails, setUserDetails] = useState<any>(null);
  const [isLoadingUserDetails, setIsLoadingUserDetails] = useState(true);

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

  // Aggregate metrics across user's campaigns
  const campaignMetrics = useMemo(() => {
    const total = campaigns.length;
    const active = campaigns.filter((c) => c.status === "active").length;
    const completed = campaigns.filter((c) => c.status === "completed").length;
    const pending = campaigns.filter((c) => c.status === "pending").length;
    const failed = campaigns.filter((c) => c.status === "failed").length;
    const inactive = campaigns.filter((c) => c.status === "inactive").length;

    const totalMessages = campaigns.reduce((sum, c) => sum + (c.stats?.total || 0), 0);
    const totalSent = campaigns.reduce((sum, c) => sum + (c.stats?.sent || 0), 0);
    const totalDelivered = campaigns.reduce((sum, c) => sum + (c.stats?.delivered || 0), 0);
    const totalRead = campaigns.reduce((sum, c) => sum + (c.stats?.read || 0), 0);
    const totalFailed = campaigns.reduce((sum, c) => sum + (c.stats?.failed || 0), 0);

    const overallDelivered = totalSent + totalDelivered + totalRead;
    const aggregateDeliveryRate = totalMessages > 0 ? Math.round((overallDelivered / totalMessages) * 100) : 0;
    const aggregateReadRate = overallDelivered > 0 ? Math.round((totalRead / overallDelivered) * 100) : 0;

    return {
      total,
      active,
      completed,
      pending,
      failed,
      inactive,
      totalMessages,
      totalDelivered: overallDelivered,
      totalRead,
      totalFailed,
      aggregateDeliveryRate,
      aggregateReadRate,
    };
  }, [campaigns]);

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
        const templateName = (c.whatsappTemplateData as Record<string, unknown>)?.name as string | undefined;
        const templateMatch = templateName?.toLowerCase().includes(query);
        return nameMatch || idMatch || Boolean(templateMatch);
      }
      return true;
    });
  }, [campaigns, campaignStatusFilter, campaignSearch]);

  // Find the requested user from the admin state
  const targetUser = usersList.find((u) => u.id === userId);

  if (!targetUser) {
    return (
      <div className="space-y-6 animate-in fade-in-50 duration-200">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link href="/admin/users" className="hover:text-slate-800 transition">
            Users
          </Link>
          <span>/</span>
          <span className="font-mono text-slate-800 truncate max-w-[200px]">{userId}</span>
        </div>

        <div className="p-8 sm:p-12 rounded-xl bg-white border border-slate-200/80 shadow-xs text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 text-slate-500 flex items-center justify-center mx-auto">
            <IconUsers className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-slate-900">User Account Not Found</h2>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              No registered tenant with ID <code className="font-mono text-slate-700 bg-slate-100 px-1 py-0.5 rounded">{userId}</code> was found in the platform database.
            </p>
          </div>
          <div className="pt-2">
            <Link
              href="/admin/users"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer shadow-2xs"
            >
              <IconArrowLeft className="w-4 h-4" />
              <span>Return to Users Directory</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const subDetails = userDetails?.subscriptionDetails;

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Top Breadcrumbs & Back Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 font-medium transition shadow-2xs cursor-pointer"
          >
            <IconArrowLeft className="w-3.5 h-3.5 text-slate-500" />
            <span>Back to Users</span>
          </Link>
          <span className="text-slate-300">/</span>
          <span className="font-medium text-slate-700">
            {targetUser.username || "User Details"}
          </span>
          <span className="font-mono text-[11px] text-slate-400">({targetUser.id.slice(0, 8)}…)</span>
        </div>

        {/* Quick Action Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const dump = JSON.stringify(targetUser, null, 2);
              navigator.clipboard.writeText(dump);
              showToast("Full User JSON record copied to clipboard!");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer shadow-2xs"
          >
            <IconCopy className="w-3.5 h-3.5 text-slate-500" />
            <span>Copy JSON Record</span>
          </button>

          {user.id !== targetUser.id && (
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 transition cursor-pointer shadow-2xs"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                <path d="M3 6h18" />
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
              </svg>
              <span>Delete User</span>
            </button>
          )}
        </div>
      </div>

      {/* Hero Profile Banner Card */}
      <div className="p-6 sm:p-7 rounded-xl bg-white border border-slate-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start sm:items-center gap-4">
          <div className="h-14 w-14 rounded-xl bg-slate-100 text-slate-800 border border-slate-200 flex items-center justify-center font-bold text-lg shrink-0 shadow-2xs">
            {getInitials(targetUser.username, targetUser.email)}
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-bold tracking-tight text-slate-900">
                {targetUser.username || "Unnamed User"}
              </h2>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase ${
                  targetUser.role === "admin"
                    ? "bg-purple-50 text-purple-700 border border-purple-200/60"
                    : targetUser.role === "business"
                    ? "bg-blue-50 text-blue-700 border border-blue-200/60"
                    : "bg-slate-100 text-slate-700 border border-slate-200/60"
                }`}
              >
                {targetUser.role}
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border ${
                  targetUser.status === "active"
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                    : "bg-slate-100 text-slate-600 border border-slate-200/60"
                }`}
              >
                <span className={`w-1.5 h-1.5 rounded-full ${targetUser.status === "active" ? "bg-emerald-500" : "bg-slate-400"}`} />
                {targetUser.status}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono">
              {targetUser.email}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 md:pt-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border ${
              targetUser.isWhatsAppConnected
                ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                : "bg-slate-100 text-slate-500 border-slate-200/70"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${targetUser.isWhatsAppConnected ? "bg-emerald-500" : "bg-slate-400"}`} />
            {targetUser.isWhatsAppConnected ? "WABA Connected" : "WABA Disconnected"}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium border ${
              targetUser.hasMetaAdsToken || targetUser.adAccountId
                ? "bg-blue-50 text-blue-700 border-blue-200/70"
                : "bg-slate-100 text-slate-500 border-slate-200/70"
            }`}
          >
            <IconMegaphone className="w-3.5 h-3.5" />
            {targetUser.hasMetaAdsToken || targetUser.adAccountId ? "Meta Ads Configured" : "No Meta Ads"}
          </span>
          <Link
            href={`/admin/subscriptions?search=${encodeURIComponent(targetUser.email)}`}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border border-emerald-300/80 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition shadow-2xs"
            title="Inspect Razorpay subscription, trial, billing profile, and actions"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-emerald-600">
              <rect width="20" height="14" x="2" y="5" rx="2" />
              <line x1="2" x2="22" y1="10" y2="10" />
            </svg>
            <span>View Subscription & Mandate</span>
          </Link>
        </div>
      </div>

      {/* 4 Core Summary Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Contacts */}
        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Total Contacts
            </span>
            <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-emerald-50 border border-emerald-200/60 text-emerald-700">
              <IconUsers className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {targetUser.totalContacts.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 font-medium">subscribers</span>
          </div>
        </div>

        {/* Total Campaigns */}
        <a
          href="#campaigns-section"
          className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs hover:border-blue-300 hover:shadow-sm transition cursor-pointer group block"
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 group-hover:text-blue-600 transition">
              Campaigns Executed
            </span>
            <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-blue-50 border border-blue-200/60 text-blue-700 group-hover:bg-blue-100 transition">
              <IconMegaphone className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
              {targetUser.totalCampaigns.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 font-medium group-hover:text-blue-600 transition">
              broadcasts ↓
            </span>
          </div>
        </a>

        {/* WhatsApp Integration */}
        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              WhatsApp WABA
            </span>
            <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-slate-50 border border-slate-200/60 text-slate-700">
              <IconMessageSquare className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 font-mono truncate">
              {targetUser.wabaId || "Not Linked"}
            </span>
          </div>
          <span className="text-[11px] text-slate-400 block mt-1">
            {targetUser.phoneNumberId ? `Phone ID: ${targetUser.phoneNumberId}` : "No phone number linked"}
          </span>
        </div>

        {/* Meta Ads Account */}
        <div className="p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Meta Ad Account
            </span>
            <div className="h-8 w-8 rounded-lg flex items-center justify-center bg-purple-50 border border-purple-200/60 text-purple-700">
              <IconShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-sm sm:text-base font-bold tracking-tight text-slate-900 font-mono truncate">
              {targetUser.adAccountId || "Unlinked"}
            </span>
          </div>
          <span className="text-[11px] text-slate-400 block mt-1">
            {targetUser.hasMetaAdsToken ? "Dedicated token active" : "Default gateway"}
          </span>
        </div>
      </div>

      {/* SECTION: Plan & Subscription Details */}
      <div className="rounded-xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <rect width="18" height="18" x="3" y="3" rx="2" />
                  <path d="M3 9h18" />
                  <path d="M9 21V9" />
                </svg>
              </div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
                Active Plan & Subscription Lifecycle
              </h3>
              {subDetails?.subscription?.status && (
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                    subDetails.subscription.status === "active"
                      ? "bg-emerald-100 text-emerald-800"
                      : subDetails.subscription.status === "trialing"
                      ? "bg-blue-100 text-blue-800"
                      : subDetails.subscription.status === "past_due"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {subDetails.subscription.status}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Live subscription entitlement, subscribed date, mandate verification status, and full transaction history.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href={`/admin/subscriptions?search=${encodeURIComponent(targetUser.email)}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition shadow-2xs"
            >
              <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              <span>Manage in Subscriptions</span>
            </Link>
          </div>
        </div>

        {isLoadingUserDetails ? (
          <div className="p-12 text-center text-slate-400 space-y-2">
            <span className="w-6 h-6 rounded-full border-2 border-slate-200 border-t-[#008069] animate-spin inline-block" />
            <p className="text-xs">Loading plan and billing details...</p>
          </div>
        ) : !subDetails ? (
          <div className="p-8 text-center text-slate-500 space-y-2">
            <p className="font-semibold text-xs text-slate-700">No Active Subscription Found</p>
            <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
              This tenant has not yet subscribed to a platform plan or initialized an auto-debit session.
            </p>
            <div className="pt-2">
              <Link
                href="/admin/plans?tab=allocations"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#008069] text-white text-xs font-bold shadow-xs hover:bg-[#00725c] transition"
              >
                <span>Assign Plan</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="p-5 sm:p-6 space-y-5">
            {/* 4 Overview Metric Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {/* Card 1: Plan Tier */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Assigned Plan
                </span>
                <p className="font-bold text-slate-900 text-sm mt-1 truncate">
                  {subDetails.plan?.name || "Standard Plan"}
                </p>
                <span className="text-[11px] text-slate-500 font-mono block mt-0.5">
                  {subDetails.plan ? (parseFloat(subDetails.plan.price) === 0 ? "Free" : `₹${subDetails.plan.price} / ${subDetails.plan.billingCycle}`) : "—"}
                </span>
              </div>

              {/* Card 2: Subscribed Date */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Subscribed Date
                </span>
                <p className="font-bold text-slate-900 text-sm mt-1">
                  {new Date(subDetails.subscribedAt).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                <span className="text-[11px] text-slate-500 font-mono block mt-0.5">
                  {new Date(subDetails.subscribedAt).toLocaleTimeString(undefined, {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>

              {/* Card 3: Total Paid */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Total Amount Paid
                </span>
                <p className="font-bold text-emerald-700 text-base mt-1 tabular-nums">
                  ₹{subDetails.totalPaid.toFixed(2)}
                </p>
                <span className="text-[10px] text-slate-500 block mt-0.5">
                  {subDetails.invoicesCount} {subDetails.invoicesCount === 1 ? "payment" : "payments"} recorded
                </span>
              </div>

              {/* Card 4: Next Renewal / End */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  {subDetails.subscription?.status === "trialing" ? "Trial Expiry" : "Next Cycle Debit"}
                </span>
                <p className="font-bold text-slate-900 text-sm mt-1">
                  {new Date(
                    subDetails.subscription?.trialEndsAt || subDetails.subscription?.currentPeriodEnd || new Date()
                  ).toLocaleDateString(undefined, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
                <span className="text-[10px] text-slate-500 block mt-0.5 truncate">
                  {subDetails.subscription?.cancelAtPeriodEnd
                    ? "Cancels at period end"
                    : subDetails.plan
                    ? `₹${subDetails.plan.price} auto-debit`
                    : "Active"}
                </span>
              </div>
            </div>

            {/* FULL PLAN SUBSCRIPTION PAYMENT SETTLED CARD */}
            {subDetails.fullPayment && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                      <IconCheckCircle className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                        Full Plan Subscription Payment (₹{subDetails.fullPayment.amount.toFixed(2)} Paid)
                      </h4>
                      <p className="text-[11px] text-emerald-800">
                        Direct subscription payment settled via Razorpay for {subDetails.plan?.name || "assigned plan"}. Access entitlements active.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shadow-2xs">
                    <IconCheck className="w-3 h-3 text-white" />
                    <span>Full Payment Settled</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-emerald-200 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-emerald-800 block">Total Amount Settled</span>
                    <span className="font-bold text-emerald-950 text-sm">₹{subDetails.fullPayment.amount.toFixed(2)} {subDetails.fullPayment.currency}</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-emerald-800 block">Payment Reference ID</span>
                    <div className="flex items-center gap-1 font-mono text-[11px] text-emerald-950 font-semibold">
                      <span className="truncate max-w-[130px] select-all">
                        {subDetails.fullPayment.paymentId || "Auto-debit Settled"}
                      </span>
                      {subDetails.fullPayment.paymentId && (
                        <CopyIconButton
                          text={subDetails.fullPayment.paymentId}
                          label="Payment ID"
                          copiedField={copiedField}
                          onCopy={handleCopy}
                        />
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-emerald-800 block">Settled At</span>
                    <span className="text-[11px] text-emerald-950 font-medium">
                      {new Date(subDetails.fullPayment.paidAt || subDetails.subscribedAt).toLocaleString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-emerald-800 block">Payment Mode</span>
                    <span className="text-[11px] text-emerald-950 font-medium">
                      UPI AutoPay / e-Mandate
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* DEDICATED ₹2.00 MANDATE VERIFICATION & AUTHORIZATION HIGHLIGHT */}
            {subDetails.mandatePayment && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                      <IconShieldCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-blue-950 uppercase tracking-wider">
                        Mandate Authorization Charge (₹2.00 Paid)
                      </h4>
                      <p className="text-[11px] text-blue-800">
                        Refundable authorization charge debited through Razorpay Checkout to register recurring auto-debit consent with bank.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
                    <IconCheck className="w-3 h-3 text-blue-600" />
                    <span>Verified & Authorized</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-blue-200/70 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-blue-700 block">Amount Paid</span>
                    <span className="font-bold text-blue-950 text-sm">₹2.00 INR</span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-blue-700 block">Payment Reference ID</span>
                    <div className="flex items-center gap-1 font-mono text-[11px] text-blue-950 font-semibold">
                      <span className="truncate max-w-[130px] select-all">
                        {subDetails.mandatePayment.paymentId || "Auto-mandate verified"}
                      </span>
                      {subDetails.mandatePayment.paymentId && (
                        <CopyIconButton
                          text={subDetails.mandatePayment.paymentId}
                          label="Payment ID"
                          copiedField={copiedField}
                          onCopy={handleCopy}
                        />
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-blue-700 block">Authorized At</span>
                    <span className="text-[11px] text-blue-950 font-medium">
                      {new Date(subDetails.mandatePayment.authorizedAt || subDetails.subscribedAt).toLocaleString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-semibold text-blue-700 block">Mandate Method</span>
                    <span className="text-[11px] text-blue-950 font-medium">
                      UPI Autopay / e-Mandate
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Invoices & Payment Ledger Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Payment History & Invoices Ledger ({subDetails.invoices?.length || 0})
                </h4>
                <span className="text-[11px] font-semibold text-slate-600">
                  Total Collected: ₹{subDetails.totalPaid.toFixed(2)}
                </span>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden bg-white text-xs">
                {(!subDetails.invoices || subDetails.invoices.length === 0) ? (
                  <div className="p-6 text-center text-slate-500 space-y-1">
                    <p className="font-medium text-xs text-slate-700">No Invoices Generated Yet</p>
                    <p className="text-[11px] text-slate-400">
                      Payment invoices will appear here upon settlement via Razorpay.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[10px] uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">Date</th>
                          <th className="py-2.5 px-3">Reference / ID</th>
                          <th className="py-2.5 px-3">Description</th>
                          <th className="py-2.5 px-3">Amount</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Receipt / Link</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {subDetails.invoices.map((inv: any) => {
                          const invAmt = parseFloat(inv.amountPaid || inv.amountDue || "0");
                          const isFullPlanInv = invAmt > 5.0;
                          const isMandateInv = invAmt <= 5.0;
                          const paidDate = inv.paidAt || inv.createdAt;

                          return (
                            <tr key={inv.id} className="hover:bg-slate-50/60">
                              <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                                {paidDate ? new Date(paidDate).toLocaleDateString() : "—"}
                              </td>
                              <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800">
                                <div className="flex items-center gap-1">
                                  <span className="truncate max-w-[140px] select-all">{inv.providerInvoiceId}</span>
                                  <CopyIconButton
                                    text={inv.providerInvoiceId}
                                    label="Reference ID"
                                    copiedField={copiedField}
                                    onCopy={handleCopy}
                                  />
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-slate-700">
                                {isFullPlanInv ? (
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-semibold text-slate-900">
                                      {subDetails.plan?.name || "Plan"} Full Subscription Payment
                                    </span>
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                      Full Payment
                                    </span>
                                  </div>
                                ) : isMandateInv ? (
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-semibold text-blue-900">
                                      ₹2.00 Mandate Authorization Charge
                                    </span>
                                    <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                      Refundable Token
                                    </span>
                                  </div>
                                ) : (
                                  <span>{subDetails.plan?.name || "Subscription"} Invoice</span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 font-bold text-slate-900 tabular-nums">
                                ₹{invAmt.toFixed(2)}
                              </td>
                              <td className="py-2.5 px-3">
                                <span
                                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                    inv.status === "paid"
                                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                      : "bg-amber-50 text-amber-700 border border-amber-200"
                                  }`}
                                >
                                  {inv.status}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-right">
                                {inv.hostedInvoiceUrl ? (
                                  <a
                                    href={inv.hostedInvoiceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-indigo-600 hover:text-indigo-800 hover:underline inline-flex items-center gap-1 font-semibold"
                                  >
                                    <span>View Receipt</span>
                                    <IconExternalLink className="w-3 h-3" />
                                  </a>
                                ) : (
                                  <span className="text-[10px] text-slate-400 font-mono">Gateway Receipt</span>
                                )}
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

            {/* Quotas & Capacity Limits Box */}
            {subDetails.plan && (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                  Plan Quotas & Entitlements
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Max Messages</span>
                    <span className="font-bold text-slate-800 font-mono">
                      {subDetails.plan.maxMessages !== null ? Number(subDetails.plan.maxMessages).toLocaleString() : "Unlimited"}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Max Contacts</span>
                    <span className="font-bold text-slate-800 font-mono">
                      {Number(subDetails.plan.maxContacts).toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">WhatsApp Numbers</span>
                    <span className="font-bold text-slate-800 font-mono">
                      {subDetails.plan.maxWhatsappNumbers}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Team Members</span>
                    <span className="font-bold text-slate-800 font-mono">
                      {subDetails.plan.maxTeamMembers} seats
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Details Grid: 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Section 1: Account Profile & Identity */}
        <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Account Profile & Identity
            </h3>
            <span className="text-[11px] text-slate-400">System Records</span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">User Database ID</span>
              <div className="flex items-center gap-1">
                <span className="font-mono text-slate-800 font-medium truncate max-w-[200px]">{targetUser.id}</span>
                <CopyIconButton
                  text={targetUser.id}
                  label="User ID"
                  copiedField={copiedField}
                  onCopy={handleCopy}
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Username</span>
              <span className="font-semibold text-slate-900">{targetUser.username || "—"}</span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Email Address</span>
              <div className="flex items-center gap-1">
                <span className="font-mono text-slate-800 font-medium">{targetUser.email}</span>
                <CopyIconButton
                  text={targetUser.email}
                  label="Email"
                  copiedField={copiedField}
                  onCopy={handleCopy}
                />
              </div>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Registered Contact Phone</span>
              <div className="flex items-center gap-1">
                <span className="font-mono text-slate-800 font-medium">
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

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Registration Date</span>
              <span className="font-medium text-slate-800">
                {new Date(targetUser.createdAt).toLocaleString(undefined, {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </span>
            </div>

            {targetUser.updatedAt && (
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
                <span className="text-slate-500 font-medium">Last Profile Update</span>
                <span className="font-medium text-slate-800">
                  {new Date(targetUser.updatedAt).toLocaleString(undefined, {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Section 2: WhatsApp Cloud API Configuration */}
        <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Meta WhatsApp Cloud API
            </h3>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-medium border ${
                targetUser.isWhatsAppConnected
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                  : "bg-slate-100 text-slate-500 border-slate-200/60"
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${targetUser.isWhatsAppConnected ? "bg-emerald-500" : "bg-slate-400"}`} />
              {targetUser.isWhatsAppConnected ? "API Live" : "Inactive"}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">WABA ID</span>
              {targetUser.wabaId ? (
                <div className="flex items-center gap-1">
                  <span className="font-mono text-slate-800 font-medium">{targetUser.wabaId}</span>
                  <CopyIconButton
                    text={targetUser.wabaId}
                    label="WABA ID"
                    copiedField={copiedField}
                    onCopy={handleCopy}
                  />
                </div>
              ) : (
                <span className="text-slate-400 font-mono">—</span>
              )}
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Phone Number ID</span>
              {targetUser.phoneNumberId ? (
                <div className="flex items-center gap-1">
                  <span className="font-mono text-slate-800 font-medium">{targetUser.phoneNumberId}</span>
                  <CopyIconButton
                    text={targetUser.phoneNumberId}
                    label="Phone Number ID"
                    copiedField={copiedField}
                    onCopy={handleCopy}
                  />
                </div>
              ) : (
                <span className="text-slate-400 font-mono">—</span>
              )}
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Messaging Limit (Meta Tier)</span>
              <span className="font-semibold text-slate-800 text-xs">
                {formatMessagingTier(targetUser.messageLimitByMeta).badge}
              </span>
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Webhook Routing Status</span>
              <span className="font-mono text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200/60">
                /api/whatsapp/webhook verified
              </span>
            </div>
          </div>
        </div>

        {/* Section 3: Meta Ads & Marketing API */}
        <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Meta Ads & Conversions API (CAPI)
            </h3>
            <span className="text-[11px] text-slate-400">Paid Acquisition</span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Meta Ad Account ID</span>
              {targetUser.adAccountId ? (
                <div className="flex items-center gap-1">
                  <span className="font-mono text-blue-700 font-medium">{targetUser.adAccountId}</span>
                  <CopyIconButton
                    text={targetUser.adAccountId}
                    label="Ad Account ID"
                    copiedField={copiedField}
                    onCopy={handleCopy}
                  />
                </div>
              ) : (
                <span className="text-slate-400 font-mono">Not configured</span>
              )}
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Facebook Page ID</span>
              {targetUser.facebookPageId ? (
                <div className="flex items-center gap-1">
                  <span className="font-mono text-slate-800 font-medium">{targetUser.facebookPageId}</span>
                  <CopyIconButton
                    text={targetUser.facebookPageId}
                    label="Facebook Page ID"
                    copiedField={copiedField}
                    onCopy={handleCopy}
                  />
                </div>
              ) : (
                <span className="text-slate-400 font-mono">Not configured</span>
              )}
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Meta Dataset (Pixel) ID</span>
              {targetUser.metaDatasetId ? (
                <div className="flex items-center gap-1">
                  <span className="font-mono text-slate-800 font-medium">{targetUser.metaDatasetId}</span>
                  <CopyIconButton
                    text={targetUser.metaDatasetId}
                    label="Dataset ID"
                    copiedField={copiedField}
                    onCopy={handleCopy}
                  />
                </div>
              ) : (
                <span className="text-slate-400 font-mono">Not configured</span>
              )}
            </div>

            <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <span className="text-slate-500 font-medium">Dedicated System User Token</span>
              <span
                className={`font-semibold ${
                  targetUser.hasMetaAdsToken ? "text-emerald-700" : "text-slate-400"
                }`}
              >
                {targetUser.hasMetaAdsToken ? "Configured & Verified" : "None (uses system default)"}
              </span>
            </div>
          </div>
        </div>

        {/* Section 4: Commerce & Catalog Settings */}
        <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-1 border-b border-slate-100">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Commerce & Catalog Capabilities
            </h3>
            <span className="text-[11px] text-slate-400">Shopping Cart</span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <div>
                <span className="font-semibold text-slate-800 block">WhatsApp In-Chat Cart</span>
                <span className="text-[11px] text-slate-500">Allow customers to add items to cart inside WhatsApp messages</span>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
                  targetUser.isCartEnabled
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                    : "bg-slate-100 text-slate-500 border-slate-200/60"
                }`}
              >
                {targetUser.isCartEnabled ? "Enabled" : "Disabled"}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50/75 border border-slate-200/60">
              <div>
                <span className="font-semibold text-slate-800 block">Catalog Visibility</span>
                <span className="text-[11px] text-slate-500">Display Meta product catalog to customers during chat sessions</span>
              </div>
              <span
                className={`px-2.5 py-1 rounded-md text-xs font-semibold border ${
                  targetUser.isCatalogVisible
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                    : "bg-slate-100 text-slate-500 border-slate-200/60"
                }`}
              >
                {targetUser.isCatalogVisible ? "Visible" : "Hidden"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SECTION: MARKETING CAMPAIGNS & BROADCAST INTELLIGENCE                     */}
      {/* ========================================================================= */}
      <div id="campaigns-section" className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-6">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-lg bg-emerald-50 border border-emerald-200/60 text-emerald-700 flex items-center justify-center shrink-0">
              <IconMegaphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  Marketing Campaigns & Broadcast Details
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                  {campaigns.length}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Targeting criteria, delivery funnel, message statuses, and broadcast dispatches for this user.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchUserCampaigns}
              disabled={isLoadingCampaigns}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition shadow-2xs cursor-pointer disabled:opacity-50"
            >
              <IconRefresh className={`w-3.5 h-3.5 text-slate-500 ${isLoadingCampaigns ? "animate-spin text-emerald-600" : ""}`} />
              <span>{isLoadingCampaigns ? "Loading..." : "Sync Campaigns"}</span>
            </button>
          </div>
        </div>

        {/* 4 Campaign Stat Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70">
            <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Total Broadcasts</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold text-slate-900 tabular-nums">{campaignMetrics.total}</span>
              <span className="text-[11px] text-slate-400">
                ({campaignMetrics.active} active · {campaignMetrics.completed} done)
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70">
            <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Messages Dispatched</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold text-slate-900 tabular-nums">
                {campaignMetrics.totalMessages.toLocaleString()}
              </span>
              <span className="text-[11px] text-slate-400">outbound</span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70">
            <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Delivery Success Rate</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold text-emerald-700 tabular-nums">
                {campaignMetrics.aggregateDeliveryRate}%
              </span>
              <span className="text-[11px] text-slate-400">
                ({campaignMetrics.totalDelivered.toLocaleString()} reached)
              </span>
            </div>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-emerald-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, campaignMetrics.aggregateDeliveryRate)}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70">
            <span className="text-[11px] text-slate-500 font-medium uppercase tracking-wide">Read / Open Rate</span>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-xl font-bold text-blue-700 tabular-nums">
                {campaignMetrics.aggregateReadRate}%
              </span>
              <span className="text-[11px] text-slate-400">
                ({campaignMetrics.totalRead.toLocaleString()} read)
              </span>
            </div>
            <div className="w-full bg-slate-200 h-1.5 rounded-full mt-2 overflow-hidden">
              <div
                className="bg-blue-500 h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, campaignMetrics.aggregateReadRate)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          {/* Search Input */}
          <div className="relative flex-1 max-w-sm">
            <IconSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={campaignSearch}
              onChange={(e) => setCampaignSearch(e.target.value)}
              placeholder="Search by campaign name, ID..."
              className="w-full pl-9 pr-8 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-slate-400 focus:ring-1 focus:ring-slate-400 bg-white"
            />
            {campaignSearch && (
              <button
                type="button"
                onClick={() => setCampaignSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <IconClose className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
            {[
              { id: "all", label: "All", count: campaignMetrics.total },
              { id: "active", label: "Active", count: campaignMetrics.active },
              { id: "completed", label: "Completed", count: campaignMetrics.completed },
              { id: "pending", label: "Pending", count: campaignMetrics.pending },
              { id: "failed", label: "Failed", count: campaignMetrics.failed },
              { id: "inactive", label: "Inactive", count: campaignMetrics.inactive },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCampaignStatusFilter(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  campaignStatusFilter === tab.id
                    ? "bg-[#008069] text-white shadow-2xs font-semibold"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] px-1 rounded ${
                    campaignStatusFilter === tab.id
                      ? "bg-white/20 text-white"
                      : "bg-white text-slate-500 border border-slate-200/60"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Campaign List / Table */}
        {isLoadingCampaigns && campaigns.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-8 h-8 rounded-full border-2 border-slate-300 border-t-emerald-600 animate-spin mx-auto" />
            <p className="text-xs text-slate-500 font-medium">Loading campaign records...</p>
          </div>
        ) : filteredCampaigns.length === 0 ? (
          <div className="p-8 rounded-xl bg-slate-50/50 border border-dashed border-slate-200 text-center space-y-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <IconMegaphone className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="text-sm font-semibold text-slate-800">
                {campaigns.length === 0
                  ? "No Broadcast Campaigns Found"
                  : "No Matching Campaigns Found"}
              </h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {campaigns.length === 0
                  ? "This user has not launched or scheduled any WhatsApp broadcast marketing campaigns yet."
                  : "No campaigns match your current search query or status filter. Try clearing your filters."}
              </p>
            </div>
            {(campaignSearch || campaignStatusFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setCampaignSearch("");
                  setCampaignStatusFilter("all");
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 transition cursor-pointer shadow-2xs"
              >
                <span>Reset Filters</span>
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200/80">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200/80 text-slate-600 font-medium uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3.5">Campaign</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Audience Targeting</th>
                  <th className="py-3 px-3">Daily Limit</th>
                  <th className="py-3 px-3">Delivery Funnel</th>
                  <th className="py-3 px-3">Created / Scheduled</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCampaigns.map((c) => {
                  const stats = c.stats || {
                    total: 0,
                    sent: 0,
                    delivered: 0,
                    read: 0,
                    failed: 0,
                    pending: 0,
                    optedOut: 0,
                    deliveryRate: 0,
                    readRate: 0,
                  };
                  const categories = Array.isArray(c.category)
                    ? (c.category as string[])
                    : [];

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-slate-50/60 transition group cursor-pointer"
                      onClick={() => setInspectingCampaign(c)}
                    >
                      {/* Name & ID */}
                      <td className="py-3 px-3.5">
                        <div className="space-y-1">
                          <span className="font-semibold text-slate-900 group-hover:text-emerald-700 transition block">
                            {c.name}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="font-mono text-[10px] text-slate-400 truncate max-w-[120px]">
                              {c.id}
                            </span>
                            <CopyIconButton
                              text={c.id}
                              label={`Campaign ID`}
                              copiedField={copiedField}
                              onCopy={handleCopy}
                            />
                          </div>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border ${
                            c.status === "active"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                              : c.status === "completed"
                              ? "bg-blue-50 text-blue-700 border-blue-200/60"
                              : c.status === "pending"
                              ? "bg-amber-50 text-amber-700 border-amber-200/60"
                              : c.status === "failed"
                              ? "bg-red-50 text-red-700 border-red-200/60"
                              : "bg-slate-100 text-slate-600 border-slate-200/60"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              c.status === "active"
                                ? "bg-emerald-500 animate-pulse"
                                : c.status === "completed"
                                ? "bg-blue-500"
                                : c.status === "pending"
                                ? "bg-amber-500"
                                : c.status === "failed"
                                ? "bg-red-500"
                                : "bg-slate-400"
                            }`}
                          />
                          {c.status}
                        </span>
                      </td>

                      {/* Targeting */}
                      <td className="py-3 px-3">
                        <div className="space-y-1 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200/60 font-medium capitalize">
                              {c.gender}
                            </span>
                            {c.ageRange && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200/60 font-medium">
                                {c.ageRange} yrs
                              </span>
                            )}
                          </div>
                          {categories.length > 0 && (
                            <div className="flex flex-wrap gap-1 max-w-[180px]">
                              {categories.slice(0, 2).map((cat, idx) => (
                                <span
                                  key={idx}
                                  className="text-[10px] px-1 py-0.2 rounded bg-purple-50 text-purple-700 border border-purple-200/50"
                                >
                                  {cat}
                                </span>
                              ))}
                              {categories.length > 2 && (
                                <span className="text-[10px] text-slate-400 font-mono">
                                  +{categories.length - 2}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Daily Limit */}
                      <td className="py-3 px-3 font-mono font-medium text-slate-800">
                        {c.dailyLimit.toLocaleString()} <span className="text-[10px] text-slate-400 font-sans">/day</span>
                      </td>

                      {/* Delivery Funnel */}
                      <td className="py-3 px-3">
                        <div className="space-y-1.5 min-w-[140px]">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-slate-800 tabular-nums">
                              {stats.total > 0 ? `${stats.deliveryRate}% reached` : "0 msgs"}
                            </span>
                            <span className="text-slate-400 font-mono text-[10px]">
                              {stats.total.toLocaleString()} total
                            </span>
                          </div>
                          {/* Mini Progress Bar */}
                          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden flex">
                            <div
                              style={{ width: `${stats.total > 0 ? (stats.read / stats.total) * 100 : 0}%` }}
                              className="bg-blue-500 h-full"
                              title={`Read: ${stats.read}`}
                            />
                            <div
                              style={{ width: `${stats.total > 0 ? (stats.delivered / stats.total) * 100 : 0}%` }}
                              className="bg-emerald-500 h-full"
                              title={`Delivered: ${stats.delivered}`}
                            />
                            <div
                              style={{ width: `${stats.total > 0 ? (stats.failed / stats.total) * 100 : 0}%` }}
                              className="bg-red-500 h-full"
                              title={`Failed: ${stats.failed}`}
                            />
                          </div>
                          <div className="flex items-center gap-2 text-[10px] text-slate-500">
                            <span className="text-emerald-700 font-medium">✓ {stats.delivered + stats.sent}</span>
                            <span className="text-blue-700 font-medium">👁 {stats.read}</span>
                            {stats.failed > 0 && <span className="text-red-600 font-medium">✗ {stats.failed}</span>}
                          </div>
                        </div>
                      </td>

                      {/* Created / Scheduled Date */}
                      <td className="py-3 px-3 text-slate-600 text-[11px] whitespace-nowrap">
                        <div>
                          <span className="block font-medium text-slate-800">
                            {new Date(c.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                          {c.scheduledAt && (
                            <span className="text-[10px] text-amber-600 block">
                              Sched: {new Date(c.scheduledAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectingCampaign(c);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition cursor-pointer shadow-2xs"
                        >
                          <span>Inspect</span>
                          <IconArrowRight className="w-3 h-3 text-slate-400" />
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

      {/* Raw JSON Record Inspector */}
      <div className="p-6 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="p-1 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
              <IconCode className="w-3.5 h-3.5" />
            </span>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Database Record (JSON)
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowRawJson(!showRawJson)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 transition cursor-pointer"
          >
            {showRawJson ? "Hide JSON" : "Show JSON"}
          </button>
        </div>

        {showRawJson && (
          <div className="relative">
            <pre className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-mono text-[11px] overflow-x-auto max-h-96">
              {JSON.stringify(targetUser, null, 2)}
            </pre>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(JSON.stringify(targetUser, null, 2));
                showToast("Copied JSON record!");
              }}
              className="absolute top-2 right-2 px-2.5 py-1 rounded bg-white hover:bg-slate-50 text-slate-700 text-[10px] font-medium transition cursor-pointer border border-slate-200 shadow-2xs"
            >
              Copy
            </button>
          </div>
        )}
      </div>

      {/* Danger Zone: Permanent Cascade Deletion */}
      {user.id !== targetUser.id && (
        <div className="p-6 rounded-xl bg-red-50/40 border border-red-200/80 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-red-900 flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-red-600">
                  <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                  <line x1="12" y1="9" x2="12" y2="13" />
                  <line x1="12" y1="17" x2="12.01" y2="17" />
                </svg>
                <span>Danger Zone: Permanent Account Deletion</span>
              </h3>
              <p className="text-xs text-red-700/90 leading-relaxed max-w-2xl">
                Permanently remove this user account and cascade delete all associated tenant data:
                WhatsApp Business connections, customer contacts, broadcast campaigns, messages, chatbot flows,
                and orders. This action cannot be reversed.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold text-xs transition cursor-pointer shadow-sm shrink-0 inline-flex items-center gap-1.5 self-start sm:self-center"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                <path d="M3 6h18" />
                <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
              </svg>
              <span>Delete User with Cascade</span>
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CAMPAIGN DEEP INSPECTOR MODAL / SLIDE-OVER                                */}
      {/* ========================================================================= */}
      {inspectingCampaign && (
        <div className="fixed inset-0 z-50 overflow-hidden animate-in fade-in duration-200">
          <div
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-xs transition-opacity"
            onClick={() => setInspectingCampaign(null)}
          />

          <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
            <div className="w-screen max-w-md sm:max-w-xl bg-white shadow-2xl border-l border-slate-200 flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-200">
              {/* Modal Header */}
              <div className="p-5 border-b border-slate-100 bg-slate-50/60 flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200/70 flex items-center justify-center font-bold text-sm shrink-0">
                    <IconMegaphone className="w-5 h-5" />
                  </div>
                  <div className="truncate">
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-base text-slate-900 truncate">
                        {inspectingCampaign.name}
                      </h3>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border ${
                          inspectingCampaign.status === "active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                            : inspectingCampaign.status === "completed"
                            ? "bg-blue-50 text-blue-700 border-blue-200/60"
                            : inspectingCampaign.status === "pending"
                            ? "bg-amber-50 text-amber-700 border-amber-200/60"
                            : inspectingCampaign.status === "failed"
                            ? "bg-red-50 text-red-700 border-red-200/60"
                            : "bg-slate-100 text-slate-600 border-slate-200/60"
                        }`}
                      >
                        {inspectingCampaign.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 mt-1">
                      <span className="text-[11px] font-mono text-slate-400 truncate max-w-[200px]">
                        ID: {inspectingCampaign.id}
                      </span>
                      <CopyIconButton
                        text={inspectingCampaign.id}
                        label="Campaign ID"
                        copiedField={copiedField}
                        onCopy={handleCopy}
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setInspectingCampaign(null)}
                  className="h-8 w-8 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition cursor-pointer"
                >
                  <IconClose className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto p-5 space-y-6 text-xs">
                {/* 1. Funnel & Delivery Performance */}
                <div className="space-y-3">
                  <h4 className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                    Delivery & Engagement Metrics
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-3 rounded-lg bg-slate-50/80 border border-slate-200/70">
                      <span className="text-[10px] text-slate-400 uppercase font-medium block">Total Targeted</span>
                      <span className="text-base font-bold text-slate-900 mt-0.5 block tabular-nums">
                        {(inspectingCampaign.stats?.total || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-emerald-50/50 border border-emerald-200/60">
                      <span className="text-[10px] text-emerald-600 uppercase font-medium block">Delivered</span>
                      <span className="text-base font-bold text-emerald-700 mt-0.5 block tabular-nums">
                        {(inspectingCampaign.stats?.delivered || 0) + (inspectingCampaign.stats?.sent || 0)}
                      </span>
                      <span className="text-[10px] text-emerald-600/80 block">
                        {inspectingCampaign.stats?.deliveryRate || 0}% rate
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-blue-50/50 border border-blue-200/60">
                      <span className="text-[10px] text-blue-600 uppercase font-medium block">Read / Opened</span>
                      <span className="text-base font-bold text-blue-700 mt-0.5 block tabular-nums">
                        {(inspectingCampaign.stats?.read || 0).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-blue-600/80 block">
                        {inspectingCampaign.stats?.readRate || 0}% read
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-red-50/50 border border-red-200/60">
                      <span className="text-[10px] text-red-600 uppercase font-medium block">Failed / Bounce</span>
                      <span className="text-base font-bold text-red-700 mt-0.5 block tabular-nums">
                        {(inspectingCampaign.stats?.failed || 0).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-red-600/80 block">
                        opted out: {inspectingCampaign.stats?.optedOut || 0}
                      </span>
                    </div>
                  </div>

                  {/* Visual Delivery Stacked Bar */}
                  <div className="p-3.5 rounded-lg bg-slate-50/80 border border-slate-200/70 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-slate-700">Broadcast Progress Bar</span>
                      <span className="font-mono text-slate-500">
                        {inspectingCampaign.stats?.total || 0} total recipients
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden flex">
                      <div
                        style={{
                          width: `${
                            (inspectingCampaign.stats?.total || 0) > 0
                              ? ((inspectingCampaign.stats?.read || 0) / inspectingCampaign.stats!.total) * 100
                              : 0
                          }%`,
                        }}
                        className="bg-blue-500 h-full"
                        title={`Read: ${inspectingCampaign.stats?.read || 0}`}
                      />
                      <div
                        style={{
                          width: `${
                            (inspectingCampaign.stats?.total || 0) > 0
                              ? ((inspectingCampaign.stats?.delivered || 0) / inspectingCampaign.stats!.total) * 100
                              : 0
                          }%`,
                        }}
                        className="bg-emerald-500 h-full"
                        title={`Delivered: ${inspectingCampaign.stats?.delivered || 0}`}
                      />
                      <div
                        style={{
                          width: `${
                            (inspectingCampaign.stats?.total || 0) > 0
                              ? ((inspectingCampaign.stats?.pending || 0) / inspectingCampaign.stats!.total) * 100
                              : 0
                          }%`,
                        }}
                        className="bg-amber-400 h-full"
                        title={`Pending/Queue: ${inspectingCampaign.stats?.pending || 0}`}
                      />
                      <div
                        style={{
                          width: `${
                            (inspectingCampaign.stats?.total || 0) > 0
                              ? ((inspectingCampaign.stats?.failed || 0) / inspectingCampaign.stats!.total) * 100
                              : 0
                          }%`,
                        }}
                        className="bg-red-500 h-full"
                        title={`Failed: ${inspectingCampaign.stats?.failed || 0}`}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500 pt-1">
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-blue-500" />
                        Read ({inspectingCampaign.stats?.read || 0})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-emerald-500" />
                        Delivered ({inspectingCampaign.stats?.delivered || 0})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-amber-400" />
                        Queued ({inspectingCampaign.stats?.pending || 0})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-red-500" />
                        Failed ({inspectingCampaign.stats?.failed || 0})
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Audience Targeting */}
                <div className="space-y-3">
                  <h4 className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                    Audience Targeting Criteria
                  </h4>
                  <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Target Gender</span>
                      <span className="font-semibold text-slate-800 capitalize">
                        {inspectingCampaign.gender}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Age Demographic</span>
                      <span className="font-semibold text-slate-800">
                        {inspectingCampaign.ageRange || "All Age Brackets"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Daily Dispatch Throttle</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {inspectingCampaign.dailyLimit.toLocaleString()} messages / day
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 font-medium block mb-1">Target Categories</span>
                      {Array.isArray(inspectingCampaign.category) && (inspectingCampaign.category as string[]).length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {(inspectingCampaign.category as string[]).map((cat, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200/60 font-medium text-[11px]"
                            >
                              {cat}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No specific audience categories assigned (Broadcast to all)</span>
                      )}
                    </div>
                    {inspectingCampaign.optOutKeywords && inspectingCampaign.optOutKeywords.length > 0 && (
                      <div>
                        <span className="text-slate-500 font-medium block mb-1">Opt-Out Keywords</span>
                        <div className="flex flex-wrap gap-1.5">
                          {inspectingCampaign.optOutKeywords.map((kw, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded bg-red-50 text-red-700 border border-red-200/60 font-mono text-[10px]"
                            >
                              {kw}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Schedule & Timestamps */}
                <div className="space-y-3">
                  <h4 className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                    Schedule & Timestamps
                  </h4>
                  <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Scheduled At</span>
                      <span className="font-medium text-slate-800">
                        {inspectingCampaign.scheduledAt
                          ? new Date(inspectingCampaign.scheduledAt).toLocaleString()
                          : "Immediate Execution"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500 font-medium">Created Timestamp</span>
                      <span className="font-medium text-slate-800">
                        {new Date(inspectingCampaign.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {inspectingCampaign.updatedAt && (
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 font-medium">Last Modified</span>
                        <span className="font-medium text-slate-800">
                          {new Date(inspectingCampaign.updatedAt).toLocaleString()}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* 4. WhatsApp Template Data */}
                {inspectingCampaign.whatsappTemplateData && (
                  <div className="space-y-3">
                    <h4 className="font-semibold uppercase tracking-wider text-[11px] text-slate-400">
                      WhatsApp Cloud API Template Details
                    </h4>
                    <div className="p-3.5 rounded-lg bg-slate-50/75 border border-slate-200/70 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500 font-medium">Template Identifier</span>
                        <span className="font-mono font-semibold text-slate-800">
                          {((inspectingCampaign.whatsappTemplateData as Record<string, unknown>).name as string) || "Custom Payload"}
                        </span>
                      </div>
                      {Boolean((inspectingCampaign.whatsappTemplateData as Record<string, unknown>).language) && (
                        <div className="flex items-center justify-between">
                          <span className="text-slate-500 font-medium">Template Language</span>
                          <span className="font-mono uppercase text-slate-800">
                            {String((inspectingCampaign.whatsappTemplateData as Record<string, unknown>).language)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* 5. Raw Campaign JSON Record Toggle */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setInspectRawJson(!inspectRawJson)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 transition flex items-center gap-1 cursor-pointer"
                  >
                    <span>{inspectRawJson ? "▼ Hide Raw Campaign JSON" : "▶ View Raw Campaign JSON"}</span>
                  </button>
                  {inspectRawJson && (
                    <div className="relative mt-2">
                      <pre className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-mono text-[10px] overflow-x-auto max-h-60">
                        {JSON.stringify(inspectingCampaign, null, 2)}
                      </pre>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(JSON.stringify(inspectingCampaign, null, 2));
                          showToast("Campaign JSON copied!");
                        }}
                        className="absolute top-2 right-2 px-2 py-0.5 rounded bg-white hover:bg-slate-50 text-slate-700 text-[10px] font-medium transition cursor-pointer border border-slate-200 shadow-2xs"
                      >
                        Copy
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-4 border-t border-slate-100 bg-slate-50/60 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    const dump = JSON.stringify(inspectingCampaign, null, 2);
                    navigator.clipboard.writeText(dump);
                    showToast("Campaign JSON record copied!");
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition cursor-pointer shadow-2xs"
                >
                  Copy JSON Record
                </button>
              </div>
            </div>
          </div>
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
    </div>
  );
}
