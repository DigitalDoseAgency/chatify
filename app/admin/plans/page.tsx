"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  IconUsers,
  IconCheckCircle,
  IconMessageSquare,
  IconCheck,
  IconClose,
  IconSearch,
  IconReset,
  IconCreditCard,
  getInitials,
} from "@/components/admin/AdminShell";
import { formatMessagingTier } from "@/lib/meta/constants";
import { type Plan, type BillingCycle } from "@/lib/db/schema/plans";

const FEATURE_PRESETS = [
  { key: "flow_builder", label: "Interactive Flows Builder" },
  { key: "catalog_sync", label: "Catalog Commerce Sync" },
  { key: "ai_copilot", label: "Smart Assistant" },
  { key: "click_to_whatsapp_ads", label: "WhatsApp Ads Integration" },
  { key: "adaptive_throttling", label: "Adaptive Rate-Limit Throttling" },
  { key: "dedicated_webhook", label: "Dedicated Webhook Infrastructure" },
  { key: "priority_support", label: "Priority 24/7 SLA Support" },
];

export default function PlanManagementPage() {
  const { usersList, metrics, showToast } = useAdmin();

  // Plans State from Database
  const [plans, setPlans] = useState<Plan[]>([]);
  const [isLoadingPlans, setIsLoadingPlans] = useState<boolean>(true);

  // Tab & Filter States: "cards" | "allocations"
  const [selectedViewTab, setSelectedViewTab] = useState<"cards" | "allocations">("cards");
  const [cycleFilter, setCycleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [planSearchQuery, setPlanSearchQuery] = useState("");
  const [tenantSearchQuery, setTenantSearchQuery] = useState("");
  const [tenantPlanFilter, setTenantPlanFilter] = useState<string>("all");

  // Local simulated tenant allocations map (persisted in session)
  const [tenantPlanMap, setTenantPlanMap] = useState<Record<string, string>>({});

  // Modal State for Create / Edit Plan
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  // Form Fields matching Plan Schema
  const [formName, setFormName] = useState("");
  const [formSlug, setFormSlug] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formPrice, setFormPrice] = useState<string>("999.00");
  const [formCurrency, setFormCurrency] = useState("INR");
  const [formBillingCycle, setFormBillingCycle] = useState<BillingCycle>("monthly");
  const [formTrialDays, setFormTrialDays] = useState<number>(0);
  const [formMaxWhatsappNumbers, setFormMaxWhatsappNumbers] = useState<number>(1);
  const [formMaxTeamMembers, setFormMaxTeamMembers] = useState<number>(3);
  const [formMaxContacts, setFormMaxContacts] = useState<number>(2500);
  const [formMaxCampaigns, setFormMaxCampaigns] = useState<number>(25);
  const [formMaxMessages, setFormMaxMessages] = useState<string>("25000"); // string to allow "unlimited" (empty)
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [formIsPublic, setFormIsPublic] = useState<boolean>(true);
  const [formSortOrder, setFormSortOrder] = useState<number>(1);
  const [formFeatures, setFormFeatures] = useState<Record<string, unknown>>({});
  const [formRazorpayPlanId, setFormRazorpayPlanId] = useState<string>("");
  const [formIsTrialEnabled, setFormIsTrialEnabled] = useState<boolean>(true);
  const [customFeatureKey, setCustomFeatureKey] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Fetch plans from API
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
      console.error("Failed to fetch plans:", err);
      showToast("Network error loading plans.", "error");
    } finally {
      setIsLoadingPlans(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  // Synchronize initial tab from URL query (?tab=cards|allocations)
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab === "cards" || tab === "allocations") {
        setSelectedViewTab(tab);
      }
    }
  }, []);

  // Initialize tenant plan allocations once plans and usersList are available
  useEffect(() => {
    if (plans.length > 0 && usersList.length > 0) {
      setTenantPlanMap((prev) => {
        const initialMap: Record<string, string> = { ...prev };
        usersList.forEach((u) => {
          if (!initialMap[u.id]) {
            initialMap[u.id] = u.planId || plans[0].id;
          }
        });
        return initialMap;
      });
    }
  }, [plans, usersList]);

  // Filtered Plans List
  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      if (cycleFilter !== "all" && p.billingCycle !== cycleFilter) return false;
      if (statusFilter === "active" && !p.isActive) return false;
      if (statusFilter === "inactive" && p.isActive) return false;
      if (statusFilter === "public" && !p.isPublic) return false;
      if (statusFilter === "private" && p.isPublic) return false;

      if (planSearchQuery.trim()) {
        const q = planSearchQuery.toLowerCase().trim();
        const nameMatch = p.name.toLowerCase().includes(q);
        const slugMatch = p.slug.toLowerCase().includes(q);
        const descMatch = (p.description || "").toLowerCase().includes(q);
        if (!nameMatch && !slugMatch && !descMatch) return false;
      }
      return true;
    });
  }, [plans, cycleFilter, statusFilter, planSearchQuery]);

  // Subscribers calculation per plan
  const planSubscriberCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    plans.forEach((p) => {
      counts[p.id] = 0;
    });
    usersList.forEach((u) => {
      const assigned = tenantPlanMap[u.id];
      if (assigned && counts[assigned] !== undefined) {
        counts[assigned] += 1;
      }
    });
    return counts;
  }, [plans, usersList, tenantPlanMap]);

  // Filtered tenants for allocation table
  const filteredTenants = useMemo(() => {
    return usersList.filter((u) => {
      const assigned = tenantPlanMap[u.id];
      if (tenantPlanFilter !== "all" && assigned !== tenantPlanFilter) return false;
      if (tenantSearchQuery.trim()) {
        const q = tenantSearchQuery.toLowerCase().trim();
        const matchesName = u.username?.toLowerCase().includes(q);
        const matchesEmail = u.email?.toLowerCase().includes(q);
        const matchesPhone = u.phoneNumber?.toLowerCase().includes(q);
        return matchesName || matchesEmail || matchesPhone;
      }
      return true;
    });
  }, [usersList, tenantPlanMap, tenantPlanFilter, tenantSearchQuery]);

  // Open modal for Create
  const handleOpenCreateModal = () => {
    setEditingPlan(null);
    setModalError(null);
    setFormName("");
    setFormSlug("");
    setFormDescription("");
    setFormPrice("1499.00");
    setFormCurrency("INR");
    setFormBillingCycle("monthly");
    setFormTrialDays(7);
    setFormRazorpayPlanId("");
    setFormIsTrialEnabled(true);
    setFormMaxWhatsappNumbers(1);
    setFormMaxTeamMembers(5);
    setFormMaxContacts(10000);
    setFormMaxCampaigns(50);
    setFormMaxMessages("50000");
    setFormIsActive(true);
    setFormIsPublic(true);
    setFormSortOrder(plans.length + 1);
    setFormFeatures({
      flow_builder: true,
      catalog_sync: true,
      ai_copilot: true,
    });
    setCustomFeatureKey("");
    setIsModalOpen(true);
  };

  // Open modal for Edit
  const handleOpenEditModal = (plan: Plan) => {
    setEditingPlan(plan);
    setModalError(null);
    setFormName(plan.name);
    setFormSlug(plan.slug);
    setFormDescription(plan.description || "");
    setFormPrice(plan.price);
    setFormCurrency(plan.currency);
    setFormBillingCycle(plan.billingCycle);
    setFormTrialDays(plan.trialDays !== undefined ? plan.trialDays : 7);
    setFormRazorpayPlanId((plan as any).razorpayPlanId || "");
    setFormIsTrialEnabled((plan as any).isTrialEnabled !== undefined ? (plan as any).isTrialEnabled : true);
    setFormMaxWhatsappNumbers(plan.maxWhatsappNumbers);
    setFormMaxTeamMembers(plan.maxTeamMembers);
    setFormMaxContacts(plan.maxContacts);
    setFormMaxCampaigns(plan.maxCampaigns);
    setFormMaxMessages(plan.maxMessages !== null ? plan.maxMessages.toString() : "");
    setFormIsActive(plan.isActive);
    setFormIsPublic(plan.isPublic);
    setFormSortOrder(plan.sortOrder);
    setFormFeatures(plan.features && typeof plan.features === "object" ? plan.features : {});
    setCustomFeatureKey("");
    setIsModalOpen(true);
  };

  // Toggle Feature Flag in Form
  const handleToggleFormFeature = (key: string) => {
    setFormFeatures((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = true;
      }
      return next;
    });
  };

  // Add Custom Feature
  const handleAddCustomFeature = () => {
    if (!customFeatureKey.trim()) return;
    const cleanKey = customFeatureKey.trim().toLowerCase().replace(/[^a-z0-9_]+/g, "_");
    setFormFeatures((prev) => ({ ...prev, [cleanKey]: true }));
    setCustomFeatureKey("");
  };

  // Save Plan (Create or Edit)
  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const cleanName = formName.trim();
    if (!cleanName) {
      setModalError("Plan name is required.");
      showToast("Plan name is required.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const priceNum = parseFloat(formPrice);
      const cleanPrice = isNaN(priceNum) || priceNum < 0 ? "0.00" : priceNum.toFixed(2);

      const cleanMessages = formMaxMessages.trim().toLowerCase();
      const maxMessagesVal =
        cleanMessages === "" || cleanMessages === "unlimited" || cleanMessages === "none"
          ? null
          : isNaN(parseInt(cleanMessages, 10))
          ? null
          : Math.max(1, parseInt(cleanMessages, 10));

      const payload = {
        name: cleanName,
        slug: formSlug.trim() || cleanName.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        description: formDescription.trim() || null,
        price: cleanPrice,
        currency: (formCurrency.trim() || "INR").toUpperCase(),
        billingCycle: formBillingCycle,
        trialDays: Math.max(0, Number(formTrialDays) || 0),
        isTrialEnabled: formIsTrialEnabled,
        razorpayPlanId: formRazorpayPlanId.trim() || undefined,
        maxWhatsappNumbers: Math.max(1, Number(formMaxWhatsappNumbers) || 1),
        maxTeamMembers: Math.max(1, Number(formMaxTeamMembers) || 1),
        maxContacts: Math.max(1, Number(formMaxContacts) || 1000),
        maxCampaigns: Math.max(1, Number(formMaxCampaigns) || 10),
        maxMessages: maxMessagesVal,
        features: formFeatures,
        isActive: formIsActive,
        isPublic: formIsPublic,
        sortOrder: Number(formSortOrder) || 0,
      };

      if (editingPlan) {
        // PATCH
        const res = await fetch(`/api/admin/plans/${editingPlan.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Failed to update plan");
        showToast(json.message || "Plan updated successfully.");
      } else {
        // POST
        const res = await fetch("/api/admin/plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error || "Failed to create plan");
        showToast(json.message || "Plan created successfully.");
      }

      setIsModalOpen(false);
      await fetchPlans();
    } catch (err: any) {
      const msg = err.message || "Operation failed.";
      setModalError(msg);
      showToast(msg, "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Quick Toggle Active/Inactive
  const handleTogglePlanStatus = async (plan: Plan) => {
    try {
      const updatedStatus = !plan.isActive;
      const res = await fetch(`/api/admin/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: updatedStatus }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to update status");
      showToast(`Plan "${plan.name}" is now ${updatedStatus ? "active" : "inactive"}.`);
      setPlans((prev) =>
        prev.map((p) => (p.id === plan.id ? { ...p, isActive: updatedStatus } : p))
      );
    } catch (err: any) {
      showToast(err.message || "Failed to toggle plan status.", "error");
    }
  };

  // Quick Toggle Public/Private
  const handleTogglePlanPublic = async (plan: Plan) => {
    try {
      const updatedPublic = !plan.isPublic;
      const res = await fetch(`/api/admin/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: updatedPublic }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to update visibility");
      showToast(`Plan "${plan.name}" visibility set to ${updatedPublic ? "public" : "private"}.`);
      setPlans((prev) =>
        prev.map((p) => (p.id === plan.id ? { ...p, isPublic: updatedPublic } : p))
      );
    } catch (err: any) {
      showToast(err.message || "Failed to update plan visibility.", "error");
    }
  };

  // Delete Plan
  const handleDeletePlan = async (plan: Plan) => {
    if (!window.confirm(`Are you sure you want to permanently delete plan "${plan.name}"?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/plans/${plan.id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to delete plan");
      showToast(json.message || "Plan deleted.");
      setPlans((prev) => prev.filter((p) => p.id !== plan.id));
    } catch (err: any) {
      showToast(err.message || "Failed to delete plan.", "error");
    }
  };

  // Assign tenant to plan
  const handleAssignTenantPlan = async (userId: string, planId: string) => {
    setTenantPlanMap((prev) => ({ ...prev, [userId]: planId }));
    const planName = plans.find((p) => p.id === planId)?.name || "Plan";

    try {
      const res = await fetch("/api/admin/plans/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, planId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || "Failed to persist plan assignment");
      showToast(`Assigned ${planName} to tenant account.`);
    } catch (err: any) {
      showToast(err.message || "Failed to assign plan.", "error");
    }
  };

  // Export CSV
  const handleExportCsv = () => {
    try {
      const headers = [
        "Plan ID",
        "Plan Name",
        "Slug",
        "Price",
        "Currency",
        "Billing Cycle",
        "Trial Days",
        "WhatsApp Numbers",
        "Team Members",
        "Max Contacts",
        "Max Campaigns",
        "Max Messages",
        "Active",
        "Public",
        "Subscribers",
      ];
      const rows = plans.map((p) => [
        p.id,
        `"${p.name.replace(/"/g, '""')}"`,
        p.slug,
        p.price,
        p.currency,
        p.billingCycle,
        p.trialDays,
        p.maxWhatsappNumbers,
        p.maxTeamMembers,
        p.maxContacts,
        p.maxCampaigns,
        p.maxMessages !== null ? p.maxMessages : "Unlimited",
        p.isActive ? "Yes" : "No",
        p.isPublic ? "Yes" : "No",
        planSubscriberCounts[p.id] || 0,
      ]);

      const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `plans-schema-export-${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast("Plans exported to CSV.");
    } catch {
      showToast("Failed to export CSV.", "error");
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Page Header (Clean Enterprise Setup) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-800">
            Plan Catalog
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure subscription tiers, messaging quotas, contact limits, WhatsApp numbers, agent seats, and feature entitlements.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#008069] hover:bg-[#00725c] text-white text-xs font-semibold transition shadow-2xs cursor-pointer"
          >
            <IconCreditCard className="w-3.5 h-3.5" />
            <span>Create New Plan</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition shadow-2xs cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-slate-500">
              <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
              <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
            </svg>
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={fetchPlans}
            disabled={isLoadingPlans}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition shadow-2xs cursor-pointer"
            title="Refresh Plans"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={`w-3.5 h-3.5 ${isLoadingPlans ? "animate-spin text-[#008069]" : ""}`}>
              <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
              <path d="M3 3v5h5" />
              <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
              <path d="M16 21h5v-5" />
            </svg>
          </button>
        </div>
      </div>

      {/* 4 Summary Metric Tiles */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Active Plans
            </span>
            <IconCreditCard className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800 tabular-nums">
              {plans.filter((p) => p.isActive).length}
            </span>
            <span className="text-xs text-slate-400">of {plans.length} total</span>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Public Tiers
            </span>
            <IconCheckCircle className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800 tabular-nums">
              {plans.filter((p) => p.isPublic).length}
            </span>
            <span className="text-xs text-slate-400">visible on catalog</span>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Tenant Allocations
            </span>
            <IconUsers className="w-4 h-4 text-slate-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800 tabular-nums">
              {usersList.length}
            </span>
            <span className="text-xs text-[#008069] font-medium">all assigned</span>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              WhatsApp Connected
            </span>
            <IconMessageSquare className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-800 tabular-nums">
              {metrics.connected}
            </span>
            <span className="text-xs text-slate-400">
              {metrics.total > 0 ? `${Math.round((metrics.connected / metrics.total) * 100)}% active` : "0%"}
            </span>
          </div>
        </div>
      </div>

      {/* View Switcher & Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedViewTab("cards")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              selectedViewTab === "cards"
                ? "bg-[#008069] text-white shadow-2xs font-semibold"
                : "text-slate-600 hover:text-slate-800 hover:bg-slate-100"
            }`}
          >
            Plan Cards Matrix ({plans.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedViewTab("allocations")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              selectedViewTab === "allocations"
                ? "bg-[#008069] text-white shadow-2xs font-semibold"
                : "text-slate-600 hover:text-slate-800 hover:bg-slate-100"
            }`}
          >
            Tenant Plan Allocations ({usersList.length})
          </button>
        </div>

        {/* Filter Controls when on Cards View */}
        {selectedViewTab === "cards" && (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="relative">
              <IconSearch className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search plans..."
                value={planSearchQuery}
                onChange={(e) => setPlanSearchQuery(e.target.value)}
                className="pl-8 pr-3 py-1 bg-white border border-slate-200 rounded-lg text-xs font-medium placeholder:text-slate-400 outline-none focus:ring-1 focus:ring-slate-400"
              />
            </div>

            <select
              value={cycleFilter}
              onChange={(e) => setCycleFilter(e.target.value)}
              className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none cursor-pointer"
            >
              <option value="all">All Cycles</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
              <option value="one_time">One-Time</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive</option>
              <option value="public">Public</option>
              <option value="private">Private</option>
            </select>
          </div>
        )}
      </div>

      {/* VIEW 1: Pricing Tier Cards Grid */}
      {selectedViewTab === "cards" && (
        <div className="space-y-4">
          {isLoadingPlans ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-96 rounded-xl bg-slate-100/60 animate-pulse border border-slate-200/60" />
              ))}
            </div>
          ) : filteredPlans.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-xl border border-slate-200 text-slate-400 space-y-2">
              <IconCreditCard className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-sm font-semibold text-slate-700">No plans found</p>
              <p className="text-xs text-slate-400">Try adjusting your filters or click &quot;Create New Plan&quot;.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
              {filteredPlans.map((plan) => {
                const subscriberCount = planSubscriberCounts[plan.id] || 0;
                const featuresRecord = (plan.features || {}) as Record<string, unknown>;

                return (
                  <div
                    key={plan.id}
                    className={`rounded-xl border bg-white flex flex-col justify-between transition-all duration-200 shadow-xs relative overflow-hidden ${
                      plan.isActive
                        ? "border-slate-200/90 hover:border-slate-300"
                        : "border-slate-200 bg-slate-50/50 opacity-60"
                    }`}
                  >
                    {/* Top Status & Ordering Strip */}
                    <div className="px-3.5 py-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                      <span>Order #{plan.sortOrder}</span>
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`px-1.5 py-0.5 rounded font-semibold ${
                            plan.isPublic
                              ? "bg-blue-50 text-blue-700 border border-blue-200/60"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {plan.isPublic ? "Public" : "Private"}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded font-semibold ${
                            plan.isActive
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/60"
                              : "bg-red-50 text-red-700 border border-red-200/60"
                          }`}
                        >
                          {plan.isActive ? "Active" : "Disabled"}
                        </span>
                      </div>
                    </div>

                    <div className="p-5 space-y-4 flex-1">
                      {/* Name & Slug */}
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-base font-bold text-slate-800 tracking-tight">{plan.name}</h3>
                          {plan.trialDays > 0 && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                              {plan.trialDays}-Day Trial
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-slate-400 mt-0.5">slug: {plan.slug}</p>
                        {(plan as any).razorpayPlanId ? (
                          <div className="mt-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Razorpay: {(plan as any).razorpayPlanId}
                            </span>
                          </div>
                        ) : parseFloat(plan.price) > 0 ? (
                          <div className="mt-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200">
                              Razorpay: Auto-sync on create
                            </span>
                          </div>
                        ) : null}
                        {plan.description && (
                          <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                            {plan.description}
                          </p>
                        )}
                      </div>

                      {/* Pricing Display */}
                      <div className="pt-1">
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-bold tracking-tight text-slate-800">
                            {parseFloat(plan.price) === 0 ? "Free" : `${plan.currency === "INR" ? "₹" : "$"}${parseFloat(plan.price).toLocaleString()}`}
                          </span>
                          <span className="text-xs text-slate-400 capitalize">
                            / {plan.billingCycle.replace("_", " ")}
                          </span>
                        </div>
                      </div>

                      {/* Quotas Box */}
                      <div className="p-3 rounded-lg bg-slate-50/90 border border-slate-200/60 space-y-1.5 text-xs">
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-500">Max Messages</span>
                          <span className="font-semibold text-slate-800 font-mono">
                            {plan.maxMessages !== null ? `${plan.maxMessages.toLocaleString()}` : "Unlimited"}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-500">Max Contacts</span>
                          <span className="font-semibold text-slate-800 font-mono">
                            {plan.maxContacts.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-500">WhatsApp Numbers</span>
                          <span className="font-semibold text-slate-800 font-mono">{plan.maxWhatsappNumbers}</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-500">Team Members</span>
                          <span className="font-semibold text-slate-800 font-mono">{plan.maxTeamMembers} seats</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-500">Max Campaigns</span>
                          <span className="font-semibold text-slate-800 font-mono">{plan.maxCampaigns}</span>
                        </div>
                        <div className="flex justify-between items-center text-[11px] pt-1 border-t border-slate-200/60">
                          <span className="text-slate-500">Active Tenants</span>
                          <span className="font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-mono">
                            {subscriberCount} accounts
                          </span>
                        </div>
                      </div>

                      {/* Features List (from JSONB) */}
                      <div className="space-y-1.5 pt-1">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                          Features Entitlements
                        </p>
                        <ul className="space-y-1 text-xs text-slate-600">
                          {Object.entries(featuresRecord).length === 0 ? (
                            <li className="text-[11px] text-slate-400 italic">No specific feature tags</li>
                          ) : (
                            Object.entries(featuresRecord).map(([key, val]) => (
                              <li key={key} className="flex items-start gap-1.5">
                                <IconCheck className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                                <span className="text-[11px] leading-tight">
                                  {typeof val === "string" ? val : key.replace(/_/g, " ")}
                                </span>
                              </li>
                            ))
                          )}
                        </ul>
                      </div>
                    </div>

                    {/* Actions Footer */}
                    <div className="p-3 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenEditModal(plan)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer shadow-2xs flex-1 text-center"
                      >
                        Edit Plan
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePlanStatus(plan)}
                        className={`px-2 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer ${
                          plan.isActive
                            ? "border-slate-200 text-slate-600 hover:bg-slate-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        }`}
                        title={plan.isActive ? "Disable plan" : "Activate plan"}
                      >
                        {plan.isActive ? "Disable" : "Enable"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePlanPublic(plan)}
                        className="px-2 py-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 text-xs transition"
                        title={plan.isPublic ? "Make Private" : "Make Public"}
                      >
                        {plan.isPublic ? "Privatize" : "Publish"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePlan(plan)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                        title="Delete Plan"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                          <path d="M3 6h18" />
                          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: Tenant Plan Allocations Table */}
      {selectedViewTab === "allocations" && (
        <div className="space-y-4">
          {/* Search & Filter Toolbar */}
          <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-3">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="flex-1 relative">
                <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search tenant by name, email, or phone..."
                  value={tenantSearchQuery}
                  onChange={(e) => setTenantSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium placeholder:text-slate-400 outline-none focus:bg-white focus:ring-1 focus:ring-slate-400 transition"
                />
              </div>

              {/* Plan Filter */}
              <select
                value={tenantPlanFilter}
                onChange={(e) => setTenantPlanFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
              >
                <option value="all">All Plans</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              {(tenantSearchQuery || tenantPlanFilter !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setTenantSearchQuery("");
                    setTenantPlanFilter("all");
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-100 transition cursor-pointer shrink-0 border border-slate-200/80"
                >
                  <IconReset className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
              <span>
                Showing <strong className="font-semibold text-slate-800">{filteredTenants.length}</strong> of{" "}
                <strong className="font-semibold text-slate-800">{usersList.length}</strong> tenant allocations
              </span>
            </div>
          </div>

          {/* Allocations Table */}
          <div className="rounded-xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Tenant Account</th>
                    <th className="px-4 py-3">Assigned Plan</th>
                    <th className="px-4 py-3">Messaging Limit Tier</th>
                    <th className="px-4 py-3">Contacts / Campaigns</th>
                    <th className="px-4 py-3">Quick Upgrade / Change Plan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTenants.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-12 text-center text-slate-400">
                        No tenants match your search criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredTenants.map((u) => {
                      const currentPlanId = tenantPlanMap[u.id];
                      const currentPlan = plans.find((p) => p.id === currentPlanId);

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/50 transition">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="h-7 w-7 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-semibold text-[11px] shrink-0">
                                {getInitials(u.username, u.email)}
                              </div>
                              <div className="truncate">
                                <Link
                                  href={`/admin/users/${u.id}`}
                                  className="font-semibold text-slate-800 hover:text-emerald-600 transition truncate block"
                                >
                                  {u.username || "Unnamed Business"}
                                </Link>
                                <span className="text-[11px] text-slate-400 font-mono truncate block">
                                  {u.email}
                                </span>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                                {currentPlan?.name || "Standard Plan"}
                              </span>
                              <Link
                                href={`/admin/subscriptions?search=${encodeURIComponent(u.email)}`}
                                className="text-[10px] text-[#008069] hover:underline font-medium"
                                title="Inspect subscription and payment details"
                              >
                                View Sub
                              </Link>
                            </div>
                            <span className="block text-[10px] text-slate-400 font-mono mt-0.5">
                              {currentPlan?.price ? `₹${currentPlan.price}` : "Free"} / {currentPlan?.billingCycle || "monthly"}
                            </span>
                          </td>

                          <td className="px-4 py-3">
                            <div className="space-y-0.5">
                              <span className="font-mono text-xs text-slate-700">
                                {formatMessagingTier(u.messageLimitByMeta).display}
                              </span>
                              <p className="text-[10px] text-slate-400">
                                {u.isWhatsAppConnected ? "WhatsApp Connected" : "Not Linked"}
                              </p>
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <span className="font-mono text-slate-700 text-xs">
                              {u.totalContacts || 0} contacts / {u.totalCampaigns || 0} campaigns
                            </span>
                          </td>

                          <td className="px-4 py-3">
                            <select
                              value={currentPlanId || ""}
                              onChange={(e) => handleAssignTenantPlan(u.id, e.target.value)}
                              className="px-2 py-1 bg-white border border-slate-200 rounded-md text-xs font-medium text-slate-700 outline-none focus:ring-1 focus:ring-slate-400 cursor-pointer"
                            >
                              {plans.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.name} ({parseFloat(p.price) > 0 ? `₹${p.price}` : "Free"} - {p.billingCycle})
                                </option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT PLAN MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-emerald-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-in fade-in-50 zoom-in-95 duration-150">
            <div className="sticky top-0 bg-white/95 backdrop-blur-sm z-10 px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-800">
                  {editingPlan ? `Edit Plan: ${editingPlan.name}` : "Create New Pricing Plan"}
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Configure limits, pricing, and feature entitlements according to the plans schema.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <IconClose className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="p-6 space-y-5">
              {modalError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5 animate-in fade-in-50 duration-150">
                  <span className="p-0.5 rounded-full bg-rose-100 text-rose-600 mt-0.5">
                    <IconClose className="w-3.5 h-3.5" />
                  </span>
                  <div className="space-y-0.5">
                    <p className="font-semibold text-rose-800">Plan Error</p>
                    <p className="text-[11px] leading-relaxed">{modalError}</p>
                  </div>
                </div>
              )}

              {/* Section 1: Identification */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Plan Identification</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Plan Name *</label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => {
                        setFormName(e.target.value);
                        if (!editingPlan) {
                          setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""));
                        }
                      }}
                      placeholder="e.g. Starter Growth"
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Slug (Unique) *</label>
                    <input
                      type="text"
                      required
                      value={formSlug}
                      onChange={(e) => setFormSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, "-"))}
                      placeholder="starter-growth"
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-700">Description</label>
                  <textarea
                    rows={2}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Short description of this tier for tenants..."
                    className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:ring-1 focus:ring-slate-400 resize-none"
                  />
                </div>
              </div>

              {/* Section 2: Pricing & Billing */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Pricing & Billing Cycle</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Price (Numeric 10,2)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={formPrice}
                      onChange={(e) => setFormPrice(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Currency</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={formCurrency}
                      onChange={(e) => setFormCurrency(e.target.value.toUpperCase())}
                      placeholder="INR"
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Billing Cycle</label>
                    <select
                      value={formBillingCycle}
                      onChange={(e) => setFormBillingCycle(e.target.value as BillingCycle)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:ring-1 focus:ring-slate-400 cursor-pointer"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                      <option value="one_time">One-Time</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Trial Days</label>
                    <input
                      type="number"
                      min="0"
                      value={formTrialDays}
                      onChange={(e) => setFormTrialDays(parseInt(e.target.value, 10) || 0)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700 flex items-center justify-between">
                      <span>Razorpay Plan ID</span>
                      <span className="text-[10px] text-slate-400 font-normal">Optional Override</span>
                    </label>
                    <input
                      type="text"
                      value={formRazorpayPlanId}
                      onChange={(e) => setFormRazorpayPlanId(e.target.value)}
                      placeholder="e.g. plan_Nxyz123 (auto-created if empty)"
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>

                  <div className="flex items-center gap-2 pt-6">
                    <input
                      type="checkbox"
                      id="isTrialEnabledCheckbox"
                      checked={formIsTrialEnabled}
                      onChange={(e) => setFormIsTrialEnabled(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                    />
                    <label htmlFor="isTrialEnabledCheckbox" className="text-xs font-medium text-slate-700 cursor-pointer select-none">
                      Enable 7-Day Free Trial for this Plan
                    </label>
                  </div>
                </div>
              </div>

              {/* Section 3: Resource Quotas */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Resource Quotas & Capacities</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Max WhatsApp Numbers</label>
                    <input
                      type="number"
                      min="1"
                      value={formMaxWhatsappNumbers}
                      onChange={(e) => setFormMaxWhatsappNumbers(parseInt(e.target.value, 10) || 1)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Team Members (Agents)</label>
                    <input
                      type="number"
                      min="1"
                      value={formMaxTeamMembers}
                      onChange={(e) => setFormMaxTeamMembers(parseInt(e.target.value, 10) || 1)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Max Contacts</label>
                    <input
                      type="number"
                      min="1"
                      value={formMaxContacts}
                      onChange={(e) => setFormMaxContacts(parseInt(e.target.value, 10) || 1000)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Max Campaigns</label>
                    <input
                      type="number"
                      min="1"
                      value={formMaxCampaigns}
                      onChange={(e) => setFormMaxCampaigns(parseInt(e.target.value, 10) || 10)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-semibold text-slate-700">Max Messages (Leave empty for Unlimited)</label>
                    <input
                      type="text"
                      placeholder="e.g. 25000 or leave blank for Unlimited"
                      value={formMaxMessages}
                      onChange={(e) => setFormMaxMessages(e.target.value)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>
                </div>
              </div>

              {/* Section 4: Features JSONB */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Features & Entitlements</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {FEATURE_PRESETS.map((preset) => {
                    const isChecked = Boolean(formFeatures[preset.key]);
                    return (
                      <label
                        key={preset.key}
                        className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer transition select-none ${
                          isChecked
                            ? "border-[#008069] bg-emerald-50/50 text-slate-800"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleFormFeature(preset.key)}
                          className="rounded border-slate-300 text-[#008069] focus:ring-emerald-500 h-3.5 w-3.5"
                        />
                        <span className="font-medium text-[11px]">{preset.label}</span>
                      </label>
                    );
                  })}
                </div>

                {/* Add Custom Feature */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    placeholder="Add custom feature key (e.g. custom_sla)..."
                    value={customFeatureKey}
                    onChange={(e) => setCustomFeatureKey(e.target.value)}
                    className="flex-1 px-3 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:ring-1 focus:ring-slate-400 font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomFeature}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700"
                  >
                    Add Feature
                  </button>
                </div>
              </div>

              {/* Section 5: Visibility & Sorting */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">Visibility & Ordering</h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 text-xs cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formIsActive}
                      onChange={(e) => setFormIsActive(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 h-3.5 w-3.5"
                    />
                    <div>
                      <span className="font-semibold block text-[11px]">Active Plan</span>
                      <span className="text-[10px] text-slate-400">Can be assigned to users</span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 text-xs cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formIsPublic}
                      onChange={(e) => setFormIsPublic(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 h-3.5 w-3.5"
                    />
                    <div>
                      <span className="font-semibold block text-[11px]">Publicly Visible</span>
                      <span className="text-[10px] text-slate-400">Shown on pricing matrix</span>
                    </div>
                  </label>

                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-700">Sort Order Index</label>
                    <input
                      type="number"
                      value={formSortOrder}
                      onChange={(e) => setFormSortOrder(parseInt(e.target.value, 10) || 0)}
                      className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono outline-none focus:ring-1 focus:ring-slate-400"
                    />
                  </div>
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 rounded-lg bg-[#008069] hover:bg-[#00725c] text-white text-xs font-semibold transition cursor-pointer shadow-2xs disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {isSubmitting ? (
                    <>
                      <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <span>{editingPlan ? "Update Plan" : "Create Plan"}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
