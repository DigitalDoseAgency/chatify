"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { type TextMessageNodeData } from "@/lib/types/flows";
import { MessageSquareIcon } from "../icons";

function TextMessageNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as unknown as TextMessageNodeData;
  const bodyText = nodeData.bodyText || "";

  return (
    <div
      className={`w-72 rounded-2xl bg-white border transition-all duration-200 shadow-xs ${
        selected
          ? "border-sky-500 ring-2 ring-sky-500/20 shadow-md"
          : "border-slate-200/90 hover:border-slate-300 hover:shadow-xs"
      }`}
    >
      {/* Target Handle (Incoming) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-sky-500 !border-2 !border-white !rounded-full !top-[-6px] hover:scale-125 transition-transform shadow-xs"
      />

      {/* Node Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-100 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-sky-500 text-white flex items-center justify-center shadow-2xs">
            <MessageSquareIcon className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-semibold text-slate-800">Text Message</span>
        </div>
        <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
          Terminal
        </span>
      </div>

      {/* Node Body */}
      <div className="p-3.5 space-y-2">
        {bodyText ? (
          <div className="p-2.5 bg-slate-50 border border-slate-200/70 rounded-xl text-xs text-slate-800 whitespace-pre-wrap line-clamp-4 leading-relaxed font-sans">
            {bodyText}
          </div>
        ) : (
          <div className="p-3 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400 bg-slate-50/50">
            Set message text in editor
          </div>
        )}
      </div>

      {/* Terminal Node - No Source Handles */}
    </div>
  );
}

export default memo(TextMessageNode);
