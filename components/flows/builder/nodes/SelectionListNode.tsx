"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { type SelectionListNodeData } from "@/lib/types/flows";
import { ListOrderedIcon } from "../icons";

function SelectionListNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as unknown as SelectionListNodeData;
  const headerText = nodeData.headerText || (nodeData as any)?.title || "";
  const bodyText = nodeData.bodyText || "";
  const buttonText = nodeData.buttonText || "Select Option";
  const footerText = nodeData.footerText || "";
  const rawSections = Array.isArray(nodeData.sections) ? nodeData.sections : [];
  const sections = rawSections.map((sec: any, idx: number) => ({
    id: sec?.id || `sec_${idx}`,
    title: (sec?.title || `Sec ${idx + 1}`).toString(),
    items: Array.isArray(sec?.items) ? sec.items : [],
  }));

  const totalItems = sections.reduce(
    (acc, sec) => acc + (Array.isArray(sec.items) ? sec.items.length : 0),
    0
  );

  return (
    <div
      className={`w-80 rounded-xl bg-white border transition-all duration-200 shadow-xs ${
        selected
          ? "border-violet-500 ring-2 ring-violet-500/20 shadow-md"
          : "border-slate-200/90 hover:border-slate-300 hover:shadow-xs"
      }`}
    >
      {/* Target Handle (Incoming) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-violet-500 !border-2 !border-white !rounded-full !top-[-6px] hover:scale-125 transition-transform shadow-xs"
      />

      {/* Node Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-100 rounded-t-xl">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-violet-600 text-white flex items-center justify-center shadow-2xs">
            <ListOrderedIcon className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-semibold text-slate-800">Selection List</span>
        </div>
        <span className="text-[10px] font-medium text-violet-700 bg-violet-50 border border-violet-200/60 px-2 py-0.5 rounded-full">
          {sections.length} Sec • {totalItems} Items
        </span>
      </div>

      {/* Node Content */}
      <div className="p-3.5 space-y-2.5">
        {headerText && (
          <p className="text-xs font-semibold text-slate-800 truncate">
            {headerText}
          </p>
        )}

        {bodyText ? (
          <div className="p-2.5 bg-slate-50 border border-slate-200/70 rounded-lg text-xs text-slate-800 whitespace-pre-wrap line-clamp-3 leading-relaxed">
            {bodyText}
          </div>
        ) : (
          <p className="text-xs italic text-slate-400">Set list message in editor</p>
        )}

        {/* Trigger Button Mockup */}
        <div className="flex items-center justify-center gap-2 py-2 px-3 bg-slate-100 border border-slate-200/80 rounded-lg text-xs font-semibold text-slate-700">
          <ListOrderedIcon className="w-3.5 h-3.5 text-violet-600" />
          <span className="truncate">{buttonText}</span>
        </div>

        {/* Sections Preview */}
        {sections.length > 0 && (
          <div className="space-y-1 pt-1">
            <div className="text-[10px] font-semibold text-slate-400">
              Sections ({sections.length})
            </div>
            <div className="flex flex-wrap gap-1">
              {sections.map((sec, idx) => (
                <span
                  key={sec.id || idx}
                  className="text-[10px] bg-slate-50 text-slate-700 px-2 py-0.5 rounded-md font-medium border border-slate-200 truncate max-w-full"
                >
                  {sec.title || `Sec ${idx + 1}`} ({sec.items?.length || 0})
                </span>
              ))}
            </div>
          </div>
        )}

        {footerText && (
          <p className="text-[11px] text-slate-400 italic px-1 truncate">
            {footerText}
          </p>
        )}
      </div>

      {/* Output Handle */}
      <Handle
        type="source"
        position={Position.Bottom}
        id="default"
        className="!w-3 !h-3 !bg-violet-500 !border-2 !border-white !rounded-full !bottom-[-6px] hover:scale-125 transition-transform shadow-xs"
      />
    </div>
  );
}

export default memo(SelectionListNode);
