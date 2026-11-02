import React from "react";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getEmailLogs, getEmailLogsStats } from "@/lib/db/queries/emails";
import { EmailLogsExplorerView } from "@/components/admin/email-logs/EmailLogsExplorerView";
import type { EmailCategory, EmailDeliveryStatus } from "@/lib/db/schema/emails";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Email Logs Explorer | WhatsApp Portal Admin",
  description: "Audit and inspect outbound platform emails, delivery statuses, and SMTP failure diagnostics.",
};

interface EmailLogsPageProps {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
    category?: string;
    status?: string;
  }>;
}

export default async function EmailLogsPage(props: EmailLogsPageProps) {
  await requireAdmin();

  const searchParams = await props.searchParams;
  const page = Math.max(1, parseInt(searchParams.page || "1", 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.pageSize || "25", 10)));
  const search = searchParams.search;
  const category = (searchParams.category || "all") as EmailCategory | "all";
  const status = (searchParams.status || "all") as EmailDeliveryStatus | "all";

  const [logsResult, stats] = await Promise.all([
    getEmailLogs({ page, pageSize, search, category, status }),
    getEmailLogsStats(),
  ]);

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Page Header (Server Component rendered layout) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Email Logs Explorer
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit outbound platform communications, delivery statuses, automated milestone triggers, and inspect delivery error traces.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Link
            href="/admin/subscriptions"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition shadow-2xs"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-slate-500">
              <rect width="20" height="14" x="2" y="5" rx="2" />
              <line x1="2" x2="22" y1="10" y2="10" />
            </svg>
            <span>Subscriptions</span>
          </Link>
          <Link
            href="/admin/users"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition shadow-2xs"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5 text-slate-500">
              <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span>User Accounts</span>
          </Link>
        </div>
      </div>

      {/* Interactive Logs Explorer */}
      <EmailLogsExplorerView
        initialLogs={logsResult.data}
        initialPagination={logsResult.pagination}
        initialStats={stats}
      />
    </div>
  );
}
