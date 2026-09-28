import React from "react";
import Link from "next/link";
import { requireAgent } from "@/lib/auth";
import { getContactsPaginated } from "@/lib/db/queries/contacts";
import AgentContactsClient from "@/components/agent/AgentContactsClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

interface AgentContactsPageProps {
  searchParams?: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
    category?: string;
  }>;
}

export default async function AgentContactsPage({ searchParams }: AgentContactsPageProps) {
  const { agent, tenant } = await requireAgent();

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  const hasContactsPermission = permissions.includes("contacts");
  const query = searchParams ? await searchParams : {};

  const page = query.page ? parseInt(query.page, 10) : 1;
  const pageSize = query.pageSize ? parseInt(query.pageSize, 10) : 20;

  let paginatedData: {
    contacts: import("@/lib/db/schema").Contact[];
    pagination: { total: number; page: number; pageSize: number; totalPages: number };
  } = {
    contacts: [],
    pagination: { total: 0, page: 1, pageSize: 20, totalPages: 1 },
  };

  if (tenant?.id && hasContactsPermission) {
    try {
      paginatedData = await getContactsPaginated(tenant.id, {
        page,
        pageSize,
        search: query.search,
        category: query.category,
      });
    } catch (err) {
      console.error("[AgentContactsPage] Error loading contacts:", err);
    }
  }

  return (
    <div className="max-w-7xl w-full mx-auto space-y-6">
      {!hasContactsPermission ? (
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
              You do not have the <strong>Contacts</strong> module permission assigned to your account. Please contact your administrator.
            </p>
            <Link
              href="/agent"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : (
          <AgentContactsClient
            initialContacts={paginatedData.contacts}
            initialPagination={paginatedData.pagination}
            userId={tenant?.id || agent.userId}
          />
        )}
    </div>
  );
}
