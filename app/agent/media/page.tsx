import React from "react";
import Link from "next/link";
import { requireAgent } from "@/lib/auth";
import { getMediasByUserId } from "@/lib/db/queries/medias";
import MediasClient from "@/components/medias/MediasClient";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AgentMediaPage() {
  const { user, agent, tenant } = await requireAgent();

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  const hasMediaPermission = permissions.includes("medias");
  const tenantUserId = tenant?.id || agent.userId;

  let mediasList: any[] = [];

  if (tenantUserId && hasMediaPermission) {
    try {
      mediasList = await getMediasByUserId(tenantUserId);
    } catch (err) {
      console.error("[AgentMediaPage] Error loading media assets:", err);
    }
  }

  return (
    <div className="max-w-7xl w-full mx-auto space-y-6">
      {!hasMediaPermission ? (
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
              You do not have the <strong>Media Library</strong> module permission assigned to your account. Please contact your business administrator.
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
                  Media Library
                </h1>
                <p className="text-xs text-slate-500">
                  Upload, compress, and organize images and documents for marketing campaigns for{" "}
                  <span className="font-semibold text-slate-700">
                    {tenant?.username || tenant?.email}
                  </span>
                </p>
              </div>
            </div>

            <MediasClient initialMedias={mediasList} />
          </div>
        )}
    </div>
  );
}
