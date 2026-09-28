import React from "react";
import Link from "next/link";
import { requireAgent } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getWabaTemplates, type MetaTemplate } from "@/lib/meta/templates";
import TemplatesClient from "@/components/templates/TemplatesClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AgentTemplatesPage() {
  const { user, agent, tenant } = await requireAgent();

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  const hasTemplatesPermission = permissions.includes("templates");
  const tenantUserId = tenant?.id || agent.userId;

  let credential = null;
  let initialTemplates: MetaTemplate[] = [];
  let fetchError: string | null = null;

  if (tenantUserId && hasTemplatesPermission) {
    try {
      const rawCred = await getBusinessCredentialsByUserId(tenantUserId);
      credential = rawCred ? JSON.parse(JSON.stringify(rawCred)) : null;

      if (credential?.wabaId && credential?.accessToken) {
        try {
          initialTemplates = await getWabaTemplates(
            credential.wabaId,
            credential.accessToken
          );
        } catch (err) {
          console.error("[AgentTemplatesPage Load Error]:", err);
          fetchError =
            err instanceof Error
              ? err.message
              : "Failed to fetch WhatsApp templates from Meta Cloud API.";
        }
      }
    } catch (err) {
      console.error("[AgentTemplatesPage] Error fetching credentials:", err);
    }
  }

  const isConnected = Boolean(
    credential && credential.wabaId && credential.accessToken
  );

  return (
    <div className="max-w-7xl w-full mx-auto space-y-6">
      {!hasTemplatesPermission ? (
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
              You do not have the <strong>Templates</strong> module permission assigned to your account. Please contact your business administrator.
            </p>
            <Link
              href="/agent"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : !isConnected || !credential ? (
          <div className="bg-white rounded-3xl border border-slate-200/80 p-8 sm:p-12 text-center shadow-xs space-y-4 max-w-xl mx-auto my-8">
            <div className="h-16 w-16 mx-auto rounded-3xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="w-8 h-8"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              </svg>
            </div>
            <div className="space-y-2">
              <h2 className="text-xl font-bold text-slate-900">
                Tenant WhatsApp Offline
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                The business organization (<strong>{tenant?.username || tenant?.email}</strong>) has not connected their official WhatsApp Business Account (WABA) with Meta Cloud API yet.
              </p>
            </div>
            <div className="pt-2">
              <Link
                href="/agent"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
              >
                Return to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Message Templates
                </h1>
                <p className="text-xs text-slate-500">
                  Manage, preview, and create Meta-approved WhatsApp Cloud API templates for{" "}
                  <span className="font-semibold text-slate-700">
                    {tenant?.username || tenant?.email}
                  </span>
                </p>
              </div>
            </div>

            <TemplatesClient
              initialTemplates={initialTemplates}
              wabaId={credential.wabaId}
              error={fetchError}
            />
          </div>
        )}
    </div>
  );
}
