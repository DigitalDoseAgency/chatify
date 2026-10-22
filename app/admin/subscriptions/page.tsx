"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useAdmin } from "@/components/admin/AdminContext";
import { AdminSubscriptionsView } from "@/components/admin/AdminSubscriptionsView";
import { type Plan } from "@/lib/db/schema/plans";

export default function AdminSubscriptionsPage() {
  const { showToast } = useAdmin();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState<boolean>(true);

  // Fetch available plan tiers for filters and plan overrides
  const fetchPlans = useCallback(async () => {
    setIsLoadingPlans(true);
    try {
      const res = await fetch("/api/admin/plans");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setPlans(json.data);
      } else {
        showToast(json.error || "Failed to load plans.", "error");
      }
    } catch (err) {
      console.error("[AdminSubscriptionsPage] Failed to fetch plans:", err);
      showToast("Network error loading plan tiers.", "error");
    } finally {
      setIsLoadingPlans(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Page Header (Clean Enterprise Setup) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Subscriptions Management
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor tenant lifecycle states, free trial expirations, Razorpay mandate IDs, customer billing details, and execute administrative actions.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/admin/plans"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition shadow-2xs"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-slate-500">
              <rect width="18" height="18" x="3" y="3" rx="2" />
              <path d="M3 9h18" />
              <path d="M9 21V9" />
            </svg>
            <span>Plan Catalog</span>
          </Link>
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition shadow-2xs"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-slate-500">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span>User Accounts</span>
          </Link>
        </div>
      </div>

      {/* Main Subscriptions View */}
      <AdminSubscriptionsView
        availablePlans={plans}
        showToast={showToast}
      />
    </div>
  );
}
