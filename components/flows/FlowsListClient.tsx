"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type FlowsListResponse,
  type FlowSummary,
  type FlowStatus,
} from "@/lib/types/flows";
import {
  getFlowsAction,
  createFlowAction,
  deleteFlowAction,
  duplicateFlowAction,
  toggleFlowStatusAction,
  updateFlowDetailsAction,
} from "@/app/(dashboard)/flows/actions";
import {
  SparklesIcon,
  MessageSquareIcon,
  HelpCircleIcon,
  PackageIcon,
  PlusIcon,
  TrashIcon,
} from "./builder/icons";

interface FlowsListClientProps {
  initialData: FlowsListResponse;
  basePath?: string;
}

export default function FlowsListClient({
  initialData,
  basePath = "/flows",
}: FlowsListClientProps) {
  const router = useRouter();

  const [data, setData] = useState<FlowsListResponse>(initialData);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | FlowStatus>("all");
  const [currentPage, setCurrentPage] = useState(initialData.page || 1);

  const [isPending, startTransition] = useTransition();

  // Modal States
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newFlowName, setNewFlowName] = useState("");
  const [newFlowDesc, setNewFlowDesc] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState<
    "blank" | "welcome" | "support" | "order"
  >("blank");
  const [isCreating, setIsCreating] = useState(false);

  // Rename / Edit Modal State
  const [editFlowModal, setEditFlowModal] = useState<{
    isOpen: boolean;
    flow: FlowSummary | null;
    name: string;
    description: string;
  }>({
    isOpen: false,
    flow: null,
    name: "",
    description: "",
  });

  // Fetch / Refresh Flows
  const refreshFlows = (page = currentPage, s = search, status = statusFilter) => {
    startTransition(async () => {
      const res = await getFlowsAction({
        page,
        limit: 9,
        search: s,
        status,
      });
      if (res.success && res.data) {
        setData(res.data);
      }
    });
  };

  // Search handler
  const handleSearchChange = (val: string) => {
    setSearch(val);
    setCurrentPage(1);
    refreshFlows(1, val, statusFilter);
  };

  // Status Filter Handler
  const handleStatusChange = (status: "all" | FlowStatus) => {
    setStatusFilter(status);
    setCurrentPage(1);
    refreshFlows(1, search, status);
  };

  // Pagination Handler
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    refreshFlows(page, search, statusFilter);
  };

  // Create Flow Handler
  const handleCreateFlow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFlowName.trim()) return;

    setIsCreating(true);
    const res = await createFlowAction({
      name: newFlowName.trim(),
      description: newFlowDesc.trim() || undefined,
      template: selectedTemplate,
    });
    setIsCreating(false);

    if (res.success && res.flowId) {
      setIsCreateModalOpen(false);
      setNewFlowName("");
      setNewFlowDesc("");
      router.push(`${basePath}/${res.flowId}`);
    } else {
      alert(res.error || "Failed to create flow");
    }
  };

  // Toggle Flow Status
  const handleToggleStatus = (flow: FlowSummary) => {
    const newStatus: FlowStatus = flow.status === "active" ? "inactive" : "active";
    setData((prev) => ({
      ...prev,
      flows: prev.flows.map((f) => (f.id === flow.id ? { ...f, status: newStatus } : f)),
    }));

    startTransition(async () => {
      await toggleFlowStatusAction(flow.id, newStatus);
    });
  };

  // Duplicate Flow
  const handleDuplicate = (flow: FlowSummary) => {
    startTransition(async () => {
      const res = await duplicateFlowAction(flow.id);
      if (res.success && res.newFlowId) {
        refreshFlows();
      } else {
        alert(res.error || "Failed to duplicate flow");
      }
    });
  };

  // Delete Flow
  const handleDelete = (flow: FlowSummary) => {
    if (
      window.confirm(
        `Are you sure you want to delete "${flow.name}"? All nodes and triggers will be permanently removed.`
      )
    ) {
      startTransition(async () => {
        const res = await deleteFlowAction(flow.id);
        if (res.success) {
          refreshFlows();
        } else {
          alert(res.error || "Failed to delete flow");
        }
      });
    }
  };

  // Save Edit Details
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editFlowModal.flow || !editFlowModal.name.trim()) return;

    startTransition(async () => {
      const res = await updateFlowDetailsAction(editFlowModal.flow!.id, {
        name: editFlowModal.name.trim(),
        description: editFlowModal.description.trim() || undefined,
      });
      if (res.success) {
        setEditFlowModal({ isOpen: false, flow: null, name: "", description: "" });
        refreshFlows();
      } else {
        alert(res.error || "Failed to update flow");
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER & ACTION CONTROLS */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold text-slate-900">Automation Flows</h2>
            <span className="text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80 px-2.5 py-0.5 rounded-full">
              {data.total} {data.total === 1 ? "Flow" : "Flows"}
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Build interactive WhatsApp conversational flows, menu systems, and keyword-triggered bots.
          </p>
        </div>

        {/* Create Flow Button */}
        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition-all cursor-pointer shrink-0"
        >
          <PlusIcon className="w-4 h-4 stroke-[2.5]" />
          <span>Create New Flow</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 2. SEARCH & FILTER TOOLBAR */}
      {/* ========================================================================= */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Search Bar */}
        <div className="relative flex-1 max-w-md">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2"
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search flows by name..."
            className="w-full pl-9.5 pr-4 py-2.5 text-xs bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 shadow-xs"
          />
        </div>

        {/* Status Filter Tabs */}
        <div className="flex bg-slate-200/70 p-1 rounded-2xl text-xs font-semibold text-slate-600 shrink-0">
          {(["all", "active", "inactive"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => handleStatusChange(tab)}
              className={`px-3.5 py-1.5 rounded-xl capitalize transition-all ${
                statusFilter === tab
                  ? "bg-white text-emerald-800 shadow-xs font-bold"
                  : "hover:text-slate-900"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. FLOW CARDS GRID */}
      {/* ========================================================================= */}
      {isPending && (
        <div className="w-full py-1 text-center text-xs text-slate-400 animate-pulse">
          Updating flow list...
        </div>
      )}

      {data.flows.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center shadow-xs space-y-4 max-w-lg mx-auto my-8">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-8 h-8"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <rect width="8" height="8" x="3" y="3" rx="2" />
              <path d="M7 11v4a2 2 0 0 0 2 2h4" />
              <rect width="8" height="8" x="13" y="13" rx="2" />
            </svg>
          </div>
          <div className="space-y-1.5">
            <h3 className="text-lg font-bold text-slate-900">No automation flows found</h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              {search || statusFilter !== "all"
                ? "No flows matched your search or status filter. Try clearing filters."
                : "Create your first visual flow to automate WhatsApp customer conversations."}
            </p>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
            >
              <PlusIcon className="w-4 h-4" />
              <span>Create First Flow</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {data.flows.map((flow) => {
            const isAct = flow.status === "active";
            const updatedDate = new Date(flow.updatedAt || flow.createdAt).toLocaleDateString(
              undefined,
              {
                month: "short",
                day: "numeric",
                year: "numeric",
              }
            );

            return (
              <div
                key={flow.id}
                className="group bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Card Header: Title & Status Pill */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="space-y-1 min-w-0">
                      <Link
                        href={`${basePath}/${flow.id}`}
                        className="text-sm font-bold text-slate-900 hover:text-emerald-600 transition-colors block truncate"
                        title={flow.name}
                      >
                        {flow.name}
                      </Link>
                      {flow.description ? (
                        <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                          {flow.description}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400 italic">No description</p>
                      )}
                    </div>

                    {/* Status Toggle Badge */}
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(flow)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 transition-all cursor-pointer ${
                        isAct
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"
                          : "bg-slate-100 text-slate-500 border border-slate-200 hover:bg-slate-200"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isAct ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                      />
                      <span className="capitalize">{flow.status}</span>
                    </button>
                  </div>

                  {/* Trigger Keywords Preview */}
                  <div className="my-3.5 space-y-1.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Trigger Keywords
                    </div>
                    {flow.triggers && flow.triggers.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {flow.triggers.slice(0, 4).map((trig, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200"
                          >
                            {trig}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-400 italic">
                        No trigger keywords
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Footer: Metrics & Actions */}
                <div className="pt-4 border-t border-slate-100 mt-2 space-y-3">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 font-medium">
                    <div className="flex items-center gap-2">
                      <span className="bg-slate-50 text-slate-600 px-2 py-0.5 rounded-md font-semibold border border-slate-200/60">
                        {flow.nodeCount} {flow.nodeCount === 1 ? "Node" : "Nodes"}
                      </span>
                    </div>
                    <span>Updated {updatedDate}</span>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/flows/${flow.id}`}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 transition-colors text-center"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-3.5 h-3.5"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                        />
                      </svg>
                      <span>Open Builder</span>
                    </Link>

                    {/* Quick action buttons */}
                    <button
                      type="button"
                      onClick={() =>
                        setEditFlowModal({
                          isOpen: true,
                          flow,
                          name: flow.name,
                          description: flow.description || "",
                        })
                      }
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                      title="Rename / Edit Details"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-4 h-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                        />
                      </svg>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDuplicate(flow)}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                      title="Duplicate Flow"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        className="w-4 h-4"
                        fill="none"
                        viewBox="0 0 24 24"
                        stroke="currentColor"
                      >
                        <rect width="13" height="13" x="9" y="9" rx="2" ry="2" />
                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(flow)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      title="Delete Flow"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. PAGINATION CONTROLS */}
      {/* ========================================================================= */}
      {data.totalPages > 1 && (
        <div className="flex items-center justify-between bg-white rounded-2xl border border-slate-200/80 px-5 py-3 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">
            Page <span className="font-bold text-slate-800">{data.page}</span> of{" "}
            <span className="font-bold text-slate-800">{data.totalPages}</span> ({data.total} total)
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={data.page <= 1}
              onClick={() => handlePageChange(data.page - 1)}
              className="px-3.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              Previous
            </button>

            {Array.from({ length: data.totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handlePageChange(p)}
                className={`w-8 h-8 rounded-xl text-xs font-bold transition-all ${
                  data.page === p
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {p}
              </button>
            ))}

            <button
              type="button"
              disabled={data.page >= data.totalPages}
              onClick={() => handlePageChange(data.page + 1)}
              className="px-3.5 py-1.5 text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-xl hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 5. CREATE NEW FLOW MODAL */}
      {/* ========================================================================= */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
            <form onSubmit={handleCreateFlow}>
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shadow-xs">
                    <PlusIcon className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900">Create New Flow</h3>
                    <p className="text-xs text-slate-500">Design your conversational bot</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="w-8 h-8 rounded-full hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Body */}
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Flow Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={newFlowName}
                    onChange={(e) => setNewFlowName(e.target.value)}
                    placeholder="e.g. Customer Support & Order Bot"
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">
                    Description <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    value={newFlowDesc}
                    onChange={(e) => setNewFlowDesc(e.target.value)}
                    placeholder="Briefly describe what this flow handles..."
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 resize-none"
                  />
                </div>

                {/* Template Starter Options with sleek SVG icons */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-2">
                    Starter Template
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      {
                        id: "blank" as const,
                        name: "Blank Canvas",
                        desc: "Start fresh with default Start trigger node",
                        icon: <SparklesIcon className="w-4 h-4 text-emerald-600" />,
                      },
                      {
                        id: "welcome" as const,
                        name: "Welcome Menu",
                        desc: "Start trigger + Choice Buttons",
                        icon: <MessageSquareIcon className="w-4 h-4 text-sky-600" />,
                      },
                      {
                        id: "support" as const,
                        name: "Helpdesk Menu",
                        desc: "Start trigger + Selection List",
                        icon: <HelpCircleIcon className="w-4 h-4 text-violet-600" />,
                      },
                      {
                        id: "order" as const,
                        name: "Order Tracking",
                        desc: "Start trigger + Text Message query",
                        icon: <PackageIcon className="w-4 h-4 text-amber-600" />,
                      },
                    ].map((tpl) => (
                      <div
                        key={tpl.id}
                        onClick={() => setSelectedTemplate(tpl.id)}
                        className={`p-3 rounded-2xl border cursor-pointer transition-all text-left ${
                          selectedTemplate === tpl.id
                            ? "border-emerald-500 bg-emerald-50/50 ring-2 ring-emerald-500/20"
                            : "border-slate-200 bg-slate-50/50 hover:bg-slate-50"
                        }`}
                      >
                        <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center mb-2 shadow-2xs">
                          {tpl.icon}
                        </div>
                        <p className="text-xs font-bold text-slate-900">{tpl.name}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">{tpl.desc}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating || !newFlowName.trim()}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-emerald-600/20 transition-all flex items-center gap-2"
                >
                  {isCreating ? "Creating..." : "Create & Launch Builder →"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 6. EDIT FLOW DETAILS MODAL */}
      {/* ========================================================================= */}
      {editFlowModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-md overflow-hidden animate-in zoom-in-95 duration-200">
            <form onSubmit={handleSaveEdit}>
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                <h3 className="text-sm font-bold text-slate-900">Edit Flow Details</h3>
                <button
                  type="button"
                  onClick={() =>
                    setEditFlowModal({ isOpen: false, flow: null, name: "", description: "" })
                  }
                  className="w-7 h-7 rounded-full hover:bg-slate-200 text-slate-400 flex items-center justify-center"
                >
                  ✕
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">Flow Name</label>
                  <input
                    type="text"
                    required
                    value={editFlowModal.name}
                    onChange={(e) =>
                      setEditFlowModal((prev) => ({ ...prev, name: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 mb-1">Description</label>
                  <textarea
                    rows={3}
                    value={editFlowModal.description}
                    onChange={(e) =>
                      setEditFlowModal((prev) => ({ ...prev, description: e.target.value }))
                    }
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 text-slate-800 resize-none"
                  />
                </div>
              </div>

              <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setEditFlowModal({ isOpen: false, flow: null, name: "", description: "" })
                  }
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 shadow-md shadow-emerald-600/20"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
