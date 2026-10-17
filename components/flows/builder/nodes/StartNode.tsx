"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { type StartNodeData } from "@/lib/types/flows";
import { ZapIcon } from "../icons";

function StartNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as unknown as StartNodeData;
  const triggers = Array.isArray(nodeData.triggers) ? nodeData.triggers : [];

  return (
    <div
      className={`w-72 rounded-xl bg-white border transition-all duration-200 shadow-xs ${
        selected
          ? "border-emerald-500 ring-2 ring-emerald-500/20 shadow-md"
          : "border-slate-200/90 hover:border-slate-300 hover:shadow-xs"
      }`}
    >
      {/* Node Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-100 rounded-t-xl">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-[#008069] text-white flex items-center justify-center shadow-2xs">
            <ZapIcon className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-semibold text-slate-800">Start Trigger</span>
        </div>
        <span className="text-[10px] font-medium text-[#008069] bg-emerald-50 border border-emerald-200/60 px-2 py-0.5 rounded-full">
          Initial
        </span>
      </div>

      {/* Node Body */}
      <div className="p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium text-slate-400">Trigger Keywords</span>
          <span className="text-[10px] font-semibold text-slate-500">
            {triggers.length}/4
          </span>
        </div>

        {triggers.length === 0 ? (
          <div className="p-2.5 rounded-lg border border-dashed border-slate-200 text-center text-xs text-slate-400 bg-slate-50/50">
            Set trigger keywords in editor
          </div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {triggers.map((trigger, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1 text-[11px] font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded-md border border-slate-200/70"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-[#008069]" />
                {trigger}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Single Output Handle */}
      <Handle
        type="source"
        position={Position.Bottom}
        id="default"
        className="!w-3 !h-3 !bg-[#008069] !border-2 !border-white !rounded-full !bottom-[-6px] hover:scale-125 transition-transform shadow-xs"
      />
    </div>
  );
}

export default memo(StartNode);
