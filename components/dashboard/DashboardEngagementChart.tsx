"use client";

import React, { useState, useEffect } from "react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { type DayEngagementData } from "@/lib/db/queries/dashboard";

export interface DashboardEngagementChartProps {
  data: DayEngagementData[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{
    color?: string;
    name?: string;
    value?: number | string;
    dataKey?: string;
  }>;
  label?: string;
}

function MinimalistChartTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="bg-slate-900 text-white p-2.5 rounded-lg shadow-lg border border-slate-800 text-xs space-y-1 min-w-[150px]">
      <p className="font-semibold text-slate-300 border-b border-slate-800 pb-1 text-[11px]">
        {label}
      </p>
      <div className="space-y-0.5">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-3 text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-400">
              <span
                className="w-2 h-2 rounded-xs shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}:
            </span>
            <span className="font-mono font-bold text-white">
              {entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function DashboardEngagementChart({ data }: DashboardEngagementChartProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const maxVal = Math.max(...data.map((d) => Math.max(d.sent, d.delivered, d.read)), 0);
  const yDomainMax = maxVal > 0 ? Math.ceil(maxVal * 1.3) : 8;

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] space-y-4">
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
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-none">
              Past 7 Days Engagements
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Daily volume of sent, delivered, and read messages
            </p>
          </div>
        </div>

        <span className="px-2 py-0.5 rounded text-[11px] font-medium text-slate-500 bg-white border border-slate-200/80">
          7-Day Trend
        </span>
      </div>

      {/* Chart Canvas */}
      <div className="w-full pt-1 min-h-[260px] flex items-center justify-center">
        {!isMounted ? (
          <div className="h-[260px] w-full flex items-center justify-center bg-slate-50/40 rounded-xl animate-pulse">
            <span className="text-xs text-slate-400 font-medium">
              Loading engagement timeline...
            </span>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart
              data={data}
              margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorSentHill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#1e293b" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="#1e293b" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#f1f5f9"
              />
              <XAxis
                dataKey="label"
                stroke="#94a3b8"
                fontSize={10}
                tickLine={false}
                axisLine={{ stroke: "#f1f5f9" }}
              />
              <YAxis
                stroke="#94a3b8"
                fontSize={10}
                tickLine={false}
                axisLine={false}
                domain={[0, yDomainMax]}
                allowDecimals={false}
              />
              <Tooltip content={<MinimalistChartTooltip />} />

              {/* Sent Messages (Dark smooth mountain curve with gradient) */}
              <Area
                type="monotone"
                dataKey="sent"
                name="Sent Messages"
                stroke="#1e293b"
                strokeWidth={1.75}
                fillOpacity={1}
                fill="url(#colorSentHill)"
              />

              {/* Delivered (Emerald line) */}
              <Area
                type="monotone"
                dataKey="delivered"
                name="Delivered"
                stroke="#10b981"
                strokeWidth={1.75}
                fill="none"
              />

              {/* Read (Blue line) */}
              <Area
                type="monotone"
                dataKey="read"
                name="Read"
                stroke="#3b82f6"
                strokeWidth={1.75}
                fill="none"
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Legend Footer */}
      <div className="flex flex-wrap items-center justify-center gap-5 pt-2 border-t border-slate-100 text-[11px] text-slate-600">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-xs bg-[#10b981]" />
          <span>Delivered</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-xs bg-[#3b82f6]" />
          <span>Read</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-xs bg-[#1e293b]" />
          <span>Sent Messages</span>
        </div>
      </div>
    </div>
  );
}
