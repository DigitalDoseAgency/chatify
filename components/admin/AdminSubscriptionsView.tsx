"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { type Plan } from "@/lib/db/schema/plans";
import { type AdminSubscriptionDetail } from "@/lib/db/queries/subscriptions";
import { InvoiceModal } from "@/components/billing/InvoiceModal";

import {
  type SortField,
  type SortDirection,
  type StatusFilterOption,
  type SubscriptionMetricsData,
  type AdminSubscriptionsViewProps,
} from "./subscriptions/types";
import { SubscriptionMetrics } from "./subscriptions/SubscriptionMetrics";
import { SubscriptionToolbar } from "./subscriptions/SubscriptionToolbar";
import { SubscriptionTable } from "./subscriptions/SubscriptionTable";
import { SubscriptionDetailModal } from "./subscriptions/SubscriptionDetailModal";
import { ExtendTrialModal } from "./subscriptions/ExtendTrialModal";
import { OverridePlanModal } from "./subscriptions/OverridePlanModal";
import { CancelSubscriptionModal } from "./subscriptions/CancelSubscriptionModal";
import { SendSubscriptionAlertModal } from "./subscriptions/SendSubscriptionAlertModal";

export function AdminSubscriptionsView({
  availablePlans,
  showToast,
}: AdminSubscriptionsViewProps) {
  // Main data state
  const [subscriptionsList, setSubscriptionsList] = useState<AdminSubscriptionDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilterOption>("all");
  const [planFilter, setPlanFilter] = useState<string>("all");

  // Sorting state
  const [sortField, setSortField] = useState<SortField>("subscribedAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(25);

  // Deep inspect modal state
  const [selectedSub, setSelectedSub] = useState<AdminSubscriptionDetail | null>(null);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  // Action Dialog states
  const [isExtendTrialModalOpen, setIsExtendTrialModalOpen] = useState(false);
  const [extendTrialInitialDays, setExtendTrialInitialDays] = useState(7);
  const [isOverridePlanModalOpen, setIsOverridePlanModalOpen] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isSendAlertModalOpen, setIsSendAlertModalOpen] = useState(false);
  const [selectedSubForAlert, setSelectedSubForAlert] = useState<AdminSubscriptionDetail | null>(null);

  // Invoice Inspection Modal state
  const [viewingInvoiceData, setViewingInvoiceData] = useState<{
    invoice: any;
    customer?: any;
    plan?: any;
    subscription?: any;
  } | null>(null);

  // Fetch subscriptions from database
  const fetchSubscriptions = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/subscriptions");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setSubscriptionsList(json.data);
      } else {
        showToast(json.error || "Failed to load subscriptions list.", "error");
      }
    } catch (err) {
      console.error("[AdminSubscriptionsView] Fetch error:", err);
      showToast("Network error loading subscriptions.", "error");
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchSubscriptions();
  }, [fetchSubscriptions]);

  // Read URL search param if navigated with ?search=...
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const query = params.get("search");
      if (query) {
        setSearchQuery(query);
      }
    }
  }, []);

  // Reset pagination to page 1 whenever search, status filter, or plan filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, statusFilter, planFilter, sortField, sortDirection]);

  // Copy helper
  const copyToClipboard = useCallback((text: string, label: string = "ID") => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text);
      showToast(`${label} copied to clipboard.`);
    }
  }, [showToast]);

  // Execute admin action against API
  const handlePerformAction = async (payload: Record<string, unknown>, actionName: string) => {
    setActionInProgress(actionName);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Failed to perform ${actionName}`);
      }
      showToast(json.message || "Action executed successfully.");
      await fetchSubscriptions();

      // Refresh currently inspected modal if matching
      if (selectedSub && payload.subscriptionId === selectedSub.subscription.id) {
        const updated = subscriptionsList.find((s) => s.subscription.id === selectedSub.subscription.id);
        if (updated) setSelectedSub(updated);
      }
    } catch (err: any) {
      console.error(`[AdminSubscriptionsView] Error performing ${actionName}:`, err);
      showToast(err.message || "Action failed.", "error");
    } finally {
      setActionInProgress(null);
    }
  };

  // Sync gateway handler
  const handleSyncWithGateway = async (sub: AdminSubscriptionDetail) => {
    await handlePerformAction(
      { action: "sync_gateway", subscriptionId: sub.subscription.id },
      "sync_gateway"
    );
  };

  // Open extend trial dialog helper
  const openExtendTrialModal = (sub: AdminSubscriptionDetail, initialDays: number = 7) => {
    setSelectedSub(sub);
    setExtendTrialInitialDays(initialDays);
    setIsExtendTrialModalOpen(true);
  };

  // Open send alert email dialog helper
  const openSendAlertModal = (sub: AdminSubscriptionDetail) => {
    setSelectedSubForAlert(sub);
    setIsSendAlertModalOpen(true);
  };

  // Confirm extend trial
  const handleConfirmExtendTrial = async (additionalDays: number) => {
    if (!selectedSub) return;
    await handlePerformAction(
      {
        action: "extend_trial",
        subscriptionId: selectedSub.subscription.id,
        additionalDays,
      },
      "extend_trial"
    );
    setIsExtendTrialModalOpen(false);
  };

  // Confirm plan override
  const handleConfirmOverridePlan = async (targetPlanId: string) => {
    if (!selectedSub) return;
    await handlePerformAction(
      {
        action: "override_plan",
        userId: selectedSub.subscription.userId,
        subscriptionId: selectedSub.subscription.id,
        targetPlanId,
      },
      "override_plan"
    );
    setIsOverridePlanModalOpen(false);
  };

  // Confirm cancellation
  const handleConfirmCancel = async (immediately: boolean) => {
    if (!selectedSub) return;
    await handlePerformAction(
      {
        action: "cancel",
        subscriptionId: selectedSub.subscription.id,
        immediately,
      },
      "cancel"
    );
    setIsCancelModalOpen(false);
  };

  // Reactivate
  const handleReactivate = async (sub: AdminSubscriptionDetail) => {
    await handlePerformAction(
      { action: "reactivate", subscriptionId: sub.subscription.id },
      "reactivate"
    );
  };

  // Reset dunning grace
  const handleResetDunning = async (sub: AdminSubscriptionDetail) => {
    await handlePerformAction(
      { action: "reset_dunning", subscriptionId: sub.subscription.id, graceDays: 7 },
      "reset_dunning"
    );
  };

  // Summary KPI Metrics calculation
  const metrics: SubscriptionMetricsData = useMemo(() => {
    let active = 0;
    let trialing = 0;
    let pastDue = 0;
    let canceled = 0;
    let mrrInPaise = 0;

    subscriptionsList.forEach((s) => {
      const st = s.subscription.status;
      if (st === "active") {
        active++;
        if (s.plan && parseFloat(s.plan.price) > 0) {
          const price = parseFloat(s.plan.price);
          mrrInPaise += s.plan.billingCycle === "yearly" ? (price / 12) * 100 : price * 100;
        }
      } else if (st === "trialing") {
        trialing++;
      } else if (st === "past_due") {
        pastDue++;
      } else if (st === "canceled") {
        canceled++;
      }
    });

    return {
      total: subscriptionsList.length,
      active,
      trialing,
      pastDue,
      canceled,
      mrr: Math.round(mrrInPaise / 100),
    };
  }, [subscriptionsList]);

  // Status counts for toolbar tabs
  const statusCounts = useMemo(() => {
    return {
      all: subscriptionsList.length,
      active: metrics.active,
      trialing: metrics.trialing,
      pastDue: metrics.pastDue,
      canceled: metrics.canceled,
    };
  }, [subscriptionsList.length, metrics]);

  // Filtering + Sorting combined pipeline
  const filteredAndSortedSubscriptions = useMemo(() => {
    // 1. Filter
    const filtered = subscriptionsList.filter((item) => {
      if (statusFilter !== "all" && item.subscription.status !== statusFilter) return false;
      if (planFilter !== "all" && item.plan?.id !== planFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = item.user?.username?.toLowerCase().includes(q);
        const matchesEmail = item.user?.email?.toLowerCase().includes(q);
        const matchesPhone = item.user?.phoneNumber?.toLowerCase().includes(q);
        const matchesSubId = item.subscription.providerSubscriptionId.toLowerCase().includes(q);
        const matchesCustId = item.customer?.providerCustomerId.toLowerCase().includes(q);
        return matchesName || matchesEmail || matchesPhone || matchesSubId || matchesCustId;
      }

      return true;
    });

    // 2. Sort
    return filtered.sort((a, b) => {
      let comparison = 0;

      switch (sortField) {
        case "tenant": {
          const nameA = (a.user?.username || a.user?.email || "").toLowerCase();
          const nameB = (b.user?.username || b.user?.email || "").toLowerCase();
          comparison = nameA.localeCompare(nameB);
          break;
        }
        case "plan": {
          const planA = (a.plan?.name || "").toLowerCase();
          const planB = (b.plan?.name || "").toLowerCase();
          comparison = planA.localeCompare(planB);
          break;
        }
        case "subscribedAt": {
          const timeA = new Date(a.subscribedAt).getTime() || 0;
          const timeB = new Date(b.subscribedAt).getTime() || 0;
          comparison = timeA - timeB;
          break;
        }
        case "status": {
          const statusA = (a.subscription.status || "").toLowerCase();
          const statusB = (b.subscription.status || "").toLowerCase();
          comparison = statusA.localeCompare(statusB);
          break;
        }
        case "periodEnd": {
          const timeA = new Date(a.subscription.currentPeriodEnd).getTime() || 0;
          const timeB = new Date(b.subscription.currentPeriodEnd).getTime() || 0;
          comparison = timeA - timeB;
          break;
        }
        case "totalPaid": {
          comparison = (a.totalPaid || 0) - (b.totalPaid || 0);
          break;
        }
        default:
          comparison = 0;
      }

      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [subscriptionsList, statusFilter, planFilter, searchQuery, sortField, sortDirection]);

  // Sort toggle handler for table header clicks
  const handleSortToggle = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection("desc");
    }
  };

  // Reset filters handler
  const handleResetFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setPlanFilter("all");
    setSortField("subscribedAt");
    setSortDirection("desc");
  };

  // CSV Export handler
  const handleExportCsv = () => {
    if (filteredAndSortedSubscriptions.length === 0) {
      showToast("No subscription records available to export.", "error");
      return;
    }

    const headers = [
      "Tenant Name",
      "Email",
      "Phone",
      "Plan Name",
      "Price",
      "Billing Cycle",
      "Status",
      "Subscribed At",
      "Current Period End",
      "Trial Ends At",
      "Total Paid (INR)",
      "Invoices Count",
      "Subscription ID",
      "Customer ID",
      "Payment Method",
    ];

    const escapeCsv = (val: unknown): string => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    const rows = filteredAndSortedSubscriptions.map((item) => {
      const sub = item.subscription;
      const paymentMethod = item.fullPayment
        ? "Full Payment Settled"
        : item.mandatePayment
        ? "Mandate Verified"
        : "Pending";

      return [
        escapeCsv(item.user?.username || ""),
        escapeCsv(item.user?.email || ""),
        escapeCsv(item.user?.phoneNumber || ""),
        escapeCsv(item.plan?.name || "Unassigned"),
        escapeCsv(item.plan?.price || "0"),
        escapeCsv(item.plan?.billingCycle || ""),
        escapeCsv(sub.status),
        escapeCsv(item.subscribedAt),
        escapeCsv(sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toISOString() : ""),
        escapeCsv(sub.trialEndsAt ? new Date(sub.trialEndsAt).toISOString() : ""),
        escapeCsv(item.totalPaid.toFixed(2)),
        escapeCsv(item.invoicesCount),
        escapeCsv(sub.providerSubscriptionId),
        escapeCsv(item.customer?.providerCustomerId || ""),
        escapeCsv(paymentMethod),
      ].join(",");
    });

    const csvContent = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const today = new Date().toISOString().split("T")[0];
    link.setAttribute("href", url);
    link.setAttribute("download", `subscriptions-report-${today}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`Exported ${filteredAndSortedSubscriptions.length} subscriptions to CSV.`);
  };

  return (
    <div className="space-y-6">
      {/* 1. Bento Grid Summary Metric Cards */}
      <SubscriptionMetrics
        metrics={metrics}
        activeFilter={statusFilter}
        onSelectFilter={(sf) => setStatusFilter(sf)}
      />

      {/* 2. Search, Status Tabs, Plan Filter & Export Toolbar */}
      <SubscriptionToolbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        planFilter={planFilter}
        onPlanFilterChange={setPlanFilter}
        availablePlans={availablePlans}
        sortField={sortField}
        sortDirection={sortDirection}
        onSortChange={(field, dir) => {
          setSortField(field);
          setSortDirection(dir);
        }}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        isLoading={isLoading}
        onRefresh={fetchSubscriptions}
        onExportCsv={handleExportCsv}
        statusCounts={statusCounts}
      />

      {/* 3. Subscriptions Data Table with Clickable Sort Headers & Pagination */}
      <SubscriptionTable
        subscriptions={filteredAndSortedSubscriptions}
        totalFilteredCount={filteredAndSortedSubscriptions.length}
        isLoading={isLoading}
        sortField={sortField}
        sortDirection={sortDirection}
        onSortToggle={handleSortToggle}
        currentPage={currentPage}
        pageSize={pageSize}
        onPageChange={setCurrentPage}
        onSelectSubscription={setSelectedSub}
        onOpenExtendTrial={(sub, days) => openExtendTrialModal(sub, days)}
        onOpenSendAlert={openSendAlertModal}
        onSyncGateway={handleSyncWithGateway}
        isActionInProgress={(action) => actionInProgress === action}
        onCopy={copyToClipboard}
        onResetFilters={handleResetFilters}
      />

      {/* 4. Deep Subscription Inspection Modal */}
      {selectedSub && (
        <SubscriptionDetailModal
          subscription={selectedSub}
          onClose={() => setSelectedSub(null)}
          onOpenExtendTrial={(sub) => openExtendTrialModal(sub, 7)}
          onOpenSendAlert={openSendAlertModal}
          onOpenOverridePlan={(sub) => {
            setSelectedSub(sub);
            setIsOverridePlanModalOpen(true);
          }}
          onOpenCancelModal={(sub) => {
            setSelectedSub(sub);
            setIsCancelModalOpen(true);
          }}
          onReactivate={handleReactivate}
          onResetDunning={handleResetDunning}
          onSyncGateway={handleSyncWithGateway}
          onViewInvoice={setViewingInvoiceData}
          onCopy={copyToClipboard}
          isActionInProgress={(action) => actionInProgress === action}
        />
      )}

      {/* 5. Extend Free Trial Dialog */}
      <ExtendTrialModal
        isOpen={isExtendTrialModalOpen}
        onClose={() => setIsExtendTrialModalOpen(false)}
        subscription={selectedSub}
        initialDays={extendTrialInitialDays}
        onConfirm={handleConfirmExtendTrial}
        isLoading={actionInProgress === "extend_trial"}
      />

      {/* 6. Override Plan Dialog */}
      <OverridePlanModal
        isOpen={isOverridePlanModalOpen}
        onClose={() => setIsOverridePlanModalOpen(false)}
        subscription={selectedSub}
        availablePlans={availablePlans}
        onConfirm={handleConfirmOverridePlan}
        isLoading={actionInProgress === "override_plan"}
      />

      {/* 7. Cancel Subscription Dialog */}
      <CancelSubscriptionModal
        isOpen={isCancelModalOpen}
        onClose={() => setIsCancelModalOpen(false)}
        subscription={selectedSub}
        onConfirm={handleConfirmCancel}
        isLoading={actionInProgress === "cancel"}
      />

      {/* 8. Full Invoice Inspection Modal */}
      {viewingInvoiceData && (
        <InvoiceModal
          isOpen={Boolean(viewingInvoiceData)}
          onClose={() => setViewingInvoiceData(null)}
          invoice={viewingInvoiceData.invoice}
          customer={viewingInvoiceData.customer}
          plan={viewingInvoiceData.plan}
          subscription={viewingInvoiceData.subscription}
        />
      )}

      {/* 9. Send Email Alert Dialog */}
      <SendSubscriptionAlertModal
        isOpen={isSendAlertModalOpen}
        onClose={() => {
          setIsSendAlertModalOpen(false);
          setSelectedSubForAlert(null);
        }}
        subscription={selectedSubForAlert}
        showToast={showToast}
        onSuccess={fetchSubscriptions}
      />
    </div>
  );
}
