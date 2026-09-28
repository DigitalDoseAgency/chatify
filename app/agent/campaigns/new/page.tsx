import React from "react";
import Link from "next/link";
import { requireAgent } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getContactsByUserId } from "@/lib/db/queries/contacts";
import { getMediasByUserId } from "@/lib/db/queries/medias";
import { getFlowsByUserId } from "@/lib/db/queries/flows";
import { getWabaTemplates, type MetaTemplate } from "@/lib/meta/templates";
import CampaignForm from "@/components/campaigns/CampaignForm";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AgentNewCampaignPage() {
  const { user, agent, tenant } = await requireAgent();

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  const hasCampaignsPermission = permissions.includes("campaigns");
  const tenantUserId = tenant?.id || agent.userId;

  let credential = null;
  let contactsList: any[] = [];
  let userMedias: any[] = [];
  let flowsData: { flows: any[] } = { flows: [] };
  let metaTemplates: MetaTemplate[] = [];

  if (tenantUserId && hasCampaignsPermission) {
    try {
      const [rawCred, contacts, medias, flows] = await Promise.all([
        getBusinessCredentialsByUserId(tenantUserId),
        getContactsByUserId(tenantUserId),
        getMediasByUserId(tenantUserId),
        getFlowsByUserId(tenantUserId, { limit: 100 }),
      ]);
      credential = rawCred ? JSON.parse(JSON.stringify(rawCred)) : null;
      contactsList = contacts || [];
      userMedias = medias || [];
      flowsData = flows || { flows: [] };

      if (credential?.wabaId && credential?.accessToken) {
        try {
          metaTemplates = await getWabaTemplates(
            credential.wabaId,
            credential.accessToken,
            100
          );
        } catch (e) {
          console.warn("[AgentNewCampaignPage] Could not load Meta templates:", e);
        }
      }
    } catch (err) {
      console.error("[AgentNewCampaignPage] Error loading data:", err);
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
              You do not have the <strong>Campaigns</strong> module permission assigned to your account.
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
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  New Broadcast Campaign
                </h1>
                <p className="text-xs text-slate-500">
                  Configure and launch a WhatsApp broadcast campaign for{" "}
                  <span className="font-semibold text-slate-700">
                    {tenant?.username || tenant?.email}
                  </span>
                </p>
              </div>
              <Link
                href="/agent/campaigns"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors shadow-2xs"
              >
                ← Back to Campaigns
              </Link>
            </div>

            <CampaignForm
              contacts={contactsList}
              credential={credential}
              medias={userMedias}
              metaTemplates={metaTemplates}
              flows={flowsData.flows}
            />
          </div>
        )}
    </div>
  );
}
