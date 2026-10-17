"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { type ButtonsNodeData } from "@/lib/types/flows";
import { MousePointerClickIcon } from "../icons";

function ButtonsNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as unknown as ButtonsNodeData;
  const headerType = nodeData.headerType || "none";
  const headerText = nodeData.headerText || "";
  const headerFilename = nodeData.headerFilename;
  const bodyText = nodeData.bodyText || "";
  const footerText = nodeData.footerText || "";
  const rawButtons = Array.isArray(nodeData.buttons) ? nodeData.buttons : [];
  const buttons = rawButtons.map((btn: any, idx: number) => ({
    id: btn?.id || `btn_${idx}`,
    label: (btn?.label ?? btn?.title ?? `Button ${idx + 1}`).toString(),
  }));

  return (
    <div
      className={`w-80 rounded-xl bg-white border transition-all duration-200 shadow-xs ${
        selected
          ? "border-teal-500 ring-2 ring-teal-500/20 shadow-md"
          : "border-slate-200/90 hover:border-slate-300 hover:shadow-xs"
      }`}
    >
      {/* Target Handle (Incoming) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-teal-500 !border-2 !border-white !rounded-full !top-[-6px] hover:scale-125 transition-transform shadow-xs"
      />

      {/* Node Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-100 rounded-t-xl">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-teal-600 text-white flex items-center justify-center shadow-2xs">
            <MousePointerClickIcon className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-semibold text-slate-800">Choice Buttons</span>
        </div>
        <span className="text-[10px] font-medium text-teal-700 bg-teal-50 border border-teal-200/60 px-2 py-0.5 rounded-full">
          Branching
        </span>
      </div>

      {/* Node Content */}
      <div className="p-3.5 space-y-2.5">
        {/* Header Preview */}
        {headerType !== "none" && (
          <div className="px-2.5 py-1.5 bg-slate-50 border border-slate-200/70 rounded-lg text-xs font-medium text-slate-700 flex items-center gap-1.5">
            <span className="text-[10px] uppercase font-semibold text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded">
              {headerType}
            </span>
            <span className="truncate">
              {headerType === "text"
                ? headerText || "(empty text)"
                : headerFilename || "(media attached)"}
            </span>
          </div>
        )}

        {/* Body Text */}
        {bodyText ? (
          <div className="p-2.5 bg-slate-50 border border-slate-200/70 rounded-lg text-xs text-slate-800 whitespace-pre-wrap line-clamp-3 leading-relaxed">
            {bodyText}
          </div>
        ) : (
          <p className="text-xs italic text-slate-400">Set body message in editor</p>
        )}

        {/* Footer Text */}
        {footerText && (
          <p className="text-[11px] text-slate-400 italic px-1 truncate">
            {footerText}
          </p>
        )}

        {/* 3 Interactive Buttons with Individual Handles */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 px-1">
            <span>Branch Buttons ({buttons.length}/3)</span>
            <span>Outputs →</span>
          </div>

          {buttons.map((btn, idx) => {
            const handleId = btn.id || `btn_${idx}`;
            return (
              <div
                key={handleId}
                className="relative flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100/80 transition-colors"
              >
                <div className="flex items-center gap-2 truncate pr-4">
                  <span className="w-4 h-4 rounded-full bg-teal-100 text-teal-700 text-[10px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="truncate">{btn.label || `Button ${idx + 1}`}</span>
                </div>

                {/* Individual Button Source Handle */}
                <Handle
                  type="source"
                  position={Position.Right}
                  id={handleId}
                  className="!w-2.5 !h-2.5 !bg-teal-500 !border-2 !border-white !rounded-full !right-[-5px] hover:scale-125 transition-transform shadow-xs"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default memo(ButtonsNode);
