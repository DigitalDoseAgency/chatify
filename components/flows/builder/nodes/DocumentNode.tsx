"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { type DocumentNodeData } from "@/lib/types/flows";
import { FileTextIcon } from "../icons";

function DocumentNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as unknown as DocumentNodeData;
  const documentName = nodeData.documentName || nodeData.filename || "";
  const caption = nodeData.caption;

  const ext = documentName.split(".").pop()?.toUpperCase() || "DOC";

  return (
    <div
      className={`w-72 rounded-2xl bg-white border transition-all duration-200 shadow-xs ${
        selected
          ? "border-rose-500 ring-2 ring-rose-500/20 shadow-md"
          : "border-slate-200/90 hover:border-slate-300 hover:shadow-xs"
      }`}
    >
      {/* Target Handle (Incoming) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-rose-500 !border-2 !border-white !rounded-full !top-[-6px] hover:scale-125 transition-transform shadow-xs"
      />

      {/* Node Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-100 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-rose-500 text-white flex items-center justify-center shadow-2xs">
            <FileTextIcon className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-semibold text-slate-800">Document</span>
        </div>
        <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
          Terminal
        </span>
      </div>

      {/* Node Body */}
      <div className="p-3.5 space-y-2">
        {documentName ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="w-7 h-7 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-[9px] shrink-0 uppercase">
                {ext}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-800 truncate" title={documentName}>
                  {documentName}
                </p>
                <span className="text-[10px] text-slate-400">Document file</span>
              </div>
            </div>
            {caption && (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 p-2 rounded-lg line-clamp-2">
                {caption}
              </p>
            )}
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400 bg-slate-50/50 flex flex-col items-center gap-1.5">
            <FileTextIcon className="w-5 h-5 text-slate-300 stroke-[1.5]" />
            <span>Attach document in editor</span>
          </div>
        )}
      </div>

      {/* Terminal Node - No Source Handles */}
    </div>
  );
}

export default memo(DocumentNode);
