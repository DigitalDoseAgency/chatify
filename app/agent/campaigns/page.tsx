import React from "react";
import Link from "next/link";
import { requireAgent } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getUserCampaignsWithStats } from "@/lib/db/queries/campaigns";
import { getContactsByUserId } from "@/lib/db/queries/contacts";
import CampaignsClient from "@/components/campaigns/CampaignsClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AgentCampaignsPage() {
  const { user, agent, tenant } = await requireAgent();

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  const hasCampaignsPermission = permissions.includes("campaigns");
  const tenantUserId = tenant?.id || agent.userId;

  let credential = null;
  let campaignsList: any[] = [];
  let contactsList: any[] = [];

  if (tenantUserId && hasCampaignsPermission) {
    try {
      const [rawCred, campaigns, contacts] = await Promise.all([
        getBusinessCredentialsByUserId(tenantUserId),
        getUserCampaignsWithStats(tenantUserId),
        getContactsByUserId(tenantUserId),
      ]);
      credential = rawCred ? JSON.parse(JSON.stringify(rawCred)) : null;
      campaignsList = campaigns || [];
      contactsList = contacts || [];
    } catch (err) {
      console.error("[AgentCampaignsPage] Error loading data:", err);
    }
  }

  return (
    <div className="max-w-7xl w-full mx-auto space-y-6">
      {!hasCampaignsPermission ? (
          <div className="bg-white rounded-3xl border border-slate-200/90 p-8 sm:p-12 text-center shadow-xs space-y-4 max-w-md mx-auto my-12">
            <div className="h-14 w-14 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="w-7 h-7"
              >
                <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              Permission Required
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              You do not have the <strong>Campaigns</strong> module permission assigned to your account. Please contact your business administrator.
            </p>
            <Link
              href="/agent"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Broadcast Campaigns
                </h1>
                <p className="text-xs text-slate-500">
                  Manage and monitor scheduled WhatsApp marketing broadcasts for{" "}
                  <span className="font-semibold text-slate-700">
                    {tenant?.username || tenant?.email}
                  </span>
                </p>
              </div>
            </div>

            <CampaignsClient
              initialCampaigns={campaignsList}
              contacts={contactsList}
              credential={credential}
              basePath="/agent/campaigns"
            />
          </div>
        )}
    </div>
  );
}
