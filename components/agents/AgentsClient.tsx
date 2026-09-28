"use client";

import React, { useState, useTransition, useMemo } from "react";
import { type Agent } from "@/lib/db/schema/agents";
import {
  createAgentAction,
  deleteAgentAction,
  updateAgentAction,
} from "@/app/(dashboard)/agents/actions";

interface AgentsClientProps {
  initialAgents: Agent[];
}

export const MANDATORY_PERMISSIONS = ["live_chats", "contacts"] as const;

export const AVAILABLE_PERMISSIONS = [
  { id: "live_chats", label: "Live Chats" },
  { id: "contacts", label: "Contacts" },
  { id: "campaigns", label: "Campaigns" },
  { id: "templates", label: "Templates" },
  { id: "medias", label: "Media Library" },
  { id: "flows", label: "Automation Flows" },
];

export default function AgentsClient({ initialAgents }: AgentsClientProps) {
  const [agentsList, setAgentsList] = useState<Agent[]>(initialAgents);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Form State - Live Chats and Contacts are mandatory defaults
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([
    ...MANDATORY_PERMISSIONS,
  ]);

  const openCreateModal = () => {
    setEditingAgent(null);
    setErrorMessage(null);
    setSelectedPermissions([...MANDATORY_PERMISSIONS]);
    setIsModalOpen(true);
  };

  const openEditModal = (agent: Agent) => {
    setEditingAgent(agent);
    setErrorMessage(null);
    const perms = Array.isArray(agent.permissions)
      ? (agent.permissions as string[])
      : [];
    setSelectedPermissions(
      Array.from(new Set([...perms, ...MANDATORY_PERMISSIONS]))
    );
    setIsModalOpen(true);
  };

  const togglePermission = (id: string) => {
    // Mandatory permissions cannot be unchecked or changed
    if (MANDATORY_PERMISSIONS.includes(id as (typeof MANDATORY_PERMISSIONS)[number])) {
      return;
    }
    setSelectedPermissions((prev) =>
      prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]
    );
  };

  const handleSubmitAgent = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const form = e.currentTarget;
    const formData = new FormData(form);
    // Ensure mandatory permissions are always included
    const finalPermissions = Array.from(
      new Set([...selectedPermissions, ...MANDATORY_PERMISSIONS])
    );
    formData.set("permissions", JSON.stringify(finalPermissions));

    if (editingAgent) {
      formData.set("agentId", editingAgent.id);
    }

    startTransition(async () => {
      const result = editingAgent
        ? await updateAgentAction(formData)
        : await createAgentAction(formData);

      if (!result.success) {
        setErrorMessage(
          result.error || `Failed to ${editingAgent ? "update" : "create"} agent.`
        );
      } else {
        setIsModalOpen(false);
        setEditingAgent(null);
        form.reset();
        setSelectedPermissions([...MANDATORY_PERMISSIONS]);
        // Trigger soft refresh
        window.location.reload();
      }
    });
  };

  const handleDeleteAgent = (agentId: string, agentName: string) => {
    if (!window.confirm(`Are you sure you want to delete agent "${agentName}"?`)) {
      return;
    }

    startTransition(async () => {
      const res = await deleteAgentAction(agentId);
      if (res.success) {
        setAgentsList((prev) => prev.filter((a) => a.id !== agentId));
      } else {
        alert(res.error || "Failed to delete agent.");
      }
    });
  };

  // Filtered Agents
  const filteredAgents = useMemo(() => {
    return agentsList.filter((agent) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        agent.name.toLowerCase().includes(q) ||
        agent.email.toLowerCase().includes(q) ||
        (agent.phoneNumber && agent.phoneNumber.includes(q));

      const matchesStatus =
        statusFilter === "all" || agent.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [agentsList, searchQuery, statusFilter]);

  // Metrics
  const totalAgents = agentsList.length;
  const activeAgents = agentsList.filter((a) => a.status === "active").length;
  const inactiveAgents = agentsList.filter((a) => a.status === "inactive").length;

  return (
    <div className="space-y-6">
      {/* Top Header & Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Agents Directory
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Create and manage team agents to assist with customer support and broadcasts
          </p>
        </div>

        {/* Create Agent Button */}
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs sm:text-sm font-semibold shadow-md shadow-emerald-600/20 hover:from-emerald-500 hover:to-teal-500 hover:shadow-emerald-600/30 transition-all cursor-pointer active:scale-98 shrink-0"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 20 20"
            fill="currentColor"
            className="w-4 h-4"
          >
            <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
          </svg>
          <span>Create Agent</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Agents
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{totalAgents}</span>
            <span className="text-xs text-slate-500">registered</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Active Agents
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-600">{activeAgents}</span>
            <span className="text-xs text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full font-medium">
              Enabled
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Inactive Agents
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-600">{inactiveAgents}</span>
            <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full font-medium">
              Disabled
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-200/90 shadow-2xs">
        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clipRule="evenodd"
              />
            </svg>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search agents by name, email, or phone..."
            className="w-full rounded-xl bg-slate-50 border border-slate-200 pl-9 pr-3.5 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>

        {/* Status Filter */}
        <div className="flex items-center gap-2 self-end sm:self-center">
          <label htmlFor="statusFilter" className="text-xs text-slate-500 font-medium">
            Status:
          </label>
          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-700 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          >
            <option value="all">All Status</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>
        </div>
      </div>

      {/* Agents Table or Empty State */}
      {filteredAgents.length === 0 ? (
        <div className="rounded-3xl bg-white border border-slate-200/90 shadow-xs p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600 mb-3.5">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-7 h-7"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <line x1="19" y1="8" x2="19" y2="14" />
              <line x1="22" y1="11" x2="16" y2="11" />
            </svg>
          </div>
          <h3 className="text-base font-bold text-slate-900">
            {searchQuery || statusFilter !== "all"
              ? "No agents match your filter"
              : "No agents created yet"}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-5">
            {searchQuery || statusFilter !== "all"
              ? "Try adjusting your search criteria or clearing filters to view agents."
              : "Get started by adding your first agent. Delegate WhatsApp chats, audience management, and campaigns."}
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 hover:bg-emerald-500 transition-all cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4"
            >
              <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
            </svg>
            <span>Create Agent</span>
          </button>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200/90 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-slate-400 font-semibold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-4">Agent Name</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Phone</th>
                  <th className="py-3 px-4">Permissions</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Created</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredAgents.map((agent) => {
                  const permissionsArr = Array.isArray(agent.permissions)
                    ? (agent.permissions as string[])
                    : [];

                  return (
                    <tr
                      key={agent.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      {/* Name & Avatar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white font-bold flex items-center justify-center text-xs uppercase shrink-0 shadow-2xs">
                            {agent.name.charAt(0)}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 text-xs 2xl:text-sm">
                              {agent.name}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Email */}
                      <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                        {agent.email}
                      </td>

                      {/* Phone */}
                      <td className="py-3.5 px-4 text-slate-600">
                        {agent.phoneNumber || "—"}
                      </td>

                      {/* Permissions */}
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {permissionsArr.length === 0 ? (
                            <span className="text-[10px] text-slate-400">None</span>
                          ) : (
                            permissionsArr.map((perm) => (
                              <span
                                key={perm}
                                className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium border border-slate-200/60"
                              >
                                {perm.replace("_", " ")}
                              </span>
                            ))
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {agent.status === "active" ? (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
                            Inactive
                          </span>
                        )}
                      </td>

                      {/* Created At */}
                      <td className="py-3.5 px-4 text-slate-400 text-[11px]">
                        {agent.createdAt
                          ? new Date(agent.createdAt).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : "—"}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(agent)}
                            disabled={isPending}
                            className="p-1.5 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            title="Edit Agent"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-4 h-4"
                            >
                              <path d="M5.433 13.917l1.262-3.155A4 4 0 017.58 9.42l6.92-6.918a2.121 2.121 0 013 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 01-.65-.65z" />
                              <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0010 3H4.75A2.75 2.75 0 002 5.75v9.5A2.75 2.75 0 004.75 18h9.5A2.75 2.75 0 0017 15.25V10a.75.75 0 00-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteAgent(agent.id, agent.name)}
                            disabled={isPending}
                            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            title="Delete Agent"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-4 h-4"
                            >
                              <path
                                fillRule="evenodd"
                                d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Agent Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  {editingAgent ? (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="w-4 h-4"
                    >
                      <path d="M5.433 13.917l1.262-3.155A4 4 0 017.58 9.42l6.92-6.918a2.121 2.121 0 013 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 01-.65-.65z" />
                      <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0010 3H4.75A2.75 2.75 0 002 5.75v9.5A2.75 2.75 0 004.75 18h9.5A2.75 2.75 0 0017 15.25V10a.75.75 0 00-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5z" />
                    </svg>
                  ) : (
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="w-4 h-4"
                    >
                      <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
                    </svg>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {editingAgent ? `Edit Agent: ${editingAgent.name}` : "Create New Agent"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {editingAgent
                      ? "Update credentials, status, or module permissions"
                      : "Fill in the agent account details"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingAgent(null);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Error Alert */}
            {errorMessage && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
                <span className="font-bold">Error:</span>
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Form */}
            <form
              key={editingAgent ? editingAgent.id : "new-agent"}
              onSubmit={handleSubmitAgent}
              className="mt-4 space-y-4"
            >
              {/* Name & Email Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="agent_name"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                  >
                    Agent Name *
                  </label>
                  <input
                    id="agent_name"
                    name="name"
                    type="text"
                    required
                    defaultValue={editingAgent?.name ?? ""}
                    placeholder="e.g. Sarah Connor"
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="agent_email"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                  >
                    Email Address *
                  </label>
                  <input
                    id="agent_email"
                    name="email"
                    type="email"
                    required
                    defaultValue={editingAgent?.email ?? ""}
                    placeholder="agent@company.com"
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Password & Phone Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="agent_password"
                      className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700"
                    >
                      {editingAgent ? "Password" : "Password *"}
                    </label>
                    {editingAgent && (
                      <span className="text-[10px] text-slate-400 font-normal">
                        Leave blank to keep
                      </span>
                    )}
                  </div>
                  <input
                    id="agent_password"
                    name="password"
                    type="password"
                    required={!editingAgent}
                    placeholder={
                      editingAgent
                        ? "Enter new password to update"
                        : "Minimum 6 characters"
                    }
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="agent_phone"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                  >
                    Phone Number
                  </label>
                  <input
                    id="agent_phone"
                    name="phoneNumber"
                    type="tel"
                    defaultValue={editingAgent?.phoneNumber ?? ""}
                    placeholder="+1234567890"
                    className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              </div>

              {/* Status */}
              <div>
                <label
                  htmlFor="agent_status"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700 mb-1"
                >
                  Status
                </label>
                <select
                  id="agent_status"
                  name="status"
                  defaultValue={editingAgent?.status ?? "active"}
                  className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:bg-white focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                >
                  <option value="active">Active (Can log in &amp; access assigned modules)</option>
                  <option value="inactive">Inactive (Deactivated)</option>
                </select>
              </div>

              {/* Permissions Checklist */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-700">
                    Module Permissions
                  </label>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Live Chats &amp; Contacts are default
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mb-2.5">
                  Live Chats and Contacts access are mandatory for all agents and cannot be changed.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {AVAILABLE_PERMISSIONS.map((perm) => {
                    const isMandatory = MANDATORY_PERMISSIONS.includes(
                      perm.id as (typeof MANDATORY_PERMISSIONS)[number]
                    );
                    const isChecked = isMandatory || selectedPermissions.includes(perm.id);

                    return (
                      <button
                        type="button"
                        key={perm.id}
                        disabled={isMandatory}
                        onClick={() => !isMandatory && togglePermission(perm.id)}
                        title={
                          isMandatory
                            ? `${perm.label} is default access and cannot be disabled`
                            : undefined
                        }
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition-all ${
                          isMandatory
                            ? "bg-slate-100/70 border-slate-200 text-slate-400 opacity-60 cursor-not-allowed select-none"
                            : isChecked
                            ? "bg-emerald-50/70 border-emerald-300 text-emerald-900 cursor-pointer shadow-2xs hover:bg-emerald-50"
                            : "bg-slate-50/60 border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <div
                            className={`h-4 w-4 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                              isMandatory
                                ? "bg-slate-300 border-slate-300 text-slate-600"
                                : isChecked
                                ? "bg-emerald-600 border-emerald-600 text-white"
                                : "border-slate-300 bg-white"
                            }`}
                          >
                            {isChecked && (
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 20 20"
                                fill="currentColor"
                                className="w-3 h-3"
                              >
                                <path
                                  fillRule="evenodd"
                                  d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                                  clipRule="evenodd"
                                />
                              </svg>
                            )}
                          </div>
                          <span
                            className={`text-xs font-semibold ${
                              isMandatory ? "text-slate-500" : ""
                            }`}
                          >
                            {perm.label}
                          </span>
                        </div>

                        {isMandatory && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 bg-slate-200/80 px-1.5 py-0.5 rounded">
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-2.5 h-2.5 opacity-70"
                            >
                              <path
                                fillRule="evenodd"
                                d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
                                clipRule="evenodd"
                              />
                            </svg>
                            Default
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Form Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingAgent(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold shadow-md shadow-emerald-600/20 hover:bg-emerald-500 transition-all cursor-pointer disabled:opacity-60"
                >
                  {isPending ? (
                    <>
                      <svg
                        className="animate-spin h-3.5 w-3.5 text-white"
                        xmlns="http://www.w3.org/2000/svg"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      <span>{editingAgent ? "Saving..." : "Creating..."}</span>
                    </>
                  ) : (
                    <span>{editingAgent ? "Save Changes" : "Create Agent"}</span>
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
