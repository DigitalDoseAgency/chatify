import React from "react";
import Link from "next/link";
import { requireAgent } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { InboxPage } from "@/components/inbox/InboxPage";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface AgentChatsPageProps {
  searchParams?: Promise<{ phone?: string; contactId?: string }>;
}

export default async function AgentChatsPage({ searchParams }: AgentChatsPageProps) {
  const { user, agent, tenant } = await requireAgent();

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  const hasChatPermission = permissions.includes("live_chats");
  const resolvedParams = searchParams ? await searchParams : {};
  const initialPhone = resolvedParams.phone || null;

  let credential = null;
  if (tenant?.id) {
    const rawCredential = await getBusinessCredentialsByUserId(tenant.id);
    credential = rawCredential ? JSON.parse(JSON.stringify(rawCredential)) : null;
  }

  const isConnected = Boolean(
    credential &&
      credential.wabaId &&
      credential.phoneNumberId &&
      credential.accessToken
  );

  return (
    <div className="h-full flex-1 min-h-0 flex flex-col overflow-hidden">
      {!hasChatPermission ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="bg-white rounded-3xl border border-slate-200/90 p-8 sm:p-12 text-center shadow-xs space-y-4 max-w-md mx-auto">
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
                You do not have the <strong>Live Chats</strong> module permission assigned to your account. Please request access from your business administrator.
              </p>
              <Link
                href="/agent"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                Return to Dashboard
              </Link>
            </div>
          </div>
        ) : !isConnected || !credential ? (
          <div className="flex-1 flex items-center justify-center p-6">
            <div className="bg-white rounded-3xl border border-slate-200/90 p-8 sm:p-12 text-center shadow-xs space-y-4 max-w-md mx-auto">
              <div className="h-14 w-14 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  className="w-7 h-7"
                >
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <h2 className="text-lg font-bold text-slate-900">
                Tenant WhatsApp Offline
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                The business organization you are assigned to (<strong>{tenant?.username || tenant?.email}</strong>) has not connected their official WhatsApp Business Cloud API account yet.
              </p>
              <Link
                href="/agent"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                Return to Dashboard
              </Link>
            </div>
          </div>
        ) : (
          <InboxPage
            user={{
              ...user,
              id: tenant?.id || user.id,
            }}
            credential={credential}
            initialPhone={initialPhone}
          />
        )}
    </div>
  );
}
