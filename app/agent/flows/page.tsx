import React from "react";
import Link from "next/link";
import { requireAgent } from "@/lib/auth";
import { getFlowsByUserId } from "@/lib/db/queries/flows";
import { type FlowsListResponse } from "@/lib/types/flows";
import FlowsListClient from "@/components/flows/FlowsListClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AgentFlowsPage() {
  const { user, agent, tenant } = await requireAgent();

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  const hasFlowsPermission = permissions.includes("flows");
  const tenantUserId = tenant?.id || agent.userId;

  let initialFlows: FlowsListResponse = {
    flows: [],
    total: 0,
    page: 1,
    limit: 9,
    totalPages: 1,
  };

  if (tenantUserId && hasFlowsPermission) {
    try {
      initialFlows = await getFlowsByUserId(tenantUserId, {
        page: 1,
        limit: 9,
      });
    } catch (err) {
      console.error("[AgentFlowsPage] Error loading flows:", err);
    }
  }

  return (
    <div className="max-w-7xl w-full mx-auto space-y-6">
      {!hasFlowsPermission ? (
          <div className="bg-white rounded-xl border border-slate-200/90 p-8 sm:p-12 text-center shadow-xs space-y-4 max-w-md mx-auto my-12">
            <div className="h-12 w-12 mx-auto rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="w-6 h-6"
              >
                <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-slate-800">
              Permission Required
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              You do not have the <strong>Automation Flows</strong> module permission assigned to your account. Please contact your business administrator.
            </p>
            <Link
              href="/agent"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#008069] text-white text-xs font-semibold hover:bg-[#006e5a] transition-colors shadow-xs"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-800 tracking-tight">
                  Automation Flows
                </h1>
                <p className="text-xs text-slate-500">
                  Build and manage conversational WhatsApp chatbot automation for{" "}
                  <span className="font-semibold text-slate-700">
                    {tenant?.username || tenant?.email}
                  </span>
                </p>
              </div>
            </div>

            <FlowsListClient
              initialData={initialFlows}
              basePath="/agent/flows"
            />
          </div>
        )}
    </div>
  );
}
