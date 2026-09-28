"use client";

import React from "react";
import Link from "next/link";
import { type DashboardCampaignSummary } from "@/lib/db/queries/dashboard";

export interface RecentCampaignsTableProps {
  campaigns: DashboardCampaignSummary[];
}

export default function RecentCampaignsTable({ campaigns }: RecentCampaignsTableProps) {
  const getRelativeTime = (date: Date | string | null) => {
    if (!date) return "Recently";
    const d = new Date(date);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffHours / 24);

    if (diffDays === 0) {
      if (diffHours === 0) return "Just now";
      return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
    }
    if (diffDays === 1) return "1 day ago";
    if (diffDays < 7) return `${diffDays} days ago`;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Active
          </span>
        );
      case "completed":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-blue-50 text-blue-600 border border-blue-200/60">
            Completed
          </span>
        );
      case "pending":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200/60">
            Pending
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-red-50 text-red-600 border border-red-200/60">
            Failed
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-4 h-4 text-slate-700"
          >
            <line x1="22" y1="2" x2="11" y2="13" />
            <polygon points="22 2 15 22 11 13 2 9 22 2" />
          </svg>
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-none">
              Recent Campaigns
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Latest WhatsApp broadcast campaigns and delivery outcomes
            </p>
          </div>
        </div>

        <Link
          href="/campaigns"
          className="text-xs font-medium text-slate-500 hover:text-slate-900 flex items-center gap-1 transition-colors"
        >
          <span>View All</span>
          <span className="text-sm leading-none">&rarr;</span>
        </Link>
      </div>

      {/* Campaigns List */}
      {campaigns.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400">
          No broadcast campaigns yet. Create your first campaign to see metrics here.
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {campaigns.map((camp) => {
            const hasTestTag =
              camp.name.toLowerCase().includes("test") ||
              (Array.isArray(camp.category) && camp.category.includes("test"));

            return (
              <div
                key={camp.id}
                className="py-3.5 flex items-center justify-between gap-4 group"
              >
                {/* Left side: Name, pills, metadata */}
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-bold text-slate-900 truncate">
                      {camp.name}
                    </span>
                    {getStatusBadge(camp.status)}
                    {hasTestTag && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200/50">
                        Test
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-[11px] text-slate-400 flex-wrap">
                    <span className="flex items-center gap-1">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="w-3 h-3 text-slate-400"
                      >
                        <path
                          fillRule="evenodd"
                          d="M10 18a8 8 0 100-16 8 8 0 000 16zm.75-13a.75.75 0 00-1.5 0v5c0 .414.336.75.75.75h4a.75.75 0 000-1.5h-3.25V5z"
                          clipRule="evenodd"
                        />
                      </svg>
                      {getRelativeTime(camp.createdAt)}
                    </span>
                    <span className="text-slate-300">•</span>
                    <span>Daily limit: {camp.dailyLimit || 250} msg/day</span>
                    <span className="text-slate-300">•</span>
                    <span className="font-medium text-emerald-600">
                      {camp.deliveryRate}% delivered
                    </span>
                    <span className="text-slate-300">•</span>
                    <span>{camp.readRate}% read</span>
                  </div>
                </div>

                {/* Right side: Analytics button */}
                <Link
                  href={`/campaigns/${camp.id}`}
                  className="px-3 py-1 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs transition-colors flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <span>Analytics</span>
                  <span className="text-[11px] leading-none">↗</span>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
