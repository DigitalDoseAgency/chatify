"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { type AdReferralTriggerNodeData } from "@/lib/types/flows";
import { MegaphoneIcon as Megaphone } from "../icons";

function AdReferralTriggerNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as unknown as AdReferralTriggerNodeData;
  const triggerMode = nodeData.triggerMode || "all";
  const adIdFilter = nodeData.adIdFilter;

  return (
    <div
      className={`w-72 rounded-xl bg-white border transition-all duration-200 shadow-xs ${
        selected
          ? "border-indigo-500 ring-2 ring-indigo-500/20 shadow-md"
          : "border-slate-200/90 hover:border-slate-300 hover:shadow-xs"
      }`}
    >
      {/* Node Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-indigo-50/80 border-b border-indigo-100/60 rounded-t-xl">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-indigo-600 text-white flex items-center justify-center shadow-2xs">
            <Megaphone className="w-3.5 h-3.5" />
          </div>
          <span className="text-xs font-semibold text-slate-800">On Ad Referral</span>
        </div>
        <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-100/60 border border-indigo-200/60 px-2 py-0.5 rounded-full">
          CTWA Trigger
        </span>
      </div>

      {/* Node Body */}
      <div className="p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-slate-400">Match Condition</span>
          <span className="text-[10px] font-semibold text-indigo-600 uppercase">
            {triggerMode === "all" ? "Any Ad Lead" : "Filtered Ad"}
          </span>
        </div>

        {triggerMode === "all" ? (
          <div className="p-2.5 rounded-lg border border-indigo-100 text-xs text-indigo-800 bg-indigo-50/40 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
            <span className="text-[11px] font-medium">Triggers on all inbound ad clicks</span>
          </div>
        ) : (
          <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs space-y-1">
            <span className="text-[10px] text-slate-400 block font-semibold uppercase">
              Target WhatsApp Ad ID
            </span>
            <span className="text-[11px] font-mono text-slate-700 font-bold block truncate">
              {adIdFilter || "No Ad ID set (edit in sidebar)"}
            </span>
          </div>
        )}

        <p className="text-[10px] text-slate-400 leading-tight pt-1">
          Passes <code className="text-indigo-600">{"{{ad_headline}}"}</code> & <code className="text-indigo-600">{"{{ad_id}}"}</code> to downstream messages.
        </p>
      </div>

      {/* Single Output Handle */}
      <Handle
        type="source"
        position={Position.Bottom}
        id="default"
        className="!w-3 !h-3 !bg-indigo-600 !border-2 !border-white !rounded-full !bottom-[-6px] hover:scale-125 transition-transform shadow-xs"
      />
    </div>
  );
}

export default memo(AdReferralTriggerNode);
