"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { type TenantEntitlements } from "@/lib/billing/entitlements";
import { getSocketClient } from "@/lib/socket/client";

export default function DunningBanner() {
  const [entitlements, setEntitlements] = useState<TenantEntitlements | null>(null);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState(false);

  const fetchEntitlements = async () => {
    try {
      const res = await fetch("/api/billing/entitlements");
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.entitlements) {
          setEntitlements(data.entitlements);
        }
      }
    } catch (err) {
      console.warn("[DunningBanner] Failed to fetch entitlements:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEntitlements();
  }, []);

  // Listen for real-time billing updates over Socket.IO client
  useEffect(() => {
    let isSubscribed = true;

    async function initSocketListener() {
      try {
        const socket = await getSocketClient();
        if (!isSubscribed) return;

        const handleBillingUpdate = () => {
          fetchEntitlements();
        };

        socket.on("billing:status_updated", handleBillingUpdate);
        socket.on("billing_status_updated", handleBillingUpdate);

        return () => {
          socket.off("billing:status_updated", handleBillingUpdate);
          socket.off("billing_status_updated", handleBillingUpdate);
        };
      } catch (err) {
        console.warn("[DunningBanner] Socket listener init warning:", err);
      }
    }

    const cleanupPromise = initSocketListener();

    return () => {
      isSubscribed = false;
      cleanupPromise.then((cleanup) => cleanup && cleanup());
    };
  }, []);

  if (loading || !entitlements || dismissed) {
    return null;
  }

  // A new user without a subscription history must NEVER see dunning or suspension alerts
  const isNewUser =
    !entitlements.subscription ||
    (!entitlements.plan && !entitlements.subscription);

  if (isNewUser) {
    return null;
  }

  // Active free trial users must NEVER see soft suspension
  if (entitlements.isTrialing) {
    return null;
  }

  const { isPastDue, isSuspended, isOverQuota, dunningGracePeriodEndsAt, limits, usage } =
    entitlements;

  // 1. Soft Suspension (Status: unpaid — ONLY when plan is over)
  if (isSuspended && entitlements.status === "unpaid") {
    return (
      <div className="px-4 sm:px-6 pt-3 pb-1">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-rose-100 text-rose-600 shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-xs sm:text-sm text-rose-900">
                Account Under Soft Suspension
              </p>
              <p className="text-xs text-rose-700 mt-0.5">
                Outbound broadcast campaigns and automated flows are paused due to an unsettled
                invoice. Live chat and inbound replies remain fully operational.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <Link
              href="/plans"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-600 text-white hover:bg-rose-700 transition-colors shadow-xs"
            >
              <span>Pay Now & Reactivate</span>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // 2. Dunning Grace Period (Status: past_due)
  if (isPastDue) {
    const formattedDate = dunningGracePeriodEndsAt
      ? new Date(dunningGracePeriodEndsAt).toLocaleDateString(undefined, {
          month: "short",
          day: "numeric",
          year: "numeric",
        })
      : "7 days";

    return (
      <div className="px-4 sm:px-6 pt-3 pb-1">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100 text-amber-700 shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-xs sm:text-sm text-amber-950">
                Payment Renewal Issue — Grace Period Active
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Your recent renewal could not be processed. Please update your payment mandate before{" "}
                <span className="font-semibold underline">{formattedDate}</span> to avoid service
                interruption.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <Link
              href="/plans"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#008069] text-white hover:bg-[#006a57] transition-colors shadow-xs"
            >
              <span>Update Payment Method</span>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="text-amber-700 hover:text-amber-900 text-xs font-semibold p-1.5 rounded-lg hover:bg-amber-100 cursor-pointer"
              title="Dismiss warning"
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. Over-Quota Freeze (Contacts > plan capacity)
  if (isOverQuota) {
    return (
      <div className="px-4 sm:px-6 pt-3 pb-1">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-blue-100 text-blue-700 shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-xs sm:text-sm text-blue-950">
                Contact Capacity Exceeded ({usage.contactsCount.toLocaleString()} /{" "}
                {limits.maxContacts.toLocaleString()})
              </p>
              <p className="text-xs text-blue-800 mt-0.5">
                Adding new contacts and CSV imports are paused. Your existing contacts, live chats,
                and messages remain safe and accessible.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <Link
              href="/plans"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#008069] text-white hover:bg-[#006a57] transition-colors shadow-xs"
            >
              <span>Upgrade Capacity</span>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
              </svg>
            </Link>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="text-blue-700 hover:text-blue-900 text-xs font-semibold p-1.5 rounded-lg hover:bg-blue-100 cursor-pointer"
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
