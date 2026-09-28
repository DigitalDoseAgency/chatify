"use client";

import React, { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { type VideoNodeData } from "@/lib/types/flows";
import { VideoIcon } from "../icons";

function VideoNode({ data, selected }: NodeProps) {
  const nodeData = (data || {}) as unknown as VideoNodeData;
  const filename = nodeData.filename;
  const caption = nodeData.caption;

  return (
    <div
      className={`w-72 rounded-2xl bg-white border transition-all duration-200 shadow-xs ${
        selected
          ? "border-purple-500 ring-2 ring-purple-500/20 shadow-md"
          : "border-slate-200/90 hover:border-slate-300 hover:shadow-xs"
      }`}
    >
      {/* Target Handle (Incoming) */}
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-purple-500 !border-2 !border-white !rounded-full !top-[-6px] hover:scale-125 transition-transform shadow-xs"
      />

      {/* Node Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-slate-50/80 border-b border-slate-100 rounded-t-2xl">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-purple-600 text-white flex items-center justify-center shadow-2xs">
            <VideoIcon className="w-3.5 h-3.5 stroke-[2.5]" />
          </div>
          <span className="text-xs font-semibold text-slate-800">Video</span>
        </div>
        <span className="text-[10px] font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
          Terminal
        </span>
      </div>

      {/* Node Body */}
      <div className="p-3.5 space-y-2">
        {filename ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 p-2.5 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-700 flex items-center justify-center shrink-0">
                <VideoIcon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-800 truncate" title={filename}>
                  {filename}
                </p>
                <span className="text-[10px] text-slate-400">Video attached</span>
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
            <VideoIcon className="w-5 h-5 text-slate-300 stroke-[1.5]" />
            <span>Select video in editor</span>
          </div>
        )}
      </div>

      {/* Terminal Node - No Source Handles */}
    </div>
  );
}

export default memo(VideoNode);
